// Backoffice shell: auth, role-based navigation, hash router, lazy views.
import { sb, S, $, esc, toast, errMsg, ROLE, unlockAudio, closeLayer } from "./lib.js";
const VIEWS = [
  ["home", "Hoy", ["owner", "admin", "manager"]],
  ["orders", "Pedidos", ["owner", "admin", "manager", "cashier", "kitchen", "rider"]],
  ["neworder", "Nuevo pedido", ["owner", "admin", "manager", "cashier"]],
  ["customers", "Clientes", ["owner", "admin", "manager", "cashier"]],
  ["stores", "Sucursales", ["owner", "admin", "manager"]],
  ["availability", "Disponibilidad", ["owner", "admin", "manager", "cashier", "kitchen"]],
  ["menu", "Menú", ["owner", "admin"]],
  ["reports", "Reportes", ["owner", "admin", "manager", "cashier"]],
  ["team", "Equipo", ["owner", "admin"]],
  ["audit", "Auditoría", ["owner", "admin"]],
  ["account", "Mi cuenta", ["owner", "admin", "manager", "cashier", "kitchen", "rider"]],
];
let cleanup = null;
document.addEventListener("pointerdown", unlockAudio, { once: true });

async function boot() {
  if (!sb) { document.body.innerHTML = `<div class="login"><div class="login__card"><div class="brand"><span class="logo">BM</span><b>Burger Match</b></div><h1>Backoffice</h1><p>El backend todavía no está conectado. Completá <code>supabaseUrl</code> y <code>supabaseKey</code> en <code>js/config.js</code> (ver README).</p></div></div>`; return; }
  const { data } = await sb.auth.getSession();
  if (!data.session) return showLogin();
  const { data: me } = await sb.from("staff").select("*").eq("user_id", data.session.user.id).maybeSingle();
  if (!me || !me.active) { await sb.auth.signOut(); showLogin("Tu usuario no tiene acceso."); return; }
  S.me = me;
  const [st, mn, rs] = await Promise.all([sb.from("stores").select("*").order("sort"), sb.from("menu_items").select("*").order("sort"), sb.from("cancel_reasons").select("*").order("sort")]);
  S.stores = st.data || []; S.menu = mn.data || []; S.reasons = rs.data || [];
  $("#login").hidden = true; $("#app").hidden = false;
  $("#who").innerHTML = `<span>${esc(me.full_name)} · ${ROLE[me.role]}${me.store_id ? ` · ${esc((S.stores.find((s) => s.id === me.store_id) || {}).name || "")}` : ""}</span><button class="btn btn--sm btn--ghost" id="logout">Salir</button>`;
  $("#logout").addEventListener("click", async () => { await sb.auth.signOut(); location.hash = ""; location.reload(); });
  addEventListener("hashchange", route);
  route();
}
function showLogin(msg = "") {
  $("#app").hidden = true; $("#login").hidden = false; $("#lerr").textContent = msg;
  $("#loginform").onsubmit = async (e) => {
    e.preventDefault(); $("#lerr").textContent = "";
    const { error } = await sb.auth.signInWithPassword({ email: $("#lemail").value.trim(), password: $("#lpass").value });
    if (error) { $("#lerr").textContent = "Email o contraseña incorrectos."; return; }
    boot();
  };
}
async function route() {
  const allowed = VIEWS.filter(([, , roles]) => roles.includes(S.me.role));
  let name = location.hash.replace(/^#\/?/, "").split("?")[0] || allowed[0][0];
  if (!allowed.some(([v]) => v === name)) name = allowed[0][0];
  $("#nav").innerHTML = `<div class="brand"><span class="logo">BM</span><span>Burger Match</span></div>` + allowed.map(([v, t]) => `<a href="#/${v}" class="${v === name ? "on" : ""}" data-v="${v}">${t}${v === "orders" ? ' <span class="badge" id="newbadge" hidden></span>' : ""}</a>`).join("");
  $("#vtitle").textContent = VIEWS.find(([v]) => v === name)[1];
  closeLayer();
  if (cleanup) { try { cleanup(); } catch {} cleanup = null; }
  const old = $("#view"), el = document.createElement("div"); el.id = "view"; old.replaceWith(el);
  el.innerHTML = `<p class="empty">Cargando…</p>`;
  try { const mod = await import(`./views/${name}.js?v=1`); cleanup = (await mod.mount(el)) || null; }
  catch (e) { console.error(e); el.innerHTML = `<p class="empty">No se pudo cargar: ${esc(errMsg(e))}</p>`; }
}
boot().catch((e) => toast(errMsg(e)));
