// Order detail drawer: timeline, customer, address, payment, rider, notes, recall, cancel, WhatsApp, tracking link.
import { sb, S, $, $$, esc, money, time, dateTime, STATUS, CHANNEL, SERVICE, PAY, nextFor, storeName, isMgr, drawer, closeLayer, toast, errMsg } from "../lib.js";
const CFG = window.BM_CONFIG || {};
export async function setStatus(o, status, note = null, reason = null) {
  const { error } = await sb.rpc("set_order_status", { p_order: o.id, p_status: status, p_note: note, p_cancel_reason: reason });
  if (error) { toast(errMsg(error)); return false; }
  toast(`${o.code} → ${STATUS[status]}`); return true;
}
export async function openOrder(id, onChange) {
  const [{ data: o }, { data: items }, { data: ev }] = await Promise.all([
    sb.from("orders").select("*").eq("id", id).single(),
    sb.from("order_items").select("*").eq("order_id", id).order("id"),
    sb.from("order_events").select("*").eq("order_id", id).order("created_at"),
  ]);
  if (!o) return toast("No se encontró el pedido");
  const riders = isMgr() ? (await sb.from("staff").select("user_id,full_name").eq("role", "rider").eq("active", true).eq("store_id", o.store_id)).data || [] : [];
  const nx = nextFor(o);
  const track = `${CFG.siteUrl || location.origin}${CFG.trackPath || "/seguimiento/"}?t=${o.tracking_token}`;
  const maps = o.lat && o.lng ? `https://maps.google.com/?q=${o.lat},${o.lng}` : o.address ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(o.address + ", Santa Cruz de la Sierra")}` : null;
  const phone = (o.customer_phone || "").replace(/\D/g, "");
  const b = drawer(`${o.code} · #${o.order_no || "–"}`, `
    <div class="row"><span class="pill s-${o.status}">${STATUS[o.status]}</span><span class="pill">${SERVICE[o.service]}</span><span class="pill">${CHANNEL[o.channel]}</span>${o.possible_duplicate ? '<span class="pill s-new">⚠ posible duplicado</span>' : ""}</div>
    ${nx ? `<button class="btn btn--red btn--big btn--block" data-next>${nx[1]}</button>` : ""}
    <div class="card"><h3>Pedido · ${esc(storeName(o.store_id))}</h3>${(items || []).map((i) => `<div class="row" style="justify-content:space-between"><span>${i.qty} × ${esc(i.name)}</span><span>${money(i.line_total)}</span></div>`).join("")}
      <hr><div class="row" style="justify-content:space-between"><span>Subtotal</span><span>${money(o.subtotal)}</span></div>
      <div class="row" style="justify-content:space-between"><span>Delivery</span><span>${money(o.delivery_fee)}</span></div>
      ${+o.discount ? `<div class="row" style="justify-content:space-between"><span>Descuento</span><span>−${money(o.discount)}</span></div>` : ""}
      <div class="row" style="justify-content:space-between;font-weight:700"><span>Total</span><span>${money(o.total)}</span></div>
      ${o.scheduled_for ? `<p class="muted">Programado: ${dateTime(o.scheduled_for)}</p>` : ""}${o.notes ? `<p>📝 ${esc(o.notes)}</p>` : ""}</div>
    <div class="card"><h3>Cliente</h3><b>${esc(o.customer_name || "—")}</b> · ${esc(o.customer_phone || "")}
      ${o.address || maps ? `<p>${esc(o.address || "Ubicación compartida")}${o.reference ? ` (${esc(o.reference)})` : ""} ${maps ? `<a href="${maps}" target="_blank" rel="noopener">Mapa ↗</a>` : ""}</p>` : ""}
      <div class="row">${phone ? `<a class="btn btn--ok btn--sm" target="_blank" rel="noopener" href="https://wa.me/${phone.replace(/^\+/, "")}?text=${encodeURIComponent(`¡Hola ${o.customer_name || ""}! Te escribimos de Burger Match por tu pedido ${o.code}.`)}">WhatsApp</a>` : ""}<button class="btn btn--sm" data-copy>Copiar link de seguimiento</button></div></div>
    <div class="card"><h3>Pago y reparto</h3>
      <div class="grid g2"><label>Método<select data-f="payment_method"><option value="">—</option>${Object.entries(PAY).map(([k, v]) => `<option value="${k}" ${o.payment_method === k ? "selected" : ""}>${v}</option>`).join("")}</select></label>
      <label>Estado<select data-f="payment_status">${["pending", "paid", "refunded"].map((k) => `<option value="${k}" ${o.payment_status === k ? "selected" : ""}>${{ pending: "Pendiente", paid: "Pagado", refunded: "Devuelto" }[k]}</option>`).join("")}</select></label>
      ${o.service === "delivery" ? `<label>Costo delivery<input type="number" min="0" step="0.5" data-f="delivery_fee" value="${o.delivery_fee}"></label>` : ""}
      ${isMgr() ? `<label>Descuento<input type="number" min="0" step="0.5" data-f="discount" value="${o.discount}"></label>` : ""}
      ${riders.length ? `<label>Repartidor<select data-f="rider_id"><option value="">—</option>${riders.map((r) => `<option value="${r.user_id}" ${o.rider_id === r.user_id ? "selected" : ""}>${esc(r.full_name)}</option>`).join("")}</select></label>` : ""}</div>
      <label>Notas<textarea data-f="notes" rows="2">${esc(o.notes || "")}</textarea></label>
      <button class="btn btn--dark btn--sm" data-save>Guardar</button></div>
    <div class="card"><h3>Historial</h3><ul class="tl">${(ev || []).map((e) => `<li><span>${STATUS[e.status]}${e.note ? ` · ${esc(e.note)}` : ""}</span><span>${time(e.created_at)}</span></li>`).join("")}</ul></div>
    <div class="row">${isMgr() && !["new", "cancelled"].includes(o.status) ? `<select data-recall><option value="">Volver a…</option>${["new", "confirmed", "preparing", "cooking", "ready"].filter((s) => s !== o.status).map((s) => `<option value="${s}">${STATUS[s]}</option>`).join("")}</select>` : ""}
      ${o.status !== "cancelled" ? `<button class="btn btn--ghost" data-cancel>Cancelar pedido</button>` : ""}</div>`);
  const done = () => { closeLayer(); onChange && onChange(); };
  $("[data-next]", b)?.addEventListener("click", async () => { if (await setStatus(o, nx[0])) done(); });
  $("[data-copy]", b).addEventListener("click", () => navigator.clipboard.writeText(track).then(() => toast("Link copiado")));
  $("[data-save]", b).addEventListener("click", async () => {
    const patch = {};
    $$("[data-f]", b).forEach((f) => { let v = f.value; if (["delivery_fee", "discount"].includes(f.dataset.f)) v = Number(v) || 0; patch[f.dataset.f] = v === "" ? null : v; });
    const { error } = await sb.from("orders").update(patch).eq("id", o.id);
    if (error) return toast(errMsg(error)); toast("Guardado"); done();
  });
  $("[data-recall]", b)?.addEventListener("change", async (e) => { if (e.target.value && (await setStatus(o, e.target.value, "Vuelto atrás"))) done(); });
  $("[data-cancel]", b)?.addEventListener("click", () => {
    const box = document.createElement("div"); box.className = "card";
    box.innerHTML = `<h3>Motivo</h3><select data-r>${S.reasons.map((r) => `<option value="${r.code}">${esc(r.label)}</option>`).join("")}</select><textarea data-n rows="2" placeholder="Nota"></textarea><button class="btn btn--red btn--sm">Confirmar cancelación</button>`;
    b.appendChild(box); box.scrollIntoView();
    $("button", box).addEventListener("click", async () => { if (await setStatus(o, "cancelled", $("[data-n]", box).value || null, $("[data-r]", box).value)) done(); });
  });
}
