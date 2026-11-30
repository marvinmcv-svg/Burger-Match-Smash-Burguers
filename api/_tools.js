// Deterministic tools for Mati. The model proposes tool calls; this file validates and executes them.
// Every price, total, deal, opening hour and order comes from js/data.js via catalog(). Never from the model.
"use strict";
const crypto = require("crypto");
const BM = require("../js/data.js");
const CFG = require("../js/config.js");

const C = BM.catalog();
const CUR = BM.config.currency;
const money = (n) => `${CUR} ${n}`;
const KIND_RANK = { main: 0, combo: 1, promo: 2, drink: 3, side: 4, dessert: 5 };

/* ---------------- clock (America/La_Paz) ---------------- */
function laPaz(now = new Date()) {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-GB", { timeZone: BM.config.timezone, hour12: false, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", weekday: "long" }).formatToParts(now).map((x) => [x.type, x.value]));
  const h = +p.hour % 24;
  return { mins: h * 60 + +p.minute, hhmm: `${String(h).padStart(2, "0")}:${p.minute}`, date: `${p.year}-${p.month}-${p.day}`, weekday: p.weekday };
}
const toMin = (s) => { const [h, m] = String(s).split(":").map(Number); return h * 60 + m; };
const fromMin = (m) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
function branchStatus(b, mins) {
  const o = toMin(b.open), c = toMin(b.close);
  if (mins >= o && mins < c) return c - mins <= 30 ? "closing_soon" : "open";
  return mins < o ? "opens_later" : "closed";
}
const isOpenAt = (b, mins) => mins >= toMin(b.open) && mins < toMin(b.close);
const middayAt = (mins) => mins >= toMin(BM.midday.from) && mins < toMin(BM.midday.to);

/* ---------------- text matching ---------------- */
const norm = (s) => String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9#/ ]+/g, " ").replace(/\s+/g, " ").trim();
// local words, English and slang → menu words. A word with a synonym is replaced by it.
const SYNONYMS = {
  "tocino": "bacon", "panceta": "bacon", "beicon": "bacon",
  "queso": "cheddar", "cheese": "cheese",
  "gaseosa": "bebida", "refresco": "bebida", "soda": "bebida", "soft": "bebida", "drink": "bebida", "bebidas": "bebida", "toma": "bebida",
  "coke": "coca", "cocacola": "coca", "pepsy": "pepsi", "guarana": "guarana",
  "papitas": "papas", "fries": "papas", "francesas": "papas", "chips": "papas",
  "pollo": "chicken", "tenders": "tenders", "nuggets": "tenders",
  "double": "doble", "dobles": "doble", "single": "simple", "simples": "simple",
  "egg": "huevo", "huevito": "huevo",
  "postre": "pie", "dessert": "pie", "dulce": "pie", "manzana": "pie",
  "water": "vital", "agua": "vital",
  "onion": "cebolla", "rings": "aros", "anillos": "aros",
  "honey": "miel",
  "spicy": "picante", "picosa": "picante", "picoso": "picante", "picantes": "picante", "jalapeno": "jalapenos",
  "pickles": "pepinillos", "pepinillo": "pepinillos",
  "burgers": "burger", "hamburguesa": "burger", "hamburguesas": "burger", "hambur": "burger",
  "combos": "combo", "promos": "promo", "promocion": "promo", "oferta": "promo",
  "mediodia": "mediodia", "almuerzo": "mediodia", "lunch": "mediodia",
  "bomba": "bomba", "cuarto": "libra", "quarter": "libra",
  "bigbag": "big bag", "bolsa": "bag",
  "mdf": "mdf#cker", "mdfucker": "mdf#cker", "motherfucker": "mdf#cker",
  "bbq": "barbacoa", "barbecue": "barbacoa",
};
const TWO_WORD = { "sin carne": "__meatfree", "sin gluten": "__glutenfree", "coca cola": "coca", "big match": "bigmatch", "big bag": "bigbag", "1/4 de libra": "libra", "cuarto de libra": "libra", "onion rings": "aros", "papas fritas": "papas", "apple pie": "pie", "hey honey": "honey", "honey chick": "honeychick", "la bomba": "bomba" };
const STOP = new Set(["de", "la", "el", "los", "las", "un", "una", "unos", "y", "con", "a", "al", "en", "por", "para", "me", "quiero", "dame", "porfa", "por favor", "the", "and", "with", "i", "want", "que", "hay", "tienen", "algo", "mas", "lo"]);
const NEGATORS = new Set(["sin", "without", "no"]);

function itemTokens(it) {
  const base = norm(`${it.name} ${it.short} ${it.id.replace(/-/g, " ")}`);
  const desc = norm(it.desc);
  const extra = [];
  if (it.kind === "drink") extra.push("bebida");
  if (it.kind === "combo") extra.push("combo", "promo");
  if (it.kind === "promo") extra.push("promo", "mediodia", "combo");
  if (it.kind === "side") extra.push("acompanamiento");
  if (it.kind === "dessert") extra.push("postre", "pie");
  if (it.kind === "main") extra.push("burger");
  if (it.id.startsWith("honeychick") || it.id === "tenders" || it.id.includes("honeychick")) extra.push("chicken");
  if (/picante|jalapen/.test(desc)) extra.push("picante");
  if (it.id === "bigmatch") extra.push("bigmatch");
  if (it.id === "bigbag") extra.push("bigbag");
  if (it.id.includes("honeychick")) extra.push("honeychick");
  if (it.size) extra.push(it.size);
  return { name: new Set(base.split(" ").concat(extra)), desc: new Set(desc.split(" ")) };
}
const TOK = Object.fromEntries(Object.values(C).map((it) => [it.id, itemTokens(it)]));
function parseQuery(q) {
  let s = ` ${norm(q)} `;
  for (const [k, v] of Object.entries(TWO_WORD)) s = s.replace(new RegExp(` ${k.replace(/[/#]/g, "\\$&")} `, "g"), ` ${v} `);
  const words = s.trim().split(" ").filter(Boolean);
  const want = [], without = [];
  let neg = false;
  for (let w of words) {
    if (NEGATORS.has(w)) { neg = true; continue; }
    if (STOP.has(w)) continue;
    if (SYNONYMS[w]) w = SYNONYMS[w];
    for (const part of w.split(" ")) (neg ? without : want).push(part);
    neg = false;
  }
  return { want, without, flags: { meatfree: want.includes("__meatfree"), glutenfree: want.includes("__glutenfree") } };
}
const hasTok = (set, term) => { for (const t of set) if (t === term || (term.length >= 3 && t.startsWith(term))) return true; return false; };

function scoreItems(query, { includePromo = true } = {}) {
  const { want, without } = parseQuery(query);
  const terms = want.filter((w) => !w.startsWith("__"));
  const out = [];
  for (const it of Object.values(C)) {
    if (!includePromo && it.kind === "promo" && !terms.includes("mediodia") && !terms.includes("promo")) continue;
    const tk = TOK[it.id];
    let score = 0, hits = 0;
    for (const t of terms) {
      if (hasTok(tk.name, t)) { score += 3; hits++; }
      else if (hasTok(tk.desc, t)) { score += 1; hits++; }
    }
    let penalty = 0;
    for (const t of without) if (hasTok(tk.name, t) || hasTok(tk.desc, t)) penalty += 4;
    if (!terms.length && without.length && it.kind === "main") score = 1;
    score -= penalty;
    if (terms.length && hits === 0) continue;
    if (score <= 0) continue;
    if (it.kind === "promo" && !terms.includes("mediodia") && !terms.includes("promo")) score -= 0.5;
    out.push({ it, score, full: hits === terms.length });
  }
  out.sort((a, b) => b.full - a.full || b.score - a.score || KIND_RANK[a.it.kind] - KIND_RANK[b.it.kind] || a.it.price - b.it.price);
  return out;
}

/* ---------------- logging ---------------- */
function logMiss(text, reason) { try { console.log(JSON.stringify({ evt: "mati_miss", text: String(text).slice(0, 200), reason: String(reason || "").slice(0, 100), at: new Date().toISOString() })); } catch {} }

/* ---------------- state ---------------- */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function cleanCart(c) { const out = {}; let n = 0; for (const [id, q] of Object.entries(c && typeof c === "object" ? c : {})) { if (!C[id] || n >= 30) continue; const v = Math.max(1, Math.min(50, Math.floor(Number(q)) || 0)); if (v) { out[id] = v; n++; } } return out; }
const str = (v, n = 200) => (typeof v === "string" ? v.slice(0, n).trim() : "") || null;
function sanitizeState(s) {
  s = s && typeof s === "object" ? s : {};
  const o = s.order && typeof s.order === "object" ? s.order : {};
  const order = {
    service: ["delivery", "pickup"].includes(o.service) ? o.service : null,
    branch: BM.branches.some((b) => b.id === o.branch) ? o.branch : null,
    address: str(o.address), reference: str(o.reference),
    location: o.location && Number.isFinite(+o.location.lat) && Number.isFinite(+o.location.lng) && Math.abs(+o.location.lat) <= 90 && Math.abs(+o.location.lng) <= 180 ? { lat: +(+o.location.lat).toFixed(6), lng: +(+o.location.lng).toFixed(6) } : null,
    when: o.when === "asap" || /^([01]\d|2[0-3]):[0-5]\d$/.test(o.when || "") ? o.when : null,
    payment: str(o.payment, 40), name: str(o.name, 60), phone: normPhone(o.phone), notes: str(o.notes, 300),
  };
  const history = (Array.isArray(s.history) ? s.history : []).slice(0, 3).map((h) => ({
    at: Number(h && h.at) || 0, branch: BM.branches.some((b) => b.id === (h && h.branch)) ? h.branch : null,
    service: ["delivery", "pickup"].includes(h && h.service) ? h.service : null, cart: cleanCart(h && h.cart),
    track: h && typeof h.track === "string" && UUID.test(h.track) ? h.track : null, code: h && typeof h.code === "string" ? h.code.slice(0, 12) : null,
  })).filter((h) => Object.keys(h.cart).length);
  const placed = s.placed && typeof s.placed === "object" && typeof s.placed.token === "string" ? { token: s.placed.token.slice(0, 32), id: str(s.placed.id, 16), url: typeof s.placed.url === "string" && s.placed.url.startsWith("https://wa.me/") ? s.placed.url.slice(0, 4000) : null, track: s.placed.track && UUID.test(s.placed.track) ? s.placed.track : null, total: Number(s.placed.total) || 0, branch: str(s.placed.branch, 40) } : null;
  return {
    cart: cleanCart(s.cart), prevCart: s.prevCart ? cleanCart(s.prevCart) : null, order,
    stage: ["browsing", "awaiting_confirmation", "placed"].includes(s.stage) ? s.stage : "browsing",
    token: typeof s.token === "string" ? s.token.slice(0, 32) : null,
    upsold: !!s.upsold, newsShown: !!s.newsShown, history, placed,
  };
}
function normPhone(p) { const d = String(p || "").replace(/\D/g, "").replace(/^591/, ""); return /^[67]\d{7}$/.test(d) ? d : null; }

/* ---------------- cart helpers ---------------- */
const cartLines = (cart) => Object.entries(cart).map(([id, qty]) => ({ id, name: C[id].name, qty, unit: C[id].price, total: C[id].price * qty }));
const cartTotal = (cart) => cartLines(cart).reduce((s, l) => s + l.total, 0);
const cartView = (cart) => ({ lines: cartLines(cart), total: cartTotal(cart), total_text: money(cartTotal(cart)), empty: !Object.keys(cart).length });
function touchCart(ctx, next) {
  ctx.state.prevCart = { ...ctx.state.cart };
  ctx.state.cart = cleanCart(next);
  if (ctx.state.stage === "awaiting_confirmation") { ctx.state.stage = "browsing"; ctx.state.token = null; }
  ctx.emit({ type: "cart", cart: ctx.state.cart });
}

/* resolve "una cheese doble" → id, or options */
function resolveItem(ref, size) {
  if (!ref) return { error: "Falta el producto." };
  if (C[ref]) return applySize(C[ref], size);
  const q = norm(ref);
  const sizeInText = /\bdobles?\b|\bdouble\b/.test(q) ? "doble" : /\bsimples?\b|\bsingle\b/.test(q) ? "simple" : null;
  const want = size || sizeInText;
  let hits = scoreItems(ref, { includePromo: /mediodia|promo|almuerzo/.test(q) });
  if (!hits.length) return { error: `No encontré "${ref}" en el menú.`, miss: true };
  const bare = q.replace(/\b(dobles?|simples?|double|single|una?|el|la|\d+)\b/g, " ").replace(/\s+/g, " ").trim();
  const exact = hits.filter((h) => norm(h.it.short) === bare);
  if (exact.length) hits = exact;
  const top = hits[0].score;
  let best = hits.filter((h) => h.score >= top - 0.01 && h.full);
  if (!best.length) best = [hits[0]];
  // number + unit narrowing ("pepsi 500")
  const num = q.match(/\b(\d{3})\b/);
  if (num && best.length > 1) { const nb = best.filter((h) => h.it.name.includes(num[1])); if (nb.length) best = nb; }
  if (want) { const sb = best.filter((h) => h.it.size === want || !h.it.size); if (sb.length) best = sb; }
  // same burger in two sizes → ask
  const shorts = new Set(best.map((h) => h.it.short));
  if (best.length > 1 && shorts.size === 1 && !want) return { options: best.map((h) => ({ id: h.it.id, name: h.it.name, price: h.it.price })), question: `¿${best[0].it.short} simple o doble?` };
  if (best.length > 1) {
    const drinks = best.filter((h) => h.it.kind === "drink");
    if (drinks.length === best.length) return { options: drinks.map((h) => ({ id: h.it.id, name: h.it.name, price: h.it.price })), question: "¿Qué bebida?" };
    if (best[0].score > best[1].score || best[0].it.kind !== best[1].it.kind) return applySize(best[0].it, want);
    return { options: best.slice(0, 4).map((h) => ({ id: h.it.id, name: h.it.name, price: h.it.price })), question: "¿Cuál de estas?" };
  }
  return applySize(best[0].it, want);
}
function applySize(it, size) {
  if (!size || it.size === size) return { item: it };
  if (it.pair && C[it.pair] && C[it.pair].size === size) return { item: C[it.pair] };
  if (it.kind === "main" || it.kind === "promo") {
    if (it.kind === "promo") { const other = C[it.id.replace(/-(s|d)$/, size === "doble" ? "-d" : "-s")]; if (other) return { item: other }; }
    return { item: it, note: `${it.short} no viene en ${size}; va ${it.size ? it.size : "en su única presentación"}.` };
  }
  return { item: it };
}

/* ---------------- deals ---------------- */
function comboHints(cart, mins, branch) {
  const hints = [];
  const total = cartTotal(cart);
  for (const c of BM.combos) {
    const missing = c.parts.filter((p) => !cart[p]);
    const sep = c.parts.reduce((s, p) => s + C[p].price, 0);
    if (!missing.length) {
      const after = { ...cart }; c.parts.forEach((p) => { after[p]--; if (!after[p]) delete after[p]; }); after[c.id] = (after[c.id] || 0) + 1;
      const t = cartTotal(after);
      if (t < total) hints.push({ type: "switch_to_combo", combo_id: c.id, combo: c.name, saving: total - t, total_if_accepted: t, total_if_accepted_text: money(t) });
    } else if (missing.length === 1 && ["drink", "side"].includes(C[missing[0]].kind) && c.parts.length > 1) {
      const after = { ...cart }; c.parts.filter((p) => cart[p]).forEach((p) => { after[p]--; if (!after[p]) delete after[p]; }); after[c.id] = (after[c.id] || 0) + 1;
      const t = cartTotal(after), extra = t - total;
      if (extra >= 0 && extra < C[missing[0]].price) hints.push({ type: "almost_combo", combo_id: c.id, combo: c.name, missing: C[missing[0]].name, extra_cost: extra, total_if_accepted: t, total_if_accepted_text: money(t), message: extra ? `Por ${money(extra)} más te llevás el ${c.name} (incluye ${C[missing[0]].name}).` : `Al mismo precio te llevás el ${c.name}, que ya incluye ${C[missing[0]].name}.` });
    }
  }
  // Menú MedioDía: eligible burgers in the cart, inside the window, at Equipetrol (or branch not chosen yet)
  if (middayAt(mins) && (!branch || branch === BM.midday.branch)) {
    const swaps = middaySwaps(cart);
    if (swaps.length) {
      const after = applyMidday(cart, swaps), t = cartTotal(after);
      hints.push({ type: "promo_of_the_day", promo: BM.midday.name, applies_to: swaps.map((s) => C[s.from].name), note: `Hasta las ${BM.midday.to}, solo BM Equipetrol; incluye gaseosa chiki.`, combo_id: "mediodia", total_if_accepted: t, total_if_accepted_text: money(t), saving: total - t });
    }
  }
  return hints;
}
function middaySwaps(cart) {
  const out = [];
  for (const b of BM.midday.burgers) for (const sz of ["s", "d"]) {
    const from = b === "honeychick" ? (sz === "s" ? "honeychick" : null) : `${b}-${sz}`;
    if (from && cart[from]) out.push({ from, to: `md-${b}-${sz}`, qty: cart[from] });
  }
  return out;
}
function applyMidday(cart, swaps) { const after = { ...cart }; for (const s of swaps) { delete after[s.from]; after[s.to] = (after[s.to] || 0) + s.qty; } return after; }

/* ---------------- order helpers ---------------- */
const branchByName = (q) => { if (!q) return null; const n = norm(q).replace(/^bm /, ""); return BM.branches.find((b) => b.id === q || norm(b.name) === norm(q) || norm(b.name).replace(/^bm /, "") === n || norm(b.name).includes(n)) || null; };
const branchName = (id) => (BM.branches.find((b) => b.id === id) || {}).name;
function orderProblems(state, mins) {
  const o = state.order, missing = [], problems = [];
  if (!Object.keys(state.cart).length) missing.push("productos");
  if (!o.service) missing.push("delivery o pick up");
  if (!o.branch) missing.push("sucursal");
  if (o.service === "delivery" && !o.address && !o.location) missing.push("dirección o ubicación");
  if (!o.when) missing.push("hora (lo antes posible o HH:MM)");
  if (!o.name) missing.push("nombre");
  if (!o.phone) missing.push("WhatsApp (8 dígitos)");
  const b = BM.branches.find((x) => x.id === o.branch);
  const t = o.when === "asap" ? mins : o.when ? toMin(o.when) : null;
  if (b && t != null && !isOpenAt(b, t)) problems.push(`${b.name} atiende de ${b.open} a ${b.close}.`);
  if (o.when && o.when !== "asap" && toMin(o.when) < mins) problems.push(`Las ${o.when} ya pasaron hoy.`);
  const promo = Object.keys(state.cart).filter((id) => C[id].kind === "promo");
  if (promo.length) {
    if (o.branch && o.branch !== BM.midday.branch) problems.push(`El ${BM.midday.name} es solo en BM Equipetrol.`);
    if (t != null && !middayAt(t)) problems.push(`El ${BM.midday.name} es de ${BM.midday.from} a ${BM.midday.to}.`);
  }
  return { missing, problems };
}
function orderToken(state) { return crypto.createHash("sha256").update(JSON.stringify([state.cart, state.order])).digest("hex").slice(0, 16); }
function localCode(token) { const A = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"; let s = ""; for (let i = 0; i < 5; i++) s += A[parseInt(token.slice(i * 2, i * 2 + 2), 16) % A.length]; return `BM-${s}`; }
function readback(state) {
  const o = state.order;
  const lines = cartLines(state.cart).map((l) => `• ${l.qty} × ${l.name} — ${money(l.total)}`).join("\n");
  const where = o.service === "delivery" ? `🛵 Delivery a ${o.address || "tu ubicación 📍"}${o.reference ? ` (${o.reference})` : ""}` : "🛍️ Pick up";
  return `${lines}\nTotal: ${money(cartTotal(state.cart))}\n${where}\n🏠 ${branchName(o.branch)}\n⏰ ${o.when === "asap" ? "Lo antes posible" : `A las ${o.when}`}\n👤 ${o.name} · ${o.phone}${o.payment ? `\n💳 ${o.payment}` : ""}${o.notes ? `\n📝 ${o.notes}` : ""}`;
}
function waMessage(state, code, trackUrl) {
  const o = state.order;
  let m = `¡Hola ${branchName(o.branch)}! Quiero hacer un pedido 🍔 (vía Mati)\n\n${cartLines(state.cart).map((l) => `• ${l.qty} × ${l.name} — ${money(l.total)}`).join("\n")}\n\nTotal: ${money(cartTotal(state.cart))}\n`;
  m += o.service === "delivery" ? `🛵 Delivery a: ${o.address || "ver ubicación"}${o.reference ? ` (${o.reference})` : ""}\n` : `🛍️ Paso a recoger\n`;
  if (o.location) m += `📍 https://maps.google.com/?q=${o.location.lat},${o.location.lng}\n`;
  m += `⏰ ${o.when === "asap" ? "Lo antes posible" : o.when}\n👤 ${o.name} · ${o.phone}\n`;
  if (o.payment) m += `💳 ${o.payment}\n`;
  if (o.notes) m += `📝 ${o.notes}\n`;
  m += `\nPedido ${code}`;
  if (trackUrl) m += `\nSeguí tu pedido: ${trackUrl}`;
  return m;
}
const waUrl = (num, text) => `https://wa.me/${num}?text=${encodeURIComponent(text)}`;

/* ================= tools ================= */
const T = {};

T.search_menu = ({ query }, ctx) => {
  const { flags } = parseQuery(query);
  if (flags.meatfree) return { note: "Todas nuestras burgers llevan medallón de carne y las Chicken Series llevan pollo: no tenemos opciones sin carne en el menú publicado. Las papas, aros de cebolla y el Apple Pie no llevan carne en su descripción, pero confirmá ingredientes en la sucursal.", results: ["papas", "aros", "applepie"].map((id) => ({ id, name: C[id].name, price: C[id].price })) };
  if (flags.glutenfree) return { note: "No tenemos información de alérgenos ni opciones sin gluten publicadas. Consultá en la sucursal." };
  const hits = scoreItems(query, { includePromo: true }).slice(0, 8);
  if (!hits.length) { logMiss(query, "search_empty"); return { results: [], note: "Sin resultados. Ofrecé el menú por categorías." }; }
  return { results: hits.map((h) => ({ id: h.it.id, name: h.it.name, price: h.it.price, price_text: money(h.it.price), kind: h.it.kind, desc: h.it.desc })) };
};

T.get_item_details = ({ item }) => {
  const r = resolveItem(item);
  if (r.error) { logMiss(item, "details_unknown"); return { error: r.error }; }
  if (r.options) return { options: r.options, question: r.question };
  const it = r.item;
  const combos = BM.combos.filter((c) => c.parts.includes(it.id)).map((c) => ({ id: c.id, name: c.name, price: c.price }));
  const md = BM.midday.burgers.some((b) => it.id === `${b}-s` || it.id === `${b}-d` || (b === "honeychick" && it.id === "honeychick"));
  return {
    id: it.id, name: it.name, price: it.price, price_text: money(it.price), size: it.size,
    ingredients: it.kind === "main" ? `${it.desc}` : it.desc,
    other_size: it.pair ? { id: it.pair, name: C[it.pair].name, price: C[it.pair].price } : null,
    in_combos: combos,
    in_promo: md ? `${BM.midday.name}: ${it.size === "doble" ? money(BM.midday.doble) : money(BM.midday.simple)} con gaseosa chiki, ${BM.midday.from}–${BM.midday.to}, solo BM Equipetrol.` : null,
    allergens: "No tenemos información de alérgenos publicada; consultá en la sucursal antes de pedir.",
  };
};

T.get_whats_new = (_, ctx) => {
  ctx.state.newsShown = true;
  return {
    new_and_featured: BM.featured.map((f) => ({ id: f.ref, name: C[f.ref].name, price: C[f.ref].price, tag: f.tag })),
    combos: BM.combos.map((c) => ({ id: c.id, name: c.name, price: c.price, includes: c.note })),
    todays_promo: { name: BM.midday.name, active_now: middayAt(ctx.clock.mins), when: `todos los días ${BM.midday.from}–${BM.midday.to}`, where: "solo BM Equipetrol", simple: BM.midday.simple, doble: BM.midday.doble, burgers: BM.midday.burgers.map((b) => C[b === "honeychick" ? "honeychick" : `${b}-s`].short) },
    members_only: "Melosa (mozzarella, mermelada de tocino, mayo japonesa): solo para The Burger Matchers Club, no se pide por acá.",
  };
};

T.get_branches = ({ name } = {}, ctx) => {
  const list = name ? [branchByName(name)].filter(Boolean) : BM.branches;
  if (name && !list.length) return { error: `No tenemos una sucursal "${name}". Son: ${BM.branches.map((b) => b.name).join(", ")}.` };
  return {
    local_time: ctx.clock.hhmm,
    branches: list.map((b) => {
      const st = branchStatus(b, ctx.clock.mins);
      return { id: b.id, name: b.name, hours: `${b.open}–${b.close} todos los días`, status: st, status_text: { open: "abierta", closing_soon: `cierra a las ${b.close}`, opens_later: `abre a las ${b.open}`, closed: `cerrada, mañana desde las ${b.open}` }[st], address: b.address || "dirección no publicada: usá 'Cómo llegar' en la web o preguntá por WhatsApp", services: "Dine-In, Delivery y Pick up", midday_promo: b.id === BM.midday.branch };
    }),
  };
};

T.get_deals = (_, ctx) => {
  const st = ctx.state;
  return {
    todays_promo: { name: BM.midday.name, active_now: middayAt(ctx.clock.mins), window: `${BM.midday.from}–${BM.midday.to}`, where: "solo BM Equipetrol", simple: BM.midday.simple, doble: BM.midday.doble, includes: "burger + gaseosa chiki" },
    combos: BM.combos.map((c) => { const sep = c.parts.reduce((s, p) => s + C[p].price, 0); return { id: c.id, name: c.name, price: c.price, includes: c.note, separately: sep, saving: Math.max(0, sep - c.price) }; }),
    cart_hints: comboHints(st.cart, ctx.clock.mins, st.order.branch),
    rules: "Promos válidas en sucursal y WhatsApp, no en PedidosYa. Citá total_if_accepted tal cual.",
  };
};

T.cart_add = ({ items }, ctx) => {
  if (!Array.isArray(items) || !items.length) return { error: "No hay productos para agregar." };
  const next = { ...ctx.state.cart }, added = [], ask = [], notes = [];
  for (const raw of items.slice(0, 10)) {
    const ref = raw && (raw.item || raw.id || raw.name);
    const r = resolveItem(ref, raw && ["simple", "doble"].includes(raw.size) ? raw.size : null);
    if (r.error) { if (r.miss) logMiss(ref, "cart_unknown"); notes.push(r.error); continue; }
    if (r.options) { ask.push({ for: ref, question: r.question, options: r.options }); continue; }
    if (r.note) notes.push(r.note);
    if (!next[r.item.id] && Object.keys(next).length >= 30) { notes.push("Máximo 30 líneas por pedido."); continue; }
    const q = Math.max(1, Math.min(50, Math.floor(Number(raw.qty) || 1)));
    next[r.item.id] = Math.min(50, (next[r.item.id] || 0) + q);
    added.push({ id: r.item.id, name: r.item.name, qty: q, unit: r.item.price });
  }
  if (added.length) touchCart(ctx, next);
  if (ask.length) ctx.emit({ type: "options", options: ask[0].options.slice(0, 4).map((o) => `${o.name} (${money(o.price)})`) });
  return { added, needs_choice: ask, notes, cart: cartView(ctx.state.cart), hints: comboHints(ctx.state.cart, ctx.clock.mins, ctx.state.order.branch) };
};

T.cart_remove = ({ item }, ctx) => {
  const id = findInCart(item, ctx.state.cart);
  if (!id) return { error: `"${item}" no está en tu pedido.`, cart: cartView(ctx.state.cart) };
  const next = { ...ctx.state.cart }; delete next[id]; touchCart(ctx, next);
  return { removed: C[id].name, cart: cartView(ctx.state.cart) };
};
T.cart_set_qty = ({ item, qty }, ctx) => {
  const id = findInCart(item, ctx.state.cart) || (resolveItem(item).item || {}).id;
  if (!id || !C[id]) return { error: `No encontré "${item}".` };
  const q = Math.floor(Number(qty));
  const next = { ...ctx.state.cart };
  if (!(q > 0)) delete next[id]; else next[id] = Math.min(50, q);
  touchCart(ctx, next);
  return { set: { name: C[id].name, qty: next[id] || 0 }, cart: cartView(ctx.state.cart) };
};
T.cart_clear = (_, ctx) => { touchCart(ctx, {}); return { cart: cartView(ctx.state.cart) }; };
T.cart_view = (_, ctx) => ({ cart: cartView(ctx.state.cart), hints: comboHints(ctx.state.cart, ctx.clock.mins, ctx.state.order.branch) });
T.cart_undo = (_, ctx) => {
  if (!ctx.state.prevCart) return { error: "No hay nada para deshacer." };
  const prev = ctx.state.prevCart; touchCart(ctx, prev); ctx.state.prevCart = null;
  return { cart: cartView(ctx.state.cart) };
};
function findInCart(ref, cart) {
  if (!ref) return null;
  if (cart[ref]) return ref;
  const r = resolveItem(ref);
  if (r.item && cart[r.item.id]) return r.item.id;
  if (r.options) { const inCart = r.options.filter((o) => cart[o.id]); if (inCart.length === 1) return inCart[0].id; }
  const n = norm(ref);
  return Object.keys(cart).find((id) => norm(C[id].name).includes(n)) || null;
}

T.cart_swap_to_combo = ({ combo_id }, ctx) => {
  const cart = ctx.state.cart;
  if (combo_id === "mediodia") {
    if (!middayAt(ctx.clock.mins)) return { error: `El ${BM.midday.name} es de ${BM.midday.from} a ${BM.midday.to}.` };
    if (ctx.state.order.branch && ctx.state.order.branch !== BM.midday.branch) return { error: `El ${BM.midday.name} es solo en BM Equipetrol.` };
    const swaps = middaySwaps(cart);
    if (!swaps.length) return { error: "No hay burgers del Menú MedioDía en tu pedido." };
    touchCart(ctx, applyMidday(cart, swaps));
    return { swapped: swaps.map((s) => `${C[s.from].name} → ${C[s.to].name}`), cart: cartView(ctx.state.cart) };
  }
  const c = BM.combos.find((x) => x.id === combo_id);
  if (!c) return { error: "Ese combo no existe." };
  const missing = c.parts.filter((p) => !cart[p]);
  if (missing.length > 1 || (missing.length === 1 && !["drink", "side"].includes(C[missing[0]].kind))) return { error: `Para el ${c.name} te falta: ${missing.map((m) => C[m].name).join(", ")}.` };
  const next = { ...cart };
  c.parts.forEach((p) => { if (next[p]) { next[p]--; if (!next[p]) delete next[p]; } });
  next[c.id] = (next[c.id] || 0) + 1;
  touchCart(ctx, next);
  return { swapped_to: c.name, cart: cartView(ctx.state.cart) };
};

T.suggest_upsell = (_, ctx) => {
  const st = ctx.state;
  if (st.upsold) return { suggestion: null, note: "Ya sugeriste algo en esta conversación." };
  const cart = st.cart;
  if (!Object.keys(cart).length) return { suggestion: null };
  st.upsold = true;
  const almost = comboHints(cart, ctx.clock.mins, st.order.branch).find((h) => h.type === "almost_combo" || h.type === "promo_of_the_day");
  if (almost) return { suggestion: almost };
  const mains = Object.entries(cart).filter(([id]) => ["main", "combo"].includes(C[id].kind)).reduce((s, [, q]) => s + q, 0);
  const drinks = Object.entries(cart).filter(([id]) => C[id].kind === "drink" || C[id].kind === "promo").reduce((s, [, q]) => s + q, 0);
  if (mains && !drinks) return { suggestion: { type: "drink", items: [{ id: "pepsi", name: C.pepsi.name, qty: mains, price: C.pepsi.price }], total_if_accepted: cartTotal(cart) + C.pepsi.price * mains, total_if_accepted_text: money(cartTotal(cart) + C.pepsi.price * mains) } };
  if (!cart.papas && !cart.aros && !cart.hambre && !cart.tenders) return { suggestion: { type: "side", items: [{ id: "papas", name: C.papas.name, qty: 1, price: C.papas.price }], total_if_accepted: cartTotal(cart) + C.papas.price, total_if_accepted_text: money(cartTotal(cart) + C.papas.price) } };
  return { suggestion: null };
};

T.get_my_orders = (_, ctx) => ({ orders: ctx.state.history.map((h, i) => ({ index: i, when: h.at ? new Date(h.at).toISOString().slice(0, 10) : null, branch: branchName(h.branch), service: h.service, items: cartLines(h.cart).map((l) => `${l.qty} × ${l.name}`), total: cartTotal(h.cart), code: h.code })) });
T.reorder = ({ index = 0 }, ctx) => {
  const h = ctx.state.history[Math.max(0, Math.floor(Number(index) || 0))];
  if (!h) return { error: "No tenés pedidos guardados en este dispositivo." };
  touchCart(ctx, h.cart);
  if (h.branch) ctx.state.order.branch = h.branch;
  if (h.service) ctx.state.order.service = h.service;
  return { loaded: cartView(ctx.state.cart), branch: branchName(h.branch), service: h.service };
};

T.set_order_details = (args, ctx) => {
  const o = ctx.state.order, errors = [];
  const changed = (k, v) => { if (o[k] !== v) { o[k] = v; if (ctx.state.stage === "awaiting_confirmation") { ctx.state.stage = "browsing"; ctx.state.token = null; } } };
  if (args.service != null) { const s = norm(args.service); const v = /deliv|domic|envio|llev/.test(s) ? "delivery" : /pick|recog|retir|paso|local/.test(s) ? "pickup" : null; v ? changed("service", v) : errors.push("El servicio es delivery o pick up."); }
  if (args.branch != null) { const b = branchByName(args.branch); b ? changed("branch", b.id) : errors.push(`No tenemos la sucursal "${args.branch}". Son: ${BM.branches.map((x) => x.name).join(", ")}.`); }
  if (args.address != null) changed("address", str(args.address));
  if (args.reference != null) changed("reference", str(args.reference));
  if (args.when != null) {
    const w = norm(args.when);
    if (/^(asap|ya|ahora|lo antes posible|cuanto antes)$/.test(w)) changed("when", "asap");
    else { const m = String(args.when).match(/^(\d{1,2})(?::|h|\.)?(\d{2})?$/); const hh = m ? +m[1] : NaN, mm = m && m[2] ? +m[2] : 0; if (m && hh < 24 && mm < 60) { const v = fromMin(hh * 60 + mm); if (toMin(v) < ctx.clock.mins) errors.push(`Las ${v} ya pasaron (son las ${ctx.clock.hhmm}).`); else changed("when", v); } else errors.push('La hora va como "asap" o HH:MM.'); }
  }
  if (args.name != null) changed("name", str(args.name, 60));
  if (args.phone != null) { const p = normPhone(args.phone); p ? changed("phone", p) : errors.push("El WhatsApp tiene que ser un número boliviano de 8 dígitos que empiece con 6 o 7."); }
  if (args.payment != null) changed("payment", str(args.payment, 40));
  if (args.notes != null) changed("notes", str(args.notes, 300));
  const { missing, problems } = orderProblems(ctx.state, ctx.clock.mins);
  return { errors, problems, still_missing: missing, order: { ...o, branch_name: branchName(o.branch) } };
};

T.request_location = (_, ctx) => { ctx.emit({ type: "location" }); return { ok: true, note: "Se mostró el botón para compartir ubicación. Esperá a que lo toque." }; };

T.prepare_order = (_, ctx) => {
  const { missing, problems } = orderProblems(ctx.state, ctx.clock.mins);
  if (missing.length || problems.length) return { ready: false, still_missing: missing, problems };
  ctx.state.token = orderToken(ctx.state);
  ctx.state.stage = "awaiting_confirmation";
  const summary = readback(ctx.state);
  ctx.emit({ type: "readback", summary });
  return { ready: true, token: ctx.state.token, total: cartTotal(ctx.state.cart), total_text: money(cartTotal(ctx.state.cart)), instruction: "Mostrá el resumen y preguntá si confirma. NO digas que está confirmado. Terminá el turno." };
};

T.place_order = async ({ token }, ctx) => {
  const st = ctx.state;
  if (st.placed && st.placed.token === token) {
    ctx.emit({ type: "order", id: st.placed.id, url: st.placed.url, track: st.placed.track ? trackUrl(st.placed.track) : null, branch: st.placed.branch, total: st.placed.total });
    return { ok: true, duplicate: true, code: st.placed.id, note: "Este pedido ya estaba listo: que toque el botón de WhatsApp." };
  }
  if (!ctx.allowPlace) return { error: "Solo se confirma cuando el cliente dice que sí al resumen." };
  if (st.stage !== "awaiting_confirmation" || !token || token !== st.token || token !== orderToken(st)) return { error: "El pedido cambió desde el resumen. Volvé a llamar a prepare_order." };
  const { missing, problems } = orderProblems(st, ctx.clock.mins);
  if (missing.length || problems.length) return { error: [...missing.map((m) => `Falta ${m}.`), ...problems].join(" ") };
  const b = BM.branches.find((x) => x.id === st.order.branch);
  let code = localCode(token), total = cartTotal(st.cart), track = null;
  if (ctx.backend) {
    const r = await ctx.backend.placeOrder({
      client_ref: `mati-${token}-${st.order.phone}`, channel: "mati", store: b.id, service: st.order.service,
      customer_name: st.order.name, customer_phone: st.order.phone, address: st.order.address, reference: st.order.reference,
      lat: st.order.location ? st.order.location.lat : null, lng: st.order.location ? st.order.location.lng : null,
      scheduled_for: st.order.when === "asap" ? null : st.order.when, notes: [st.order.notes, st.order.payment ? `Pago: ${st.order.payment}` : null].filter(Boolean).join(" · ") || null,
      items: Object.entries(st.cart).map(([id, qty]) => ({ id, qty })),
    });
    if (r && r.business_error) { st.stage = "awaiting_confirmation"; return { error: `No se pudo registrar: ${r.message}. Ofrecé una alternativa.` }; }
    if (r && r.ok) { code = r.code; total = Number(r.total) || total; track = r.tracking_token || null; }
    else console.log(JSON.stringify({ evt: "mati_backend_unreachable", code }));
  }
  const url = waUrl(b.whatsapp, waMessage(st, code, track ? trackUrl(track) : null));
  st.stage = "placed";
  st.placed = { token, id: code, url, track, total, branch: b.name };
  const entry = { branch: b.id, service: st.order.service, cart: { ...st.cart }, code, track };
  st.history = [{ ...entry, at: Date.now() }, ...st.history].slice(0, 3);
  ctx.emit({ type: "order", id: code, url, track: track ? trackUrl(track) : null, branch: b.name, total, entry });
  return { ok: true, code, total, total_text: money(total), branch: b.name, note: "Decile que toque el botón verde para enviarlo por WhatsApp." };
};
const trackUrl = (t) => `${CFG.siteUrl}${CFG.trackPath}?t=${t}`;

T.get_order_status = async (_, ctx) => {
  const h = ctx.state.history[0];
  if (!h) return { error: "No hay pedidos guardados en este dispositivo." };
  const to = BM.branches.find((b) => b.id === h.branch) || { whatsapp: BM.config.callCenter, name: "Burger Match" };
  ctx.emit({ type: "handoff", url: waUrl(to.whatsapp, `¡Hola! Consulto por mi pedido ${h.code || ""}`.trim()), to: to.name });
  if (!h.track || !ctx.backend) return { status: null, code: h.code, note: "No hay seguimiento en vivo para este pedido: que consulte a la sucursal con el botón." };
  const r = await ctx.backend.trackOrder(h.track);
  if (!r || !r.ok) return { status: null, code: h.code, note: "No pude consultar el estado ahora. Que use el botón para preguntar a la sucursal." };
  ctx.emit({ type: "track", url: trackUrl(h.track), code: r.code || h.code });
  return { code: r.code, status: r.status, status_text: STATUS_ES[r.status] || r.status, service: r.service, events: r.events, note: "No inventes tiempos." };
};
const STATUS_ES = { new: "recibido", confirmed: "confirmado", preparing: "en preparación", cooking: "en la plancha", ready: "listo", out_for_delivery: "en camino", delivered: "entregado", cancelled: "cancelado" };

T.handoff_to_human = ({ reason, summary }, ctx) => {
  const b = BM.branches.find((x) => x.id === ctx.state.order.branch);
  const to = b || { whatsapp: BM.config.callCenter, name: "Burger Match" };
  ctx.emit({ type: "handoff", url: waUrl(to.whatsapp, `¡Hola ${to.name}! ${str(reason, 120) || "Necesito ayuda"}.${summary ? `\n${str(summary, 600)}` : ""}`), to: to.name });
  return { ok: true, to: to.name, note: "Se mostró el botón para hablar con una persona." };
};

T.show_options = ({ options }, ctx) => {
  const o = (Array.isArray(options) ? options : []).map((x) => String(x).slice(0, 40)).filter(Boolean).slice(0, 4);
  if (o.length >= 2) ctx.emit({ type: "options", options: o });
  return { ok: o.length >= 2 };
};
T.log_miss = ({ text, reason }) => { logMiss(text, reason); return { ok: true }; };

/* ---------------- schemas (shared by Claude and OpenAI-compatible providers) ---------------- */
const S = (props = {}, req = []) => ({ type: "object", properties: props, required: req, additionalProperties: false });
const s = (d) => ({ type: "string", description: d });
const SCHEMAS = [
  ["search_menu", "Busca en el menú por nombre, ingrediente o tipo (ej: 'picante', 'bacon', 'bebida', 'sin cebolla').", S({ query: s("lo que busca el cliente") }, ["query"])],
  ["get_item_details", "Precio, ingredientes, tamaños, combos y promos de un producto. Siempre incluye el aviso de alérgenos.", S({ item: s("id o nombre") }, ["item"])],
  ["get_whats_new", "Destacados, combos, promo del día y novedades.", S()],
  ["get_branches", "Sucursales, horarios y si están abiertas ahora.", S({ name: s("nombre de sucursal (opcional)") })],
  ["get_deals", "Promo del día, combos con ahorro y sugerencias según el carrito (con total_if_accepted).", S()],
  ["cart_add", "Agrega productos al carrito. Usá ids del índice cuando puedas.", S({ items: { type: "array", items: S({ item: s("id o nombre"), qty: { type: "integer", minimum: 1, maximum: 50 }, size: { type: "string", enum: ["simple", "doble"] } }, ["item"]) } }, ["items"])],
  ["cart_remove", "Quita un producto del carrito.", S({ item: s("id o nombre") }, ["item"])],
  ["cart_set_qty", "Cambia la cantidad de un producto (0 = quitar).", S({ item: s("id o nombre"), qty: { type: "integer", minimum: 0, maximum: 50 } }, ["item", "qty"])],
  ["cart_clear", "Vacía el carrito.", S()],
  ["cart_view", "Muestra el carrito y el total.", S()],
  ["cart_undo", "Deshace el último cambio del carrito.", S()],
  ["cart_swap_to_combo", "Cambia las partes del carrito por un combo ('bigbag', 'hambre') o aplica el Menú MedioDía ('mediodia').", S({ combo_id: s("bigbag | hambre | mediodia") }, ["combo_id"])],
  ["suggest_upsell", "Una sola sugerencia por conversación (combo, bebida o acompañamiento).", S()],
  ["get_my_orders", "Últimos pedidos de este dispositivo (Mi Pedido).", S()],
  ["reorder", "Carga 'lo de siempre': un pedido anterior al carrito.", S({ index: { type: "integer", minimum: 0, maximum: 2 } })],
  ["set_order_details", "Guarda datos del pedido y devuelve lo que falta. Pago solo si el cliente lo menciona.", S({ service: s("delivery | pickup"), branch: s("sucursal"), address: s("dirección"), reference: s("referencia"), when: s("'asap' o HH:MM"), name: s("nombre"), phone: s("WhatsApp 8 dígitos"), payment: s("solo si lo dice"), notes: s("notas") })],
  ["request_location", "Muestra el botón para compartir ubicación (delivery con pin).", S()],
  ["prepare_order", "Valida todo y muestra el resumen para confirmar. Después terminá el turno.", S()],
  ["place_order", "Confirma el pedido SOLO después de que el cliente dijo que sí al resumen.", S({ token: s("token de prepare_order") }, ["token"])],
  ["get_order_status", "Estado del último pedido (Seguí tu burger).", S()],
  ["handoff_to_human", "Botón de WhatsApp para hablar con una persona.", S({ reason: s("motivo"), summary: s("resumen corto") }, ["reason"])],
  ["show_options", "Muestra 2 a 4 botones de respuesta rápida.", S({ options: { type: "array", items: { type: "string" }, minItems: 2, maxItems: 4 } }, ["options"])],
  ["log_miss", "Registra algo que el cliente pidió y no supimos responder.", S({ text: s("texto"), reason: s("motivo") }, ["text"])],
];
const anthropicTools = () => SCHEMAS.map(([name, description, input_schema]) => ({ name, description, input_schema }));
const openaiTools = () => SCHEMAS.map(([name, description, parameters]) => ({ type: "function", function: { name, description, parameters } }));

function makeCtx(state, { now, backend, emit } = {}) {
  const events = [];
  return { state: sanitizeState(state), clock: laPaz(now), backend: backend || null, emit: emit || ((e) => events.push(e)), events, allowPlace: false };
}
async function runTool(name, args, ctx) {
  const fn = T[name];
  if (!fn) return { error: `Herramienta desconocida: ${name}` };
  try { return await fn(args && typeof args === "object" ? args : {}, ctx); }
  catch (e) { console.error(JSON.stringify({ evt: "mati_tool_error", name, msg: String(e && e.message) })); return { error: "Error interno de la herramienta." }; }
}
const menuIndex = () => Object.values(C).map((it) => `${it.id}=${it.name} ${it.price}`).join("; ");

module.exports = { T, runTool, makeCtx, sanitizeState, anthropicTools, openaiTools, laPaz, menuIndex, cartView, cartTotal, normPhone, parseQuery, scoreItems, resolveItem, comboHints, branchStatus, middayAt, SYNONYMS, C, BM };
