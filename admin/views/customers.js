// CRM with segments, search, filters, CSV and an editable profile.
import { sb, S, $, $$, esc, money, dateTime, STATUS, drawer, toast, errMsg, csv, storeName, closeLayer } from "../lib.js";
const DAY = 86400000;
export function segment(c, vipMin) {
  const n = c.orders_count, last = c.last_order_at ? (Date.now() - new Date(c.last_order_at)) / DAY : null;
  if (!n) return "Sin pedidos";
  if (+c.total_spent >= vipMin) return "VIP";
  if (n >= 3 && last < 30) return "Frecuente";
  if (n >= 2 && last >= 30 && last <= 60) return "En riesgo";
  if (last > 60) return "Perdido";
  if (n === 1) return "Nuevo";
  return "Ocasional";
}
export async function mount(el) {
  const { data } = await sb.from("customers").select("*").order("last_order_at", { ascending: false, nullsFirst: false }).limit(2000);
  const all = data || [];
  const sorted = all.map((c) => +c.total_spent).sort((a, b) => b - a);
  const vipMin = Math.max(500, sorted[Math.floor(sorted.length * 0.1)] || 0);
  all.forEach((c) => (c.seg = segment(c, vipMin)));
  const segs = ["VIP", "Frecuente", "En riesgo", "Nuevo", "Ocasional", "Perdido", "Sin pedidos"];
  el.innerHTML = `<div class="toolbar"><label>Buscar<input id="cq" placeholder="Nombre o teléfono"></label><label>Segmento<select id="cs"><option value="">Todos</option>${segs.map((s) => `<option>${s}</option>`).join("")}</select></label>
    <label>Sucursal<select id="cst"><option value="">Todas</option>${S.stores.map((s) => `<option value="${s.id}">${esc(s.name)}</option>`).join("")}</select></label>
    <label>Etiqueta<input id="ct" placeholder="tag"></label><label><span>Marketing</span><select id="cm"><option value="">—</option><option value="1">Acepta</option></select></label>
    <label>Orden<select id="co"><option value="last">Último pedido</option><option value="spent">Gasto</option><option value="count">Pedidos</option></select></label><button class="btn btn--dark" id="cx">CSV</button></div>
    <div class="row" id="segc" style="margin-bottom:10px"></div><div class="scroll" id="ct2"></div>`;
  const rows = () => {
    const q = $("#cq", el).value.toLowerCase(), s = $("#cs", el).value, st = $("#cst", el).value, t = $("#ct", el).value.toLowerCase(), m = $("#cm", el).value, o = $("#co", el).value;
    return all.filter((c) => (!q || (c.name || "").toLowerCase().includes(q) || c.phone.includes(q)) && (!s || c.seg === s) && (!st || c.preferred_store === st) && (!t || (c.tags || []).some((x) => x.toLowerCase().includes(t))) && (!m || c.marketing_opt_in))
      .sort((a, b) => (o === "spent" ? b.total_spent - a.total_spent : o === "count" ? b.orders_count - a.orders_count : String(b.last_order_at).localeCompare(String(a.last_order_at))));
  };
  const draw = () => {
    const r = rows();
    $("#segc", el).innerHTML = segs.map((s) => `<span class="pill">${s}: ${all.filter((c) => c.seg === s).length}</span>`).join("");
    $("#ct2", el).innerHTML = `<table><tr><th>Cliente</th><th>Teléfono</th><th>Segmento</th><th>Pedidos</th><th>Gasto</th><th>Último</th><th>Sucursal</th></tr>${r.slice(0, 300).map((c) => `<tr class="click" data-id="${c.id}"><td>${esc(c.name || "—")}</td><td>${esc(c.phone)}</td><td><span class="pill">${c.seg}</span></td><td>${c.orders_count}</td><td>${money(c.total_spent)}</td><td>${dateTime(c.last_order_at)}</td><td>${esc(storeName(c.preferred_store))}</td></tr>`).join("")}</table>${r.length > 300 ? `<p class="muted">Mostrando 300 de ${r.length}.</p>` : ""}`;
    $$("tr[data-id]", el).forEach((tr) => tr.addEventListener("click", () => profile(all.find((c) => c.id === tr.dataset.id))));
  };
  ["cq", "cs", "cst", "ct", "cm", "co"].forEach((id) => $("#" + id, el).addEventListener("input", draw));
  $("#cx", el).addEventListener("click", () => csv("clientes.csv", rows().map((c) => ({ nombre: c.name, telefono: c.phone, segmento: c.seg, pedidos: c.orders_count, gasto: c.total_spent, ultimo: c.last_order_at, sucursal: c.preferred_store, tags: (c.tags || []).join(" "), marketing: c.marketing_opt_in }))));
  draw();
  async function profile(c) {
    const [{ data: os }, { data: ad }] = await Promise.all([sb.from("orders").select("id,code,status,total,created_at,order_items(name,qty)").eq("customer_id", c.id).order("created_at", { ascending: false }).limit(30), sb.from("customer_addresses").select("*").eq("customer_id", c.id).order("last_used_at", { ascending: false })]);
    const fav = {}; (os || []).forEach((o) => (o.order_items || []).forEach((i) => (fav[i.name] = (fav[i.name] || 0) + i.qty)));
    const b = drawer(c.name || c.phone, `<div class="grid g3"><div class="card"><h3>Pedidos</h3><div class="kpi">${c.orders_count}</div></div><div class="card"><h3>Gasto</h3><div class="kpi">${money(c.total_spent)}</div></div><div class="card"><h3>Segmento</h3><div class="kpi" style="font-size:1.2rem">${c.seg}</div></div></div>
      <div class="card"><h3>Favoritos</h3>${Object.entries(fav).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([n, q]) => `<span class="pill">${esc(n)} × ${q}</span>`).join(" ") || "—"}</div>
      <div class="card"><h3>Direcciones</h3>${(ad || []).map((a) => `<div>${esc(a.address)}${a.reference ? ` · ${esc(a.reference)}` : ""}</div>`).join("") || "—"}</div>
      <div class="card"><h3>Datos</h3><label>Nombre<input data-f="name" value="${esc(c.name || "")}"></label><label>Cumpleaños<input type="date" data-f="birthday" value="${c.birthday || ""}"></label><label>Etiquetas (coma)<input data-f="tags" value="${esc((c.tags || []).join(", "))}"></label><label>Alergias<input data-f="allergies" value="${esc(c.allergies || "")}"></label><label>NIT/CI<input data-f="nit" value="${esc(c.nit || "")}"></label><label>Razón social<input data-f="razon_social" value="${esc(c.razon_social || "")}"></label><label>Notas<textarea data-f="notes">${esc(c.notes || "")}</textarea></label>
        <label class="row"><input type="checkbox" data-f="marketing_opt_in" ${c.marketing_opt_in ? "checked" : ""}> Acepta promos</label><label class="row"><input type="checkbox" data-f="blocked" ${c.blocked ? "checked" : ""}> Bloqueado</label><button class="btn btn--dark" data-save>Guardar</button></div>
      <div class="card"><h3>Historial</h3><ul class="tl">${(os || []).map((o) => `<li><span>${esc(o.code)} · ${STATUS[o.status]} · ${(o.order_items || []).map((i) => `${i.qty}× ${esc(i.name)}`).join(", ")}</span><span>${money(o.total)}</span></li>`).join("")}</ul></div>`);
    $("[data-save]", b).addEventListener("click", async () => {
      const p = {}; $$("[data-f]", b).forEach((f) => (p[f.dataset.f] = f.type === "checkbox" ? f.checked : f.dataset.f === "tags" ? f.value.split(",").map((x) => x.trim()).filter(Boolean) : f.value || null));
      if (p.marketing_opt_in && !c.marketing_opt_in) { p.opt_in_at = new Date().toISOString(); p.opt_in_source = "backoffice"; }
      const { error } = await sb.from("customers").update(p).eq("id", c.id);
      if (error) return toast(errMsg(error)); Object.assign(c, p); c.seg = segment(c, vipMin); toast("Guardado"); closeLayer(); draw();
    });
  }
}
