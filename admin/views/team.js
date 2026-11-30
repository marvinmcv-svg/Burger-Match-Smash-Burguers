// Team: list, create users, change role/store/active, reset password.
import { sb, S, $, $$, esc, toast, errMsg, ROLE, modal, closeLayer, storeName } from "../lib.js";
export async function mount(el) {
  const roles = Object.keys(ROLE).filter((r) => r !== "owner" || S.me.role === "owner");
  const storeSel = (v) => `<option value="">—</option>${S.stores.map((s) => `<option value="${s.id}" ${s.id === v ? "selected" : ""}>${esc(s.name)}</option>`).join("")}`;
  async function load() {
    const { data } = await sb.from("staff").select("*").order("created_at");
    el.innerHTML = `<div class="toolbar"><button class="btn btn--red" id="tnew">+ Nuevo usuario</button></div><div class="scroll"><table><tr><th>Nombre</th><th>Email</th><th>Rol</th><th>Sucursal</th><th>Activo</th><th></th></tr>${(data || []).map((u) => `<tr data-id="${u.user_id}"><td>${esc(u.full_name)}</td><td>${esc(u.email || "")}</td><td><select data-f="role">${roles.concat(roles.includes(u.role) ? [] : [u.role]).map((r) => `<option value="${r}" ${r === u.role ? "selected" : ""}>${ROLE[r]}</option>`).join("")}</select></td><td><select data-f="store">${storeSel(u.store_id)}</select></td><td><input type="checkbox" data-f="active" ${u.active ? "checked" : ""}></td><td class="row"><button class="btn btn--sm btn--dark" data-save>Guardar</button><button class="btn btn--sm" data-pw>Contraseña</button></td></tr>`).join("")}</table></div>`;
    $$("tr[data-id]", el).forEach((tr) => {
      $("[data-save]", tr).addEventListener("click", async () => { const { error } = await sb.rpc("admin_update_staff", { p_user: tr.dataset.id, p_role: $("[data-f=role]", tr).value, p_store: $("[data-f=store]", tr).value || null, p_active: $("[data-f=active]", tr).checked }); error ? toast(errMsg(error)) : (toast("Guardado"), load()); });
      $("[data-pw]", tr).addEventListener("click", () => { const m = modal("Nueva contraseña", `<label>Contraseña (8+)<input type="password" id="np" minlength="8"></label><button class="btn btn--red" id="npgo">Cambiar</button>`); $("#npgo", m).addEventListener("click", async () => { const { error } = await sb.rpc("admin_set_password", { p_user: tr.dataset.id, p_password: $("#np", m).value }); error ? toast(errMsg(error)) : (toast("Contraseña cambiada"), closeLayer()); }); });
    });
    $("#tnew", el).addEventListener("click", () => {
      const m = modal("Nuevo usuario", `<label>Nombre<input id="un"></label><label>Email<input type="email" id="ue"></label><label>Contraseña temporal (8+)<input id="up" minlength="8"></label><label>Rol<select id="ur">${roles.map((r) => `<option value="${r}">${ROLE[r]}</option>`).join("")}</select></label><label>Sucursal (no para dueño/admin)<select id="us">${storeSel("")}</select></label><label>Teléfono<input id="uph"></label><button class="btn btn--red" id="ugo">Crear</button>`);
      $("#ugo", m).addEventListener("click", async () => { const { error } = await sb.rpc("admin_create_staff", { p_email: $("#ue", m).value, p_password: $("#up", m).value, p_full_name: $("#un", m).value, p_role: $("#ur", m).value, p_store: $("#us", m).value || null, p_phone: $("#uph", m).value || null }); error ? toast(errMsg(error)) : (toast("Usuario creado"), closeLayer(), load()); });
    });
  }
  await load();
}
