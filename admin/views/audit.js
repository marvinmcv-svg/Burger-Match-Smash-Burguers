// Audit log: who changed what and when, with a readable before → after diff.
import { sb, $, $$, esc, dateTime } from "../lib.js";
const ENT = { stores: "Sucursal", menu_items: "Menú", store_item_availability: "Disponibilidad", staff: "Equipo", orders: "Pedido" };
export async function mount(el) {
  const { data: staff } = await sb.from("staff").select("user_id,full_name");
  const who = (id) => (staff || []).find((s) => s.user_id === id)?.full_name || (id ? "Sistema" : "Web / Mati");
  el.innerHTML = `<div class="toolbar"><label>Entidad<select id="ae"><option value="">Todas</option>${Object.entries(ENT).map(([k, v]) => `<option value="${k}">${v}</option>`).join("")}</select></label><label>Desde<input type="date" id="af"></label><label>Buscar<input id="aq" placeholder="id o texto"></label></div><div class="scroll" id="al"></div>`;
  async function load() {
    let q = sb.from("audit_log").select("*").order("created_at", { ascending: false }).limit(300);
    if ($("#ae", el).value) q = q.eq("entity", $("#ae", el).value);
    if ($("#af", el).value) q = q.gte("created_at", $("#af", el).value);
    const { data } = await q;
    const s = $("#aq", el).value.toLowerCase();
    const diff = (d) => { if (!d) return ""; if (d.old && d.new) return Object.keys(d.new).map((k) => `<div><b>${esc(k)}</b>: ${esc(JSON.stringify(d.old[k]))} → ${esc(JSON.stringify(d.new[k]))}</div>`).join(""); return `<code>${esc(JSON.stringify(d.new || d.old).slice(0, 200))}</code>`; };
    $("#al", el).innerHTML = `<table><tr><th>Cuándo</th><th>Quién</th><th>Acción</th><th>Qué</th><th>Cambio</th></tr>${(data || []).filter((r) => !s || JSON.stringify(r).toLowerCase().includes(s)).map((r) => `<tr><td>${dateTime(r.created_at)}</td><td>${esc(who(r.actor))}</td><td>${esc(r.action)}</td><td>${ENT[r.entity] || esc(r.entity)} · ${esc(r.entity_id || "")}</td><td>${diff(r.data)}</td></tr>`).join("")}</table>`;
  }
  ["ae", "af", "aq"].forEach((id) => $("#" + id, el).addEventListener("input", load));
  await load();
}
