// Manual order entry (phone / walk-in / WhatsApp / PedidosYa), priced by the server.
import { sb, S, $, $$, esc, money, toast, errMsg, storeOptions, CHANNEL, SERVICE, PAY, isAdmin } from "../lib.js";
export async function mount(el) {
  const cart = {};
  const items = S.menu.filter((m) => m.active);
  el.innerHTML = `<div class="grid g2">
    <div class="card"><h3>Cliente</h3>
      <div class="grid g2"><label>Teléfono<input id="nphone" inputmode="tel" placeholder="7XXXXXXX"></label><label>Nombre<input id="nname"></label></div>
      <p class="muted" id="nfound"></p>
      <div class="grid g2"><label>Canal<select id="nchan">${["phone", "walk_in", "whatsapp", "pedidosya"].map((c) => `<option value="${c}">${CHANNEL[c]}</option>`).join("")}</select></label>
      <label>Servicio<select id="nsvc">${Object.entries(SERVICE).map(([k, v]) => `<option value="${k}">${v}</option>`).join("")}</select></label>
      <label>Sucursal<select id="nstore">${storeOptions(S.me.store_id || (S.stores[0] || {}).id)}</select></label>
      <label>Hora (opcional)<input type="time" id="ntime"></label>
      <label>Pago<select id="npay"><option value="">—</option>${Object.entries(PAY).map(([k, v]) => `<option value="${k}">${v}</option>`).join("")}</select></label></div>
      <label>Dirección<input id="naddr"></label><label>Referencia<input id="nref"></label><label>Notas<input id="nnotes"></label></div>
    <div class="card"><h3>Productos</h3><input id="nsearch" placeholder="Buscar…" style="width:100%;margin-bottom:8px">
      <div class="picker" id="npick"></div>
      <div id="ncart" style="margin-top:12px"></div>
      <p class="err" id="nerr"></p>
      <button class="btn btn--red btn--big btn--block" id="nsend">Crear pedido</button></div></div>`;
  const pick = () => { const q = $("#nsearch", el).value.toLowerCase(); $("#npick", el).innerHTML = items.filter((m) => !q || m.name.toLowerCase().includes(q)).map((m) => `<div><span>${esc(m.name)} <span class="muted">${money(m.price)}</span></span><button class="btn btn--sm btn--dark" data-add="${m.id}">+</button></div>`).join(""); };
  const draw = () => { const ids = Object.keys(cart); $("#ncart", el).innerHTML = ids.length ? ids.map((id) => { const m = items.find((x) => x.id === id); return `<div class="row" style="justify-content:space-between"><span>${cart[id]} × ${esc(m.name)}</span><span><button class="btn btn--sm" data-q="${id}" data-d="-1">−</button> <button class="btn btn--sm" data-q="${id}" data-d="1">+</button></span></div>`; }).join("") + `<p><b>Estimado: ${money(ids.reduce((s, id) => s + items.find((x) => x.id === id).price * cart[id], 0))}</b> <span class="muted">(el servidor calcula el precio final)</span></p>` : '<p class="muted">Sin productos.</p>'; };
  pick(); draw();
  $("#nsearch", el).addEventListener("input", pick);
  el.addEventListener("click", (e) => { const a = e.target.closest("[data-add]"); if (a) { cart[a.dataset.add] = (cart[a.dataset.add] || 0) + 1; draw(); } const q = e.target.closest("[data-q]"); if (q) { cart[q.dataset.q] = (cart[q.dataset.q] || 0) + +q.dataset.d; if (cart[q.dataset.q] <= 0) delete cart[q.dataset.q]; draw(); } });
  $("#nphone", el).addEventListener("change", async () => {
    const { data: norm } = await sb.rpc("normalize_phone", { p: $("#nphone", el).value }); if (!norm) return;
    const { data: c } = await sb.from("customers").select("id,name,orders_count,customer_addresses(address,reference,last_used_at)").eq("phone", norm).maybeSingle();
    if (!c) return ($("#nfound", el).textContent = "Cliente nuevo");
    $("#nfound", el).textContent = `Cliente conocido · ${c.orders_count} pedidos`;
    if (!$("#nname", el).value) $("#nname", el).value = c.name || "";
    const last = (c.customer_addresses || []).sort((a, b) => b.last_used_at.localeCompare(a.last_used_at))[0];
    if (last && !$("#naddr", el).value) { $("#naddr", el).value = last.address; $("#nref", el).value = last.reference || ""; }
  });
  $("#nsend", el).addEventListener("click", async () => {
    $("#nerr", el).textContent = "";
    if (!Object.keys(cart).length) return ($("#nerr", el).textContent = "Agregá productos.");
    const btn = $("#nsend", el); btn.disabled = true;
    const { data, error } = await sb.rpc("place_order", { payload: { client_ref: "bo-" + crypto.randomUUID(), channel: $("#nchan", el).value, store: $("#nstore", el).value, service: $("#nsvc", el).value, customer_name: $("#nname", el).value || null, customer_phone: $("#nphone", el).value || null, address: $("#naddr", el).value || null, reference: $("#nref", el).value || null, scheduled_for: $("#ntime", el).value || null, notes: $("#nnotes", el).value || null, payment_method: $("#npay", el).value || null, items: Object.entries(cart).map(([id, qty]) => ({ id, qty })) } });
    btn.disabled = false;
    if (error) return ($("#nerr", el).textContent = errMsg(error));
    toast(`Pedido ${data.code} creado · ${money(data.total)}`); location.hash = "#/orders";
  });
}
