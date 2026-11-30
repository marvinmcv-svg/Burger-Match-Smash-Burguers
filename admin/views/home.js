// Today: KPIs, live status counts, every store's status, latest orders.
import { sb, S, $, esc, money, time, STATUS, today, storeName } from "../lib.js";
import { openOrder } from "./order-actions.js";
export async function mount(el) {
  async function load() {
    const d = today();
    let q = sb.from("orders").select("id,code,status,total,store_id,created_at,customer_name").eq("business_day", d).order("created_at", { ascending: false });
    if (S.me.role === "manager") q = q.eq("store_id", S.me.store_id);
    const [{ data: os }, { data: st }] = await Promise.all([q, sb.from("stores").select("*").order("sort")]);
    const o = os || [], ok = o.filter((x) => x.status !== "cancelled"), rev = ok.reduce((s, x) => s + +x.total, 0);
    const counts = Object.keys(STATUS).map((k) => [k, o.filter((x) => x.status === k).length]).filter(([, n]) => n);
    const now = new Intl.DateTimeFormat("en-GB", { timeZone: "America/La_Paz", hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date());
    el.innerHTML = `<div class="grid g4">
      <div class="card"><h3>Pedidos</h3><div class="kpi">${o.length}</div></div>
      <div class="card"><h3>Venta</h3><div class="kpi">${money(rev)}</div></div>
      <div class="card"><h3>Ticket promedio</h3><div class="kpi">${money(ok.length ? rev / ok.length : 0)}</div></div>
      <div class="card"><h3>Cancelados</h3><div class="kpi ${o.length - ok.length ? "kpi--bad" : ""}">${o.length - ok.length}</div></div></div>
      <div class="card" style="margin-top:14px"><h3>Ahora</h3><div class="row">${counts.map(([k, n]) => `<span class="pill s-${k}">${STATUS[k]}: ${n}</span>`).join("") || '<span class="muted">Sin pedidos todavía hoy.</span>'}</div></div>
      <div class="grid g4" style="margin-top:14px">${(st || []).map((s) => { const open = now >= s.open_time.slice(0, 5) && now < s.close_time.slice(0, 5); const paused = s.is_paused && (!s.paused_until || new Date(s.paused_until) > new Date()); return `<div class="card"><h3>${esc(s.name)}</h3><span class="pill ${paused ? "s-new" : open ? "s-ready" : "s-delivered"}">${paused ? "Pausada" : open ? "Abierta" : "Cerrada"}</span><p class="muted">${s.open_time.slice(0, 5)}–${s.close_time.slice(0, 5)}</p></div>`; }).join("")}</div>
      <h2 style="font-size:1rem;margin:22px 0 8px">Últimos pedidos</h2>
      <div class="scroll"><table><tr><th>Hora</th><th>Código</th><th>Sucursal</th><th>Cliente</th><th>Estado</th><th>Total</th></tr>${o.slice(0, 12).map((x) => `<tr class="click" data-id="${x.id}"><td>${time(x.created_at)}</td><td>${esc(x.code)}</td><td>${esc(storeName(x.store_id))}</td><td>${esc(x.customer_name || "")}</td><td><span class="pill s-${x.status}">${STATUS[x.status]}</span></td><td>${money(x.total)}</td></tr>`).join("")}</table></div>`;
    el.querySelectorAll("tr[data-id]").forEach((r) => r.addEventListener("click", () => openOrder(r.dataset.id, load)));
  }
  await load();
  const ch = sb.channel("home").on("postgres_changes", { event: "*", schema: "public", table: "orders" }, load).on("postgres_changes", { event: "*", schema: "public", table: "stores" }, load).subscribe();
  const t = setInterval(load, 60000);
  return () => { clearInterval(t); sb.removeChannel(ch); };
}
