/* Mati — AI receptionist for Burger Match.
   Talks to /api/chat (Claude). If the API is unavailable (no key configured,
   network error) it falls back to a built-in FAQ so visitors are never left hanging. */
(() => {
  "use strict";
  const BM = window.BM;
  const chat = document.querySelector("[data-chat]");
  const log = document.querySelector("[data-chat-log]");
  const form = document.querySelector("[data-chat-form]");
  const input = form.querySelector("input");
  const quick = document.querySelector("[data-chat-quick]");
  const fab = document.querySelector(".chat-fab");

  const GREETING = "¡Hola! Soy Mati 🍔 de Burger Match. Te ayudo a elegir tu burger, encontrar la sucursal más cerca o hacer tu pedido. ¿Qué se te antoja hoy?";
  const QUICK = ["¿Qué me recomendás?", "¿Hasta qué hora abren?", "¿Dónde están?", "¿Qué es la Big Bag?", "¿Cómo entro al TBMC?"];

  let history = load();
  let busy = false;
  function load() { try { return JSON.parse(sessionStorage.getItem("bm-chat")) || []; } catch { return []; } }
  function save() { try { sessionStorage.setItem("bm-chat", JSON.stringify(history.slice(-20))); } catch { /* ignore */ } }
  const esc = (s) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  /* Action tags: [[ORDER:burger-id]] [[MENU]] [[BRANCHES]] [[WHATSAPP]] [[CLUB]] */
  function parseActions(text) {
    const actions = [];
    const clean = text.replace(/\[\[(ORDER|MENU|BRANCHES|WHATSAPP|CLUB)(?::([a-z0-9-]+))?\]\]/gi, (_, type, id) => {
      actions.push({ type: type.toUpperCase(), id });
      return "";
    }).replace(/[ \t]+\n/g, "\n").trim();
    return { clean, actions };
  }

  function bubble(role, text, actions = []) {
    const el = document.createElement("div");
    el.className = `msg ${role}`;
    el.innerHTML = esc(text).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>");
    const btns = actions.map((a) => {
      if (a.type === "ORDER") {
        const m = BM.MENU.find((x) => x.id === a.id);
        return m ? `<a href="${BM.wa(`¡Hola Burger Match! Quiero pedir una ${m.name} 🍔`)}" target="_blank" rel="noopener">Pedir ${esc(m.name)}</a>` : "";
      }
      if (a.type === "MENU") return `<a href="#menu" data-close>Ver el menú</a>`;
      if (a.type === "BRANCHES") return `<a href="#sucursales" data-close>Ver sucursales</a>`;
      if (a.type === "CLUB") return `<a href="#club" data-close>Ver TBMC</a>`;
      if (a.type === "WHATSAPP") return `<a href="https://wa.me/${BM.WHATSAPP}" target="_blank" rel="noopener">WhatsApp</a>`;
      return "";
    }).join("");
    if (btns) el.insertAdjacentHTML("beforeend", `<div class="msg-actions">${btns}</div>`);
    log.appendChild(el);
    log.scrollTop = log.scrollHeight;
  }
  log.addEventListener("click", (e) => { if (e.target.closest("[data-close]")) closeChat(); });

  function typing(on) {
    let t = log.querySelector(".typing");
    if (on && !t) { t = document.createElement("div"); t.className = "msg bot typing"; t.innerHTML = "<i></i><i></i><i></i>"; log.appendChild(t); log.scrollTop = log.scrollHeight; }
    if (!on && t) t.remove();
  }
  function renderQuick() { quick.innerHTML = history.length > 2 ? "" : QUICK.map((q) => `<button type="button">${q}</button>`).join(""); }
  quick.addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) send(b.textContent); });

  function context() {
    const h = BM.boliviaHour();
    const open = BM.BRANCHES.filter((b) => BM.isOpen(b, h)).map((b) => b.name);
    const hh = String(Math.floor(h)).padStart(2, "0"), mm = String(Math.round((h % 1) * 60)).padStart(2, "0");
    return `Hora actual en Santa Cruz: ${hh}:${mm}. Sucursales abiertas ahora: ${open.length ? open.join(", ") : "ninguna"}.`;
  }

  async function ask() {
    const res = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ messages: history.slice(-16), context: context() }),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    if (!data.reply) throw new Error("empty");
    return data.reply;
  }

  async function send(text) {
    text = text.trim();
    if (!text || busy) return;
    busy = true;
    history.push({ role: "user", content: text });
    bubble("user", text);
    renderQuick();
    typing(true);
    let reply;
    try { reply = await ask(); } catch { reply = fallback(text); }
    typing(false);
    history.push({ role: "assistant", content: reply });
    save();
    const { clean, actions } = parseActions(reply);
    bubble("bot", clean, actions);
    busy = false;
  }

  /* ---------- Offline FAQ fallback ---------- */
  function fallback(q) {
    const t = q.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
    const has = (...w) => w.some((x) => t.includes(x));
    if (has("hora", "abren", "abierto", "cierran", "horario"))
      return `Abrimos **todos los días de 6 pm a 11 pm** en todas las sucursales, y **BM Equipetrol tiene horario continuo de 11 am a 11 pm**. ${BM.BRANCHES.some((b) => BM.isOpen(b)) ? "¡Ahora mismo estamos abiertos! 🔥" : ""} [[BRANCHES]]`;
    if (has("donde", "ubica", "direcc", "sucursal", "local", "cerca"))
      return "Tenemos 4 sucursales en Santa Cruz: **BM Equipetrol**, **BM Beni** (Km 8,5 carretera al Norte, entrada a Las Praderas), **BM Radial 19** y **BM La Chonta**. [[BRANCHES]]";
    if (has("delivery", "envio", "domicilio", "pedidos", "pedir", "llevar", "pick"))
      return "Tenemos dine in, delivery y pick up en todas las sucursales. Podés pedir por WhatsApp al 776-16377 o por apps de delivery (ojo: las promos no aplican en PedidosYa). [[WHATSAPP]]";
    if (has("big bag", "bolsa", "compartir", "combo", "promo", "deal"))
      return "La **Big Bag** es nuestro nuevo lanzamiento del Good Deal Department: tres de nuestras clásicas en una sola bolsa. Para compartir o probarlas todas sin tener que elegir 🍔🍔🍔 [[WHATSAPP]]";
    if (has("melosa", "jalap", "picante"))
      return "La **Melosa** lleva mozzarella, mermelada de tocino y mayo japonesa, y la podés pedir con o sin jalapeños 🌶️ [[ORDER:melosa]]";
    if (has("tbmc", "club", "merch", "matchers"))
      return "Para entrar a **The Burger Matchers Club**: hacé un video comiendo tu burger favorita de BM, subilo a TikTok o Instagram etiquetándonos y esperá a ser seleccionado. Los miembros prueban primero las burgers nuevas y reciben merch 🦺 [[CLUB]]";
    if (has("precio", "cuesta", "cuanto", "vale"))
      return "Los precios pueden variar por sucursal y promo, así que te los confirma el equipo al toque por WhatsApp. [[WHATSAPP]] [[MENU]]";
    if (has("recomend", "suger", "mejor", "favorit", "rica", "antoj", "pido", "primera"))
      return "Si es tu primera vez, andá por la **Salty Pie**: nuestra best seller, la que llevamos al Burger Show de Montevideo. Si querés algo nuevo, probá la **Melosa** 🔥 [[ORDER:saltypie]] [[ORDER:melosa]]";
    if (has("champi", "hongo", "champin"))
      return "**La Champi** es la favorita de muchos 💘 [[ORDER:champi]]";
    if (has("vegan", "vegetar", "gluten", "celiac", "alerg"))
      return "Para consultas de alergias u opciones especiales lo mejor es que te responda el equipo directamente, así te dan info exacta. [[WHATSAPP]]";
    if (has("hola", "buenas", "buen dia", "buenos"))
      return "¡Hola! 👋 ¿Buscás una recomendación, horarios o la sucursal más cerca?";
    if (has("gracias")) return "¡A vos! Te esperamos 🍔";
    return "Buena pregunta. Para eso lo mejor es que te responda alguien del equipo por WhatsApp al 776-16377. ¿Te muestro el menú mientras? [[WHATSAPP]] [[MENU]]";
  }

  /* ---------- Open / close ---------- */
  let lastFocus;
  function openChat() {
    lastFocus = document.activeElement;
    chat.classList.add("open"); chat.setAttribute("aria-hidden", "false"); fab.classList.add("hide");
    if (!log.childElementCount) {
      bubble("bot", GREETING);
      history.forEach((m) => { const { clean, actions } = parseActions(m.content); bubble(m.role === "user" ? "user" : "bot", clean, m.role === "user" ? [] : actions); });
      renderQuick();
    }
    setTimeout(() => input.focus(), 250);
  }
  function closeChat() { chat.classList.remove("open"); chat.setAttribute("aria-hidden", "true"); fab.classList.remove("hide"); lastFocus?.focus?.(); }
  document.addEventListener("click", (e) => {
    if (e.target.closest("[data-open-chat]")) openChat();
    if (e.target.closest("[data-close-chat]")) closeChat();
  });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && chat.classList.contains("open")) closeChat(); });
  form.addEventListener("submit", (e) => { e.preventDefault(); const v = input.value; input.value = ""; send(v); });
})();
