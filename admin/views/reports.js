// Reports: KPI tiles vs targets, SVG charts, top items, cancel reasons, CSV export.
import { sb, S, $, esc, money, today, storeOptions, isAdmin, csv, toast, errMsg, CHANNEL, SERVICE, storeName } from "../lib.js";
const bars = (rows, label, value, fmt = (v) => v) => {
  if (!rows.length) return '<p class="muted">Sin datos.</p>';
  const max = Math.max(...rows.map(value), 1), w = 600, bh = 22;
  return `<div class="chart"><svg viewBox="0 0 ${w} ${rows.length * (bh + 6)}" role="img">${rows.map((r, i) => { const v = value(r), bw = (v / max) * (w - 190); return `<text x="0" y="${i * (bh + 6) + 15}">${esc(label(r))}</text><rect x="120" y="${i * (bh + 6)}" width="${Math.max(2, bw)}" height="${bh}" rx="6" fill="#e3261c"/><text x="${126 + bw}" y="${i * (bh + 6) + 15}">${esc(fmt(v))}</text>`; }).join("")}</svg></div>`;
};
export async function mount(el) {
  const d = today(), from0 = new Date(Date.now() - 6 * 86400000).toISOString().slice(0, 10);
  el.innerHTML = `<div class="toolbar"><label>Desde<input type="date" id="rf" value="${from0}"></label><label>Hasta<input type="date" id="rt" value="${d}"></label>${isAdmin() ? `<label>Sucursal<select id="rs">${storeOptions("", { all: true })}</select></label>` : ""}<button class="btn btn--red" id="rgo">Ver</button><button class="btn btn--dark" id="rcsv">CSV pedidos</button></div><div id="rout"></div>`;
  async function load() {
    const { data: r, error } = await sb.rpc("report_summary", { p_from: $("#rf", el).value, p_to: $("#rt", el).value, p_store: $("#rs", el)?.value || null });
    if (error) return ($("#rout", el).innerHTML = `<p class="err">${esc(errMsg(error))}</p>`);
    const tile = (t, v, cls = "", sub = "") => `<div class="card"><h3>${t}</h3><div class="kpi ${cls}">${v}<small>${sub}</small></div></div>`;
    const tgt = (v, good, warn, lower = true) => (v == null ? "" : lower ? (v <= good ? "kpi--ok" : v <= warn ? "kpi--warn" : "kpi--bad") : "");
    $("#rout", el).innerHTML = `<div class="grid g4">${tile("Pedidos", r.orders)}${tile("Venta", money(r.revenue))}${tile("Ticket promedio", money(r.avg_ticket))}${tile("Clientes", r.customers, "", `${r.new_customers} nuevos`)}
      ${tile("Preparación", r.avg_prep_min ?? "—", tgt(r.avg_prep_min, 15, 20), "min · meta ≤ 15")}${tile("Salida", r.avg_out_min ?? "—", tgt(r.avg_out_min, 20, 25), "min · meta ≤ 20")}${tile("Entrega", r.avg_delivery_min ?? "—", tgt(r.avg_delivery_min, 35, 40), "min · meta ≤ 35–40")}${tile("Cancelados", `${r.cancelled_pct}%`, tgt(r.cancelled_pct, 3, 5), `${r.cancelled} · meta < 3%`)}${tile("Tarde (>45 min)", `${r.late_pct}%`, tgt(r.late_pct, 20, 30), "meta < 20%")}</div>
      <div class="grid g2" style="margin-top:14px"><div class="card"><h3>Por día</h3>${bars(r.by_day, (x) => x.day.slice(5), (x) => +x.revenue, money)}</div><div class="card"><h3>Por hora</h3>${bars(r.by_hour, (x) => `${x.hour}:00`, (x) => x.orders)}</div>
      <div class="card"><h3>Por sucursal</h3>${bars(r.by_store, (x) => storeName(x.store), (x) => +x.revenue, money)}</div><div class="card"><h3>Por canal</h3>${bars(r.by_channel, (x) => CHANNEL[x.channel] || x.channel, (x) => x.orders)}</div>
      <div class="card"><h3>Por servicio</h3>${bars(r.by_service, (x) => SERVICE[x.service] || x.service, (x) => x.orders)}</div><div class="card"><h3>Motivos de cancelación</h3>${bars(r.cancel_reasons, (x) => x.reason || "—", (x) => x.n)}</div></div>
      <div class="card" style="margin-top:14px"><h3>Top productos</h3>${bars(r.top_items, (x) => x.name.slice(0, 18), (x) => x.qty)}</div>`;
  }
  $("#rgo", el).addEventListener("click", load);
  $("#rcsv", el).addEventListener("click", async () => {
    let q = sb.from("orders").select("code,order_no,business_day,created_at,store_id,channel,service,status,customer_name,customer_phone,subtotal,delivery_fee,discount,total,payment_method,payment_status,cancel_reason").gte("business_day", $("#rf", el).value).lte("business_day", $("#rt", el).value).order("created_at");
    const st = $("#rs", el)?.value; if (st) q = q.eq("store_id", st);
    const { data, error } = await q; if (error) return toast(errMsg(error)); csv(`pedidos_${$("#rf", el).value}_${$("#rt", el).value}.csv`, data || []);
  });
  await load();
}
