// "86" board: big touch targets to mark items sold out per store.
import { sb, S, $, $$, esc, toast, errMsg, isAdmin, storeOptions } from "../lib.js";
export async function mount(el) {
  let store = S.me.store_id || (S.stores[0] || {}).id;
  el.innerHTML = `${isAdmin() ? `<div class="toolbar"><label>Sucursal<select id="ast">${storeOptions(store)}</select></label></div>` : ""}<p class="muted">Tocá un producto para marcarlo agotado. Se bloquea al instante en la web y en Mati.</p><div id="alist"></div>`;
  $("#ast", el)?.addEventListener("change", (e) => { store = e.target.value; load(); });
  async function load() {
    const { data } = await sb.from("store_item_availability").select("item_id,available").eq("store_id", store);
    const off = new Set((data || []).filter((a) => !a.available).map((a) => a.item_id));
    const groups = {}; S.menu.filter((m) => m.active && m.kind !== "promo").forEach((m) => (groups[m.category || m.kind] = groups[m.category || m.kind] || []).push(m));
    $("#alist", el).innerHTML = Object.entries(groups).map(([g, items]) => `<h2 style="font-size:.9rem;text-transform:uppercase;letter-spacing:.1em;margin:18px 0 8px">${esc(g)}</h2><div class="avail">${items.map((m) => `<button type="button" data-id="${m.id}" aria-pressed="${!off.has(m.id)}">${esc(m.name)}<br><small>${off.has(m.id) ? "AGOTADO" : "Disponible"}</small></button>`).join("")}</div>`).join("");
    $$("[data-id]", el).forEach((b) => b.addEventListener("click", async () => {
      const available = b.getAttribute("aria-pressed") !== "true";
      const { error } = await sb.from("store_item_availability").upsert({ store_id: store, item_id: b.dataset.id, available, updated_at: new Date().toISOString(), updated_by: S.me.user_id });
      if (error) return toast(errMsg(error)); toast(available ? "Disponible de nuevo" : "Marcado agotado"); load();
    }));
  }
  await load();
  const ch = sb.channel("avail").on("postgres_changes", { event: "*", schema: "public", table: "store_item_availability" }, load).subscribe();
  return () => sb.removeChannel(ch);
}
