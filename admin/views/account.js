// My account: profile summary and password change.
import { sb, S, $, esc, toast, errMsg, ROLE, storeName } from "../lib.js";
export async function mount(el) {
  el.innerHTML = `<div class="grid g2"><div class="card"><h3>Perfil</h3><p><b>${esc(S.me.full_name)}</b><br>${esc(S.me.email || "")}<br>${ROLE[S.me.role]}${S.me.store_id ? ` · ${esc(storeName(S.me.store_id))}` : ""}</p></div>
    <div class="card"><h3>Cambiar contraseña</h3><label>Nueva contraseña<input type="password" id="p1" minlength="8" autocomplete="new-password"></label><label>Repetir<input type="password" id="p2" autocomplete="new-password"></label><p class="err" id="perr"></p><button class="btn btn--red" id="pgo">Cambiar</button></div></div>`;
  $("#pgo", el).addEventListener("click", async () => {
    const a = $("#p1", el).value, b = $("#p2", el).value;
    if (a.length < 8) return ($("#perr", el).textContent = "Mínimo 8 caracteres.");
    if (a !== b) return ($("#perr", el).textContent = "No coinciden.");
    const { error } = await sb.auth.updateUser({ password: a });
    if (error) return ($("#perr", el).textContent = errMsg(error)); toast("Contraseña cambiada"); $("#p1", el).value = $("#p2", el).value = "";
  });
}
