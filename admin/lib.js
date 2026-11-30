// Shared backoffice helpers: Supabase client, state, formatters, labels, UI primitives, beep, CSV.
import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/+esm";
const CFG = window.BM_CONFIG || {};
export const sb = CFG.supabaseUrl && CFG.supabaseKey ? createClient(CFG.supabaseUrl, CFG.supabaseKey, { auth: { persistSession: true } }) : null;
export const S = { me: null, stores: [], menu: [], reasons: [] };
export const TZ = "America/La_Paz";
export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
export const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
export const money = (n) => `Bs ${Number(n || 0).toLocaleString("es-BO", { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;
export const time = (t) => (t ? new Date(t).toLocaleTimeString("es-BO", { hour: "2-digit", minute: "2-digit", timeZone: TZ }) : "");
export const dateTime = (t) => (t ? new Date(t).toLocaleString("es-BO", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", timeZone: TZ }) : "");
export const today = () => new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(new Date());
export const STATUS = { new: "Nuevo", confirmed: "Confirmado", preparing: "Preparando", cooking: "En plancha", ready: "Listo", out_for_delivery: "En camino", delivered: "Entregado", cancelled: "Cancelado" };
export const NEXT = { new: ["confirmed", "Confirmar"], confirmed: ["preparing", "Empezar"], preparing: ["cooking", "A la plancha"], cooking: ["ready", "¡Listo!"], ready: { delivery: ["out_for_delivery", "Despachar"], pickup: ["delivered", "Entregar"], dine_in: ["delivered", "Entregar"] }, out_for_delivery: ["delivered", "Entregar"] };
export const nextFor = (o) => { const n = NEXT[o.status]; return !n ? null : Array.isArray(n) ? n : n[o.service]; };
export const CHANNEL = { web: "Web", mati: "Mati", whatsapp: "WhatsApp", phone: "Teléfono", walk_in: "Mostrador", pedidosya: "PedidosYa" };
export const SERVICE = { delivery: "Delivery", pickup: "Pick up", dine_in: "En local" };
export const ROLE = { owner: "Dueño", admin: "Admin", manager: "Encargado", cashier: "Cajero", kitchen: "Cocina", rider: "Repartidor" };
export const PAY = { cash: "Efectivo", qr: "QR", card: "Tarjeta", pedidosya: "PedidosYa", other: "Otro" };
export const storeName = (id) => (S.stores.find((s) => s.id === id) || {}).name || id || "—";
export const isAdmin = () => ["owner", "admin"].includes(S.me?.role);
export const isMgr = () => ["owner", "admin", "manager"].includes(S.me?.role);
const ERR = { forbidden: "No tenés permiso para eso.", forbidden_store: "Esa sucursal no es tuya.", role_forbidden: "Tu rol no puede hacer ese cambio.", not_delivery: "Ese pedido no es delivery.", cancel_reason_required: "Elegí un motivo de cancelación.", cancel_note_required: "Escribí una nota para 'Otro'.", cancel_needs_manager: "Cancelar después de empezar necesita un encargado.", recall_needs_manager: "Volver atrás necesita un encargado.", reopen_needs_manager: "Reabrir necesita un encargado.", weak_password: "La contraseña necesita 8 caracteres o más.", email_taken: "Ese email ya existe.", only_owner: "Solo el dueño puede hacer eso.", cannot_change_self: "No podés cambiar tu propio rol ni desactivarte.", store_paused: "La sucursal está pausada.", invalid_phone: "Teléfono inválido.", missing_address: "Falta la dirección.", rate_limited: "Demasiados pedidos seguidos." };
export function errMsg(e) { const m = String(e?.message || e || ""); if (m.startsWith("sold_out:")) return `Agotado: ${m.slice(9)}`; if (m.startsWith("promo_unavailable:")) return "El Menú MedioDía es solo en Equipetrol de 11 a 17."; return ERR[m] || m || "Algo salió mal."; }
let tt;
export function toast(m) { const t = $("#toast"); t.textContent = m; t.classList.add("on"); clearTimeout(tt); tt = setTimeout(() => t.classList.remove("on"), 2600); }
export function closeLayer() { $("#layer").innerHTML = ""; }
document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeLayer(); });
export function drawer(title, html) {
  $("#layer").innerHTML = `<div class="scrim" data-x></div><aside class="drawer" role="dialog" aria-modal="true" aria-label="${esc(title)}"><div class="drawer__h"><b>${esc(title)}</b><button class="btn btn--sm" data-x>✕</button></div><div class="drawer__b">${html}</div></aside>`;
  $$("[data-x]", $("#layer")).forEach((x) => x.addEventListener("click", closeLayer));
  return $(".drawer__b", $("#layer"));
}
export function modal(title, html) {
  $("#layer").innerHTML = `<div class="scrim" data-x></div><div class="modal" role="dialog" aria-modal="true"><h2>${esc(title)}</h2>${html}<div class="row" style="justify-content:flex-end"><button class="btn btn--ghost" data-x>Cerrar</button></div></div>`;
  $$("[data-x]", $("#layer")).forEach((x) => x.addEventListener("click", closeLayer));
  return $(".modal", $("#layer"));
}
let actx;
export function unlockAudio() { try { actx = actx || new (window.AudioContext || window.webkitAudioContext)(); if (actx.state === "suspended") actx.resume(); } catch {} }
export function beep() { try { unlockAudio(); const o = actx.createOscillator(), g = actx.createGain(); o.type = "square"; o.frequency.value = 880; g.gain.value = .08; o.connect(g).connect(actx.destination); o.start(); o.frequency.setValueAtTime(660, actx.currentTime + .15); o.stop(actx.currentTime + .3); } catch {} }
export function csv(name, rows) {
  if (!rows.length) return toast("Nada para exportar");
  const keys = Object.keys(rows[0]);
  const body = [keys.join(","), ...rows.map((r) => keys.map((k) => `"${String(r[k] ?? "").replace(/"/g, '""')}"`).join(","))].join("\n");
  const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob(["﻿" + body], { type: "text/csv" })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
export const storeOptions = (sel, { all } = {}) => (all ? `<option value="">Todas</option>` : "") + S.stores.filter((s) => isAdmin() || s.id === S.me.store_id).map((s) => `<option value="${s.id}" ${s.id === sel ? "selected" : ""}>${esc(s.name)}</option>`).join("");
export const ageMin = (t) => Math.floor((Date.now() - new Date(t).getTime()) / 60000);
