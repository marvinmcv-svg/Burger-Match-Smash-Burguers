// Prints upserts for stores (branches) and menu_items (catalog) from js/data.js.
// Usage: node scripts/seed-sql.js > supabase/seed.sql   (never edit seed.sql by hand)
"use strict";
const BM = require("../js/data.js");
const q = (v) => (v == null ? "null" : `'${String(v).replace(/'/g, "''")}'`);
const out = ["-- Generated from js/data.js by scripts/seed-sql.js. Do not edit by hand.", "begin;"];
BM.branches.forEach((b, i) => out.push(
  `insert into public.stores (id, name, whatsapp, address, open_time, close_time, sort) values (${q(b.id)}, ${q(b.name)}, ${q(b.whatsapp)}, ${q(b.address)}, ${q(b.open)}, ${q(b.close)}, ${i})
  on conflict (id) do update set name = excluded.name, whatsapp = excluded.whatsapp, address = excluded.address, open_time = excluded.open_time, close_time = excluded.close_time, sort = excluded.sort;`));
Object.values(BM.catalog()).forEach((it, i) => out.push(
  `insert into public.menu_items (id, name, kind, category, size, description, price, veg, sort) values (${q(it.id)}, ${q(it.name)}, ${q(it.kind)}, ${q(it.cat)}, ${q(it.size)}, ${q(it.desc)}, ${it.price}, false, ${i})
  on conflict (id) do update set name = excluded.name, kind = excluded.kind, category = excluded.category, size = excluded.size, description = excluded.description, price = excluded.price, sort = excluded.sort;`));
out.push("commit;", "",
  "-- First owner: create the user in Supabase Auth (Dashboard → Authentication → Add user), then:",
  "-- insert into public.staff (user_id, full_name, email, role) select id, 'Dueño', email, 'owner' from auth.users where email = '<owner email>';");
console.log(out.join("\n"));
