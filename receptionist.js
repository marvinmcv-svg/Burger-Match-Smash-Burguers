/* Mati — AI receptionist for Burger Match Cookies.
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

  const GREETING = "¡Hola! Soy Mati 🍪, el asistente de Burger Match. Te ayudo a elegir tu cookie, armar una Match Box, ver horarios o hacer tu pedido. ¿Qué se te antoja hoy?";
  const QUICK = ["¿Qué me recomendás?", "Horarios y ubicación", "¿Hacen delivery?", "Armar una caja para regalo", "¿Tienen sin gluten?"];

  let history = load();
  let busy = false;

  function load() { try { return JSON.parse(sessionStorage.getItem("bm-chat")) || []; } catch { return []; } }
  function save() { try { sessionStorage.setItem("bm-chat", JSON.stringify(history.slice(-20))); } catch { /* ignore */ } }

  const esc = (s) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  /* Action tags the model may emit: [[ADD:id:qty]]  [[CART]]  [[WHATSAPP]]  [[BOX]] */
  function parseActions(text) {
    const actions = [];
    const clean = text.replace(/\[\[(ADD|CART|WHATSAPP|BOX)(?::([a-z0-9-]+))?(?::(\d+))?\]\]/gi, (_, type, id, qty) => {
      actions.push({ type: type.toUpperCase(), id, qty: Math.min(Number(qty) || 1, 24) });
      return "";
    }).replace(/[ \t]+\n/g, "\n").trim();
    return { clean, actions };
  }

  function bubble(role, text, actions = []) {
    const el = document.createElement("div");
    el.className = `msg ${role}`;
    el.innerHTML = esc(text).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>");
    const btns = actions.map((a) => {
      if (a.type === "ADD") {
        const p = BM.byId(a.id);
        return p ? `<button type="button" data-act="add" data-id="${p.id}" data-qty="${a.qty}">+ ${a.qty > 1 ? a.qty + "× " : ""}${esc(p.name)} · Bs. ${p.price * a.qty}</button>` : "";
      }
      if (a.type === "CART") return `<button type="button" data-act="cart">Ver mi pedido</button>`;
      if (a.type === "BOX") return `<a href="#box" data-act="box">Armar Match Box</a>`;
      if (a.type === "WHATSAPP") return `<a href="https://wa.me/${BM.WHATSAPP}" target="_blank" rel="noopener">WhatsApp</a>`;
      return "";
    }).join("");
    if (btns) el.insertAdjacentHTML("beforeend", `<div class="msg-actions">${btns}</div>`);
    log.appendChild(el);
    log.scrollTop = log.scrollHeight;
  }

  log.addEventListener("click", (e) => {
    const b = e.target.closest("[data-act]");
    if (!b) return;
    if (b.dataset.act === "add") {
      BM.addToCart(b.dataset.id, Number(b.dataset.qty));
      b.textContent = "✓ Agregado"; b.disabled = true;
    } else if (b.dataset.act === "cart") { closeChat(); BM.openCart(); }
    else if (b.dataset.act === "box") { closeChat(); }
  });

  function typing(on) {
    let t = log.querySelector(".typing");
    if (on && !t) { t = document.createElement("div"); t.className = "msg bot typing"; t.innerHTML = "<i></i><i></i><i></i>"; log.appendChild(t); log.scrollTop = log.scrollHeight; }
    if (!on && t) t.remove();
  }

  function renderQuick() {
    quick.innerHTML = history.length > 2 ? "" : QUICK.map((q) => `<button type="button">${q}</button>`).join("");
  }
  quick.addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) send(b.textContent); });

  function cartContext() {
    return `Carrito actual del cliente: ${BM.cartCount()} ítems, total Bs. ${BM.cartTotal()}.`;
  }

  async function ask() {
    const res = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ messages: history.slice(-16), context: cartContext() }),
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

  /* ---------- Offline FAQ fallback (keeps working with no API key) ---------- */
  function fallback(q) {
    const t = q.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
    const has = (...w) => w.some((x) => t.includes(x));
    if (has("hora", "abren", "abierto", "cierran", "ubica", "donde", "direcc", "local", "sucursal"))
      return "Abrimos de **lunes a domingo de 18:00 a 23:00**, y sábados y domingos también al mediodía de **11:00 a 15:00**. 📍 Sucursal Norte: Km 8,5 carretera al Norte, entrada a Las Praderas, puesto Nº 5, Santa Cruz. [[WHATSAPP]]";
    if (has("delivery", "envio", "domicilio", "llevan", "mandan"))
      return "¡Sí! Hacemos delivery en Santa Cruz. Armá tu pedido acá en la web y confirmalo por WhatsApp; te pasamos el costo de envío según tu zona. 🛵 [[CART]]";
    if (has("gluten", "celiac", "vegan", "alerg", "nuez", "frutos secos", "lactosa"))
      return "Por ahora todas nuestras cookies llevan harina de trigo, manteca, leche y huevo, y se hornean en una cocina donde también usamos maní y pistacho. No podemos garantizar opciones sin gluten ni libres de alérgenos. Si tenés una alergia, escribinos y te asesoramos. [[WHATSAPP]]";
    if (has("caja", "box", "regalo", "cumple", "oficina", "evento"))
      return "¡Las Match Box son ideales para regalo! 📦 Caja de 4 a Bs. 64, de 6 a Bs. 90 y de 12 a Bs. 168 (la de 12 viene con tarjeta escrita a mano y moño). Para pedidos grandes o eventos escribinos por WhatsApp. [[BOX]] [[WHATSAPP]]";
    if (has("pag", "qr", "tarjeta", "efectivo"))
      return "Aceptamos QR, efectivo y tarjeta. Al confirmar tu pedido por WhatsApp coordinamos el pago. 💳";
    if (has("precio", "cuesta", "cuanto", "vale", "menu", "sabores"))
      return "Las clásicas van de Bs. 18 a 20, las rellenas de Bs. 24 a 26 y las especiales de Bs. 22 a 24. Bebidas desde Bs. 8. ¿Querés que te recomiende una? [[ADD:clasica:1]]";
    if (has("chocolate", "choco"))
      return "Si sos de chocolate, andá por la **Doble Chocolate** (Bs. 20) o la **Nutella Bomb** rellena (Bs. 24). 🤤 [[ADD:doble-choco:1]] [[ADD:nutella-bomb:1]]";
    if (has("recomend", "suger", "mejor", "favorit", "rica", "antoj"))
      return "La que nunca falla es la **Clásica Chocolate Chunk** (Bs. 18). Si querés algo diferente, probá la nueva **Smoke Match S'mores** con marshmallow tostado (Bs. 22). ¡Y sumale una leche fría! 🥛 [[ADD:clasica:1]] [[ADD:smoke-smores:1]] [[ADD:leche-fria:1]]";
    if (has("burger", "hamburg", "combo"))
      return "¡Nuestras smash burgers siguen siendo la estrella! Con el Combo Match agregás una cookie clásica a cualquier burger por solo Bs. 12 extra (en local). 🍔🍪";
    if (has("hola", "buenas", "buen dia", "buenos"))
      return "¡Hola! 👋 ¿Buscás una cookie para vos, una caja para regalar o info de horarios y delivery?";
    if (has("gracias"))
      return "¡A vos! Cualquier cosa acá estoy. 🍪";
    return "Buena pregunta. Para eso lo mejor es que te responda alguien del equipo por WhatsApp al 776-16377. Mientras tanto, ¿te muestro el menú o te ayudo a armar una caja? [[WHATSAPP]] [[BOX]]";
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
  function closeChat() {
    chat.classList.remove("open"); chat.setAttribute("aria-hidden", "true"); fab.classList.remove("hide");
    lastFocus?.focus?.();
  }
  document.addEventListener("click", (e) => {
    if (e.target.closest("[data-open-chat]")) openChat();
    if (e.target.closest("[data-close-chat]")) closeChat();
  });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && chat.classList.contains("open")) closeChat(); });
  form.addEventListener("submit", (e) => { e.preventDefault(); const v = input.value; input.value = ""; send(v); });
})();
