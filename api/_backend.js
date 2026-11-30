// Calls the public Supabase RPCs with the publishable key (6 s timeout). No-ops when not configured.
"use strict";
const CFG = require("../js/config.js");
const BUSINESS = { store_paused: "la sucursal pausó los pedidos", delivery_unavailable: "esa sucursal no está haciendo delivery ahora", pickup_unavailable: "esa sucursal no tiene pick up ahora", invalid_phone: "el número de WhatsApp no es válido", missing_address: "falta la dirección", rate_limited: "hubo muchos pedidos seguidos de ese número", customer_blocked: "no podemos tomar pedidos de ese número" };
async function rpc(fn, body) {
  const url = process.env.SUPABASE_URL || CFG.supabaseUrl, key = process.env.SUPABASE_PUBLISHABLE_KEY || CFG.supabaseKey;
  if (!url || !key) return null;
  const ctrl = new AbortController(), t = setTimeout(() => ctrl.abort(), 6000);
  try {
    const r = await fetch(`${url}/rest/v1/rpc/${fn}`, { method: "POST", signal: ctrl.signal, headers: { "Content-Type": "application/json", apikey: key, Authorization: `Bearer ${key}` }, body: JSON.stringify(body) });
    const j = await r.json().catch(() => null);
    return { status: r.status, body: j };
  } catch { return null; } finally { clearTimeout(t); }
}
function configured() { return !!((process.env.SUPABASE_URL || CFG.supabaseUrl) && (process.env.SUPABASE_PUBLISHABLE_KEY || CFG.supabaseKey)); }
async function placeOrder(payload) {
  const r = await rpc("place_order", { payload });
  if (!r) return null;
  if (r.status < 300 && r.body && r.body.ok) return r.body;
  const code = String((r.body && (r.body.message || r.body.error)) || "");
  if (code.startsWith("sold_out:")) return { business_error: true, message: `se agotó ${code.slice(9)}` };
  if (code.startsWith("promo_unavailable:")) return { business_error: true, message: "el Menú MedioDía es solo en BM Equipetrol de 11 a 17" };
  if (BUSINESS[code]) return { business_error: true, message: BUSINESS[code] };
  return null;
}
async function trackOrder(token) { const r = await rpc("track_order", { token }); return r && r.status < 300 && r.body ? { ok: true, ...r.body } : null; }
module.exports = { configured, placeOrder, trackOrder };
