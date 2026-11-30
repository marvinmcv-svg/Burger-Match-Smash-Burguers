-- Burger Match · 003 RPCs: place_order, track_order, set_order_status, staff admin, reports.

create or replace function private.status_rank(s public.order_status) returns int language sql immutable set search_path = '' as $$
  select array_position(array['new','confirmed','preparing','cooking','ready','out_for_delivery','delivered']::text[], s::text) $$;

create or replace function private.new_code() returns text language plpgsql set search_path = '' as $$
declare a text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; c text; i int;
begin
  loop
    c := 'BM-';
    for i in 1..5 loop c := c || substr(a, 1 + floor(random() * length(a))::int, 1); end loop;
    exit when not exists (select 1 from public.orders where code = c);
  end loop;
  return c;
end $$;

-- ---------------------------------------------------------------------------
create or replace function public.place_order(payload jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_staff public.staff; v_is_staff boolean;
  v_ref text := nullif(payload->>'client_ref','');
  v_existing public.orders;
  v_store public.stores;
  v_channel public.order_channel; v_service public.service_type;
  v_phone text; v_name text := nullif(trim(payload->>'customer_name'),'');
  v_addr text := nullif(trim(payload->>'address'),''); v_refr text := nullif(trim(payload->>'reference'),'');
  v_lat double precision := nullif(payload->>'lat','')::double precision; v_lng double precision := nullif(payload->>'lng','')::double precision;
  v_sched timestamptz; v_local timestamp := now() at time zone 'America/La_Paz'; v_day date := (now() at time zone 'America/La_Paz')::date;
  v_item jsonb; v_menu public.menu_items; v_qty int; v_sub numeric(10,2) := 0; v_lines jsonb := '[]'::jsonb;
  v_customer uuid; v_order public.orders; v_no int; v_code text; v_dup boolean; v_t time;
begin
  -- 1. idempotency
  if v_ref is not null then
    select * into v_existing from public.orders where client_ref = v_ref;
    if found then
      return jsonb_build_object('ok', true, 'duplicate', true, 'code', v_existing.code, 'order_no', v_existing.order_no, 'tracking_token', v_existing.tracking_token,
        'subtotal', v_existing.subtotal, 'delivery_fee', v_existing.delivery_fee, 'total', v_existing.total, 'status', v_existing.status, 'store', v_existing.store_id);
    end if;
  end if;

  -- 2. caller
  select * into v_staff from public.staff where user_id = auth.uid() and active;
  v_is_staff := found;
  begin v_channel := coalesce(payload->>'channel','web')::public.order_channel; exception when others then raise exception 'invalid_channel'; end;
  if not v_is_staff and v_channel not in ('web','mati') then raise exception 'invalid_channel'; end if;

  -- 3. store + service
  select * into v_store from public.stores where (id = payload->>'store' or name = payload->>'store') and active;
  if not found then raise exception 'unknown_store'; end if;
  if v_is_staff and v_staff.role not in ('owner','admin') and v_staff.store_id <> v_store.id then raise exception 'forbidden_store'; end if;
  begin v_service := coalesce(payload->>'service','pickup')::public.service_type; exception when others then raise exception 'invalid_service'; end;
  if not v_is_staff then
    if v_store.is_paused and (v_store.paused_until is null or v_store.paused_until > now()) then raise exception 'store_paused'; end if;
    if v_service = 'delivery' and not v_store.accepts_delivery then raise exception 'delivery_unavailable'; end if;
    if v_service = 'pickup' and not v_store.accepts_pickup then raise exception 'pickup_unavailable'; end if;
    if v_service = 'dine_in' then raise exception 'invalid_service'; end if;
  end if;

  -- 4. customer fields
  v_phone := public.normalize_phone(payload->>'customer_phone');
  if v_phone is null and (not v_is_staff or nullif(payload->>'customer_phone','') is not null) then raise exception 'invalid_phone'; end if;
  if v_name is null and not v_is_staff then raise exception 'missing_name'; end if;
  if v_service = 'delivery' and v_addr is null and (v_lat is null or v_lng is null) then raise exception 'missing_address'; end if;

  -- 5. schedule
  if nullif(payload->>'scheduled_for','') is not null then
    if payload->>'scheduled_for' ~ '^\d{1,2}:\d{2}$' then v_sched := ((v_day + (payload->>'scheduled_for')::time) at time zone 'America/La_Paz');
    else v_sched := (payload->>'scheduled_for')::timestamptz; end if;
  end if;

  -- 6. anti-abuse
  if not v_is_staff and v_phone is not null then
    if (select count(*) from public.orders where customer_phone = v_phone and created_at > now() - interval '10 minutes' and channel in ('web','mati')) >= 5 then raise exception 'rate_limited'; end if;
    if exists (select 1 from public.customers where phone = v_phone and blocked) then raise exception 'customer_blocked'; end if;
  end if;

  -- 7. items, priced from menu_items
  if jsonb_typeof(payload->'items') <> 'array' or jsonb_array_length(payload->'items') = 0 or jsonb_array_length(payload->'items') > 30 then raise exception 'invalid_items'; end if;
  for v_item in select * from jsonb_array_elements(payload->'items') loop
    select * into v_menu from public.menu_items where id = v_item->>'id' and active;
    if not found then raise exception 'unknown_item:%', v_item->>'id'; end if;
    if exists (select 1 from public.store_item_availability a where a.store_id = v_store.id and a.item_id = v_menu.id and not a.available) then raise exception 'sold_out:%', v_menu.name; end if;
    -- Menú MedioDía promo items: BM Equipetrol only, 11:00–17:00 local (data.js → midday)
    if v_menu.kind = 'promo' and v_menu.id like 'md-%' then
      v_t := coalesce((v_sched at time zone 'America/La_Paz')::time, v_local::time);
      if v_store.id <> 'equipetrol' or v_t < '11:00' or v_t >= '17:00' then raise exception 'promo_unavailable:%', v_menu.name; end if;
    end if;
    v_qty := greatest(1, least(50, coalesce((v_item->>'qty')::int, 1)));
    v_sub := v_sub + v_menu.price * v_qty;
    v_lines := v_lines || jsonb_build_object('id', v_menu.id, 'name', v_menu.name, 'unit_price', v_menu.price, 'qty', v_qty, 'line_total', v_menu.price * v_qty, 'notes', v_item->>'notes');
  end loop;

  -- 8. customer + address
  if v_phone is not null then
    insert into public.customers (phone, name, preferred_store, nit, razon_social)
      values (v_phone, v_name, v_store.id, nullif(payload->>'invoice_nit',''), nullif(payload->>'invoice_name',''))
      on conflict (phone) do update set name = coalesce(excluded.name, public.customers.name), preferred_store = excluded.preferred_store,
        nit = coalesce(excluded.nit, public.customers.nit), razon_social = coalesce(excluded.razon_social, public.customers.razon_social)
      returning id into v_customer;
    if v_addr is not null then
      insert into public.customer_addresses (customer_id, address, reference, lat, lng) values (v_customer, v_addr, v_refr, v_lat, v_lng)
        on conflict (customer_id, address) do update set reference = excluded.reference, lat = coalesce(excluded.lat, public.customer_addresses.lat), lng = coalesce(excluded.lng, public.customer_addresses.lng), last_used_at = now();
    end if;
  end if;

  -- 9. possible duplicate
  v_dup := v_phone is not null and exists (select 1 from public.orders where customer_phone = v_phone and store_id = v_store.id and subtotal = v_sub and created_at > now() - interval '3 minutes' and status <> 'cancelled');

  -- 10. number + insert
  insert into public.store_daily_counters (store_id, day, last_no) values (v_store.id, v_day, 1)
    on conflict (store_id, day) do update set last_no = public.store_daily_counters.last_no + 1 returning last_no into v_no;
  v_code := private.new_code();
  insert into public.orders (code, client_ref, store_id, customer_id, channel, service, scheduled_for, customer_name, customer_phone, address, reference, lat, lng, notes,
      subtotal, delivery_fee, discount, payment_method, created_by, order_no, business_day, possible_duplicate, invoice_nit, invoice_name)
    values (v_code, v_ref, v_store.id, v_customer, v_channel, v_service, v_sched, v_name, v_phone, v_addr, v_refr, v_lat, v_lng, nullif(payload->>'notes',''),
      v_sub, case when v_service = 'delivery' then coalesce(v_store.delivery_fee, 0) else 0 end, 0,
      case when v_is_staff and nullif(payload->>'payment_method','') is not null then (payload->>'payment_method')::public.payment_method end,
      auth.uid(), v_no, v_day, v_dup, nullif(payload->>'invoice_nit',''), nullif(payload->>'invoice_name',''))
    returning * into v_order;
  insert into public.order_items (order_id, item_id, name, unit_price, qty, line_total, notes)
    select v_order.id, l->>'id', l->>'name', (l->>'unit_price')::numeric, (l->>'qty')::int, (l->>'line_total')::numeric, l->>'notes' from jsonb_array_elements(v_lines) l;
  insert into public.order_events (order_id, status, note, actor) values (v_order.id, 'new', 'Pedido recibido por ' || v_channel::text, auth.uid());

  -- 11. result
  return jsonb_build_object('ok', true, 'code', v_order.code, 'order_no', v_order.order_no, 'tracking_token', v_order.tracking_token, 'subtotal', v_order.subtotal,
    'delivery_fee', v_order.delivery_fee, 'total', v_order.total, 'status', v_order.status, 'store', v_store.id, 'store_whatsapp', v_store.whatsapp,
    'items', (select jsonb_agg(jsonb_build_object('name', l->>'name', 'qty', (l->>'qty')::int, 'line_total', (l->>'line_total')::numeric)) from jsonb_array_elements(v_lines) l));
end $$;

-- ---------------------------------------------------------------------------
create or replace function public.track_order(token uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'code', o.code, 'order_no', o.order_no, 'status', o.status, 'service', o.service,
    'first_name', split_part(coalesce(o.customer_name,''), ' ', 1), 'created_at', o.created_at, 'scheduled_for', o.scheduled_for,
    'total', o.total, 'delivery_fee', o.delivery_fee,
    'cancel_reason', (select r.label from public.cancel_reasons r where r.code = o.cancel_reason),
    'store', jsonb_build_object('name', s.name, 'whatsapp', s.whatsapp, 'prep_minutes', s.prep_minutes),
    'items', (select jsonb_agg(jsonb_build_object('name', i.name, 'qty', i.qty) order by i.id) from public.order_items i where i.order_id = o.id),
    'events', (select jsonb_agg(jsonb_build_object('status', e.status, 'at', e.created_at) order by e.created_at) from public.order_events e where e.order_id = o.id))
  from public.orders o join public.stores s on s.id = o.store_id
  where o.tracking_token = token $$;

-- ---------------------------------------------------------------------------
create or replace function public.set_order_status(p_order uuid, p_status public.order_status, p_note text default null, p_cancel_reason text default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_me public.staff; o public.orders; v_mgr boolean; r public.cancel_reasons;
begin
  select * into v_me from public.staff where user_id = auth.uid() and active;
  if not found then raise exception 'forbidden'; end if;
  select * into o from public.orders where id = p_order for update;
  if not found then raise exception 'not_found'; end if;
  if v_me.role not in ('owner','admin') and v_me.store_id <> o.store_id then raise exception 'forbidden_store'; end if;
  if o.status = p_status then return jsonb_build_object('ok', true, 'status', o.status); end if;
  v_mgr := v_me.role in ('owner','admin','manager');
  if o.status in ('delivered','cancelled') and not v_mgr then raise exception 'reopen_needs_manager'; end if;
  if v_me.role = 'kitchen' and p_status not in ('confirmed','preparing','cooking','ready') then raise exception 'role_forbidden'; end if;
  if v_me.role = 'rider' and p_status not in ('out_for_delivery','delivered') then raise exception 'role_forbidden'; end if;
  if p_status = 'out_for_delivery' and o.service <> 'delivery' then raise exception 'not_delivery'; end if;
  if p_status = 'cancelled' then
    select * into r from public.cancel_reasons where code = p_cancel_reason;
    if not found then raise exception 'cancel_reason_required'; end if;
    if r.needs_note and nullif(trim(p_note),'') is null then raise exception 'cancel_note_required'; end if;
    if private.status_rank(o.status) >= private.status_rank('preparing') and not v_mgr then raise exception 'cancel_needs_manager'; end if;
  elsif o.status not in ('cancelled') and private.status_rank(p_status) < private.status_rank(o.status) and not v_mgr then raise exception 'recall_needs_manager';
  end if;
  update public.orders set status = p_status,
    cancel_reason = case when p_status = 'cancelled' then p_cancel_reason else cancel_reason end,
    confirmed_at = case when p_status = 'confirmed' then coalesce(confirmed_at, now()) else confirmed_at end,
    started_at = case when p_status = 'preparing' then coalesce(started_at, now()) else started_at end,
    cooking_at = case when p_status = 'cooking' then coalesce(cooking_at, now()) else cooking_at end,
    ready_at = case when p_status = 'ready' then coalesce(ready_at, now()) else ready_at end,
    dispatched_at = case when p_status = 'out_for_delivery' then coalesce(dispatched_at, now()) else dispatched_at end,
    delivered_at = case when p_status = 'delivered' then coalesce(delivered_at, now()) else delivered_at end,
    cancelled_at = case when p_status = 'cancelled' then coalesce(cancelled_at, now()) else cancelled_at end,
    rider_id = case when v_me.role = 'rider' then auth.uid() else rider_id end
  where id = p_order;
  insert into public.order_events (order_id, status, note, actor) values (p_order, p_status, nullif(trim(p_note),''), auth.uid());
  return jsonb_build_object('ok', true, 'status', p_status);
end $$;

-- ---------------------------------------------------------------------------
create or replace function public.admin_create_staff(p_email text, p_password text, p_full_name text, p_role public.staff_role, p_store text default null, p_phone text default null) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_me public.staff; v_uid uuid := gen_random_uuid();
begin
  select * into v_me from public.staff where user_id = auth.uid() and active and role in ('owner','admin');
  if not found then raise exception 'forbidden'; end if;
  if p_role = 'owner' and v_me.role <> 'owner' then raise exception 'only_owner'; end if;
  if length(coalesce(p_password,'')) < 8 then raise exception 'weak_password'; end if;
  if exists (select 1 from auth.users where email = lower(p_email)) then raise exception 'email_taken'; end if;
  insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at, confirmation_token, recovery_token, email_change_token_new, email_change)
    values ('00000000-0000-0000-0000-000000000000', v_uid, 'authenticated', 'authenticated', lower(p_email), extensions.crypt(p_password, extensions.gen_salt('bf')), now(),
      '{"provider":"email","providers":["email"]}', jsonb_build_object('full_name', p_full_name), now(), now(), '', '', '', '');
  insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
    values (gen_random_uuid(), v_uid, v_uid::text, jsonb_build_object('sub', v_uid::text, 'email', lower(p_email), 'email_verified', true), 'email', now(), now(), now());
  insert into public.staff (user_id, full_name, email, phone, role, store_id) values (v_uid, p_full_name, lower(p_email), p_phone, p_role, case when p_role in ('owner','admin') then null else p_store end);
  return v_uid;
end $$;

create or replace function public.admin_update_staff(p_user uuid, p_role public.staff_role, p_store text, p_active boolean, p_full_name text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare v_me public.staff; v_t public.staff;
begin
  select * into v_me from public.staff where user_id = auth.uid() and active and role in ('owner','admin');
  if not found then raise exception 'forbidden'; end if;
  select * into v_t from public.staff where user_id = p_user;
  if not found then raise exception 'not_found'; end if;
  if (v_t.role = 'owner' or p_role = 'owner') and v_me.role <> 'owner' then raise exception 'only_owner'; end if;
  if p_user = auth.uid() and (p_role <> v_t.role or not p_active) then raise exception 'cannot_change_self'; end if;
  update public.staff set role = p_role, store_id = case when p_role in ('owner','admin') then null else p_store end, active = p_active, full_name = coalesce(nullif(trim(p_full_name),''), full_name) where user_id = p_user;
end $$;

create or replace function public.admin_set_password(p_user uuid, p_password text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_me public.staff; v_t public.staff;
begin
  select * into v_me from public.staff where user_id = auth.uid() and active and role in ('owner','admin');
  if not found then raise exception 'forbidden'; end if;
  select * into v_t from public.staff where user_id = p_user;
  if v_t.role = 'owner' and v_me.role <> 'owner' then raise exception 'only_owner'; end if;
  if length(coalesce(p_password,'')) < 8 then raise exception 'weak_password'; end if;
  update auth.users set encrypted_password = extensions.crypt(p_password, extensions.gen_salt('bf')), updated_at = now() where id = p_user;
end $$;

-- ---------------------------------------------------------------------------
create or replace function public.report_summary(p_from date, p_to date, p_store text default null) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_me public.staff; v_store text := p_store; res jsonb;
begin
  select * into v_me from public.staff where user_id = auth.uid() and active and role in ('owner','admin','manager','cashier');
  if not found then raise exception 'forbidden'; end if;
  if v_me.role not in ('owner','admin') then v_store := v_me.store_id; end if;
  with o as (select * from public.orders where business_day between p_from and p_to and (v_store is null or store_id = v_store)),
  ok as (select * from o where status <> 'cancelled')
  select jsonb_build_object(
    'orders', (select count(*) from o),
    'revenue', (select coalesce(sum(total),0) from ok),
    'avg_ticket', (select coalesce(round(avg(total),2),0) from ok),
    'cancelled', (select count(*) from o where status = 'cancelled'),
    'cancelled_pct', (select case when count(*) = 0 then 0 else round(100.0 * count(*) filter (where status = 'cancelled') / count(*), 1) end from o),
    'customers', (select count(distinct customer_id) from ok),
    'new_customers', (select count(*) from public.customers c where (c.first_order_at at time zone 'America/La_Paz')::date between p_from and p_to),
    'avg_prep_min', (select round(avg(extract(epoch from ready_at - confirmed_at) / 60)::numeric, 1) from ok where ready_at is not null and confirmed_at is not null),
    'avg_out_min', (select round(avg(extract(epoch from dispatched_at - created_at) / 60)::numeric, 1) from ok where dispatched_at is not null),
    'avg_delivery_min', (select round(avg(extract(epoch from delivered_at - created_at) / 60)::numeric, 1) from ok where delivered_at is not null and service = 'delivery'),
    'late_pct', (select case when count(*) = 0 then 0 else round(100.0 * count(*) filter (where delivered_at - created_at > interval '45 minutes') / count(*), 1) end from ok where delivered_at is not null),
    'by_day', (select coalesce(jsonb_agg(x order by x->>'day'), '[]') from (select jsonb_build_object('day', business_day, 'orders', count(*), 'revenue', sum(total)) x from ok group by business_day) t),
    'by_hour', (select coalesce(jsonb_agg(x order by (x->>'hour')::int), '[]') from (select jsonb_build_object('hour', h, 'orders', count(*)) x from (select extract(hour from created_at at time zone 'America/La_Paz')::int h from ok) hh group by h) t),
    'by_store', (select coalesce(jsonb_agg(jsonb_build_object('store', store_id, 'orders', n, 'revenue', r)), '[]') from (select store_id, count(*) n, sum(total) r from ok group by store_id) t),
    'by_channel', (select coalesce(jsonb_agg(jsonb_build_object('channel', channel, 'orders', n)), '[]') from (select channel, count(*) n from ok group by channel) t),
    'by_service', (select coalesce(jsonb_agg(jsonb_build_object('service', service, 'orders', n)), '[]') from (select service, count(*) n from ok group by service) t),
    'top_items', (select coalesce(jsonb_agg(x), '[]') from (select jsonb_build_object('name', i.name, 'qty', sum(i.qty), 'revenue', sum(i.line_total)) x from public.order_items i join ok on ok.id = i.order_id group by i.name order by sum(i.qty) desc limit 15) t),
    'cancel_reasons', (select coalesce(jsonb_agg(jsonb_build_object('reason', coalesce(r.label, o.cancel_reason), 'n', n)), '[]') from (select cancel_reason, count(*) n from o where status = 'cancelled' group by cancel_reason) o left join public.cancel_reasons r on r.code = o.cancel_reason)
  ) into res;
  return res;
end $$;

-- ---------------------------------------------------------------------------
revoke execute on all functions in schema public from anon, public;
grant execute on function public.place_order(jsonb), public.track_order(uuid), public.normalize_phone(text) to anon, authenticated;
grant execute on function public.set_order_status(uuid, public.order_status, text, text), public.admin_create_staff(text, text, text, public.staff_role, text, text),
  public.admin_update_staff(uuid, public.staff_role, text, boolean, text), public.admin_set_password(uuid, text), public.report_summary(date, date, text) to authenticated;
