// Live kanban board per store.
import { sb, S, $, $$, esc, money, time, STATUS, CHANNEL, SERVICE, nextFor, isAdmin, storeOptions, ageMin, beep, today } from "../lib.js";
import { openOrder, setStatus } from "./order-actions.js";
const COLS = [["new"], ["confirmed"], ["preparing", "cooking"], ["ready"], ["out_for_delivery"]];
export async function mount(el) {
  let store = isAdmin() ? localStorage.getItem("bm_board_store") || "" : S.me.store_id;
  let orders = [], seen = new Set(), first = true, fresh = new Set();
  el.innerHTML = `<div class="toolbar">${isAdmin() ? `<label>Sucursal<select id="bstore">${storeOptions(store, { all: true })}</select></label>` : ""}<span class="muted" id="live">● en vivo</span></div><div class="board" id="board"></div>`;
  $("#bstore", el)?.addEventListener("change", (e) => { store = e.target.value; localStorage.setItem("bm_board_store", store); load(); resub(); });
  async function load() {
    let q = sb.from("orders").select("id,code,order_no,status,service,channel,store_id,created_at,scheduled_for,customer_name,total,possible_duplicate,order_items(name,qty)")
      .or(`status.in.(new,confirmed,preparing,cooking,ready,out_for_delivery),and(business_day.eq.${today()},status.eq.delivered)`).order("created_at");
    if (store) q = q.eq("store_id", store);
    if (S.me.role === "rider") q = q.eq("service", "delivery");
    const { data, error } = await q;
    if (error) { $("#live", el).textContent = "⚠ sin conexión"; return; }
    $("#live", el).textContent = "● en vivo";
    const newOnes = (data || []).filter((o) => o.status === "new" && !seen.has(o.id));
    if (!first && newOnes.length) { beep(); newOnes.forEach((o) => fresh.add(o.id)); if (document.hidden && "Notification" in window && Notification.permission === "granted") new Notification(`Nuevo pedido ${newOnes[0].code}`, { body: `${newOnes[0].customer_name || ""} · ${money(newOnes[0].total)}` }); }
    (data || []).forEach((o) => seen.add(o.id));
    first = false; orders = data || []; render();
  }
  function render() {
    const nNew = orders.filter((o) => o.status === "new").length;
    document.title = nNew ? `(${nNew}) Pedidos · Burger Match` : "Pedidos · Burger Match";
    const badge = document.getElementById("newbadge"); if (badge) { badge.hidden = !nNew; badge.textContent = nNew; }
    $("#board", el).innerHTML = COLS.map((sts) => {
      const list = orders.filter((o) => sts.includes(o.status));
      return `<section class="col"><h2><span>${sts.map((s) => STATUS[s]).join(" / ")}</span><span>${list.length}</span></h2>${list.map(card).join("") || '<p class="muted">—</p>'}</section>`;
    }).join("");
    $$(".oc", el).forEach((c) => c.addEventListener("click", (e) => { if (e.target.closest("[data-adv]")) return; fresh.delete(c.dataset.id); openOrder(c.dataset.id, load); }));
    $$("[data-adv]", el).forEach((b) => b.addEventListener("click", async () => { const o = orders.find((x) => x.id === b.dataset.adv); b.disabled = true; if (await setStatus(o, b.dataset.to)) load(); else b.disabled = false; }));
  }
  function card(o) {
    const age = ageMin(o.created_at), nx = nextFor(o);
    const canAdv = nx && (S.me.role !== "kitchen" || ["confirmed", "preparing", "cooking", "ready"].includes(nx[0])) && (S.me.role !== "rider" || ["out_for_delivery", "delivered"].includes(nx[0]));
    return `<article class="oc ${age >= 20 ? "red" : age >= 10 ? "amber" : ""} ${fresh.has(o.id) ? "fresh" : ""}" data-id="${o.id}" tabindex="0">
      <div class="oc__top"><span>#${o.order_no || "–"} · ${esc(o.code)}</span><span>${age} min</span></div>
      <div class="oc__meta"><span class="pill">${SERVICE[o.service]}</span><span class="pill">${CHANNEL[o.channel]}</span>${o.scheduled_for ? `<span class="pill">⏰ ${time(o.scheduled_for)}</span>` : ""}${o.possible_duplicate ? '<span class="pill s-new">⚠ duplicado?</span>' : ""}${!store ? `<span class="pill">${esc((S.stores.find((s) => s.id === o.store_id) || {}).name || "")}</span>` : ""}</div>
      <div class="oc__items">${(o.order_items || []).map((i) => `${i.qty}× ${esc(i.name)}`).join(" · ")}</div>
      <div class="row" style="justify-content:space-between"><span>${esc(o.customer_name || "")}</span><b>${money(o.total)}</b></div>
      ${canAdv ? `<button class="btn btn--red" data-adv="${o.id}" data-to="${nx[0]}">${nx[1]}</button>` : ""}</article>`;
  }
  let ch = null;
  function resub() {
    if (ch) sb.removeChannel(ch);
    ch = sb.channel("board-" + (store || "all")).on("postgres_changes", { event: "*", schema: "public", table: "orders", ...(store ? { filter: `store_id=eq.${store}` } : {}) }, () => load())
      .subscribe((s) => { if (s === "SUBSCRIBED") load(); });
  }
  if ("Notification" in window && Notification.permission === "default") Notification.requestPermission().catch(() => {});
  const vis = () => { if (!document.hidden) load(); };
  document.addEventListener("visibilitychange", vis);
  const poll = setInterval(load, 60000), tick = setInterval(render, 30000);
  await load(); resub();
  return () => { clearInterval(poll); clearInterval(tick); document.removeEventListener("visibilitychange", vis); if (ch) sb.removeChannel(ch); document.title = "Pedidos · Burger Match"; };
}
