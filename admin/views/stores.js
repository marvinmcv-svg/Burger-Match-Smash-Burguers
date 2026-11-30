// Branches: hours, pause with auto-resume, delivery/pick-up toggles, prep minutes, delivery fee, WhatsApp, address.
import { sb, S, $, $$, esc, toast, errMsg, isAdmin } from "../lib.js";
export async function mount(el) {
  async function load() {
    let q = sb.from("stores").select("*").order("sort"); if (!isAdmin()) q = q.eq("id", S.me.store_id);
    const { data } = await q;
    el.innerHTML = `<div class="grid g2">${(data || []).map((s) => { const paused = s.is_paused && (!s.paused_until || new Date(s.paused_until) > new Date()); return `<div class="card" data-id="${s.id}"><h3>${esc(s.name)}</h3>
      <div class="row" style="margin-bottom:10px">${paused ? `<span class="pill s-new">Pausada${s.paused_until ? ` hasta ${new Date(s.paused_until).toLocaleTimeString("es-BO", { hour: "2-digit", minute: "2-digit", timeZone: "America/La_Paz" })}` : ""}${s.pause_reason ? ` · ${esc(s.pause_reason)}` : ""}</span><button class="btn btn--ok btn--sm" data-resume>Reanudar</button>` : `<select data-pmin><option value="15">15 min</option><option value="30">30 min</option><option value="60">60 min</option><option value="">Hasta reanudar</option></select><input data-preason placeholder="Motivo" style="flex:1"><button class="btn btn--red btn--sm" data-pause>Pausar pedidos</button>`}</div>
      <div class="grid g2"><label>Abre<input type="time" data-f="open_time" value="${s.open_time.slice(0, 5)}"></label><label>Cierra<input type="time" data-f="close_time" value="${s.close_time.slice(0, 5)}"></label>
      <label>Minutos de preparación<input type="number" min="1" max="240" data-f="prep_minutes" value="${s.prep_minutes}"></label><label>Costo delivery (vacío = por WhatsApp)<input type="number" min="0" step="0.5" data-f="delivery_fee" value="${s.delivery_fee ?? ""}"></label>
      <label>WhatsApp<input data-f="whatsapp" value="${esc(s.whatsapp || "")}"></label><label>Plus Code<input data-f="plus_code" value="${esc(s.plus_code || "")}"></label></div>
      <label>Dirección<input data-f="address" value="${esc(s.address || "")}"></label>
      <div class="row"><label class="row"><input type="checkbox" data-f="accepts_delivery" ${s.accepts_delivery ? "checked" : ""}> Delivery</label><label class="row"><input type="checkbox" data-f="accepts_pickup" ${s.accepts_pickup ? "checked" : ""}> Pick up</label></div>
      <button class="btn btn--dark" data-save>Guardar</button><p class="muted">Recordá actualizar también <code>js/data.js</code> si cambiás horarios o WhatsApp.</p></div>`; }).join("")}</div>`;
    $$(".card[data-id]", el).forEach((c) => {
      const id = c.dataset.id, upd = async (p) => { const { error } = await sb.from("stores").update(p).eq("id", id); if (error) toast(errMsg(error)); else { toast("Guardado"); load(); } };
      $("[data-save]", c).addEventListener("click", () => { const p = {}; $$("[data-f]", c).forEach((f) => (p[f.dataset.f] = f.type === "checkbox" ? f.checked : f.value === "" ? null : f.type === "number" ? Number(f.value) : f.value)); upd(p); });
      $("[data-pause]", c)?.addEventListener("click", () => { const m = $("[data-pmin]", c).value; upd({ is_paused: true, pause_reason: $("[data-preason]", c).value || null, paused_until: m ? new Date(Date.now() + m * 60000).toISOString() : null }); });
      $("[data-resume]", c)?.addEventListener("click", () => upd({ is_paused: false, pause_reason: null, paused_until: null }));
    });
  }
  await load();
}
