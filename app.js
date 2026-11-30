/* Burger Match Cookies — storefront logic (no framework, no build step) */
(() => {
  "use strict";

  const WHATSAPP = "59177616377";
  const fmt = (n) => `Bs. ${n}`;

  /* ---------------- Catalog ---------------- */
  // Prices are in bolivianos (Bs.). Edit here to update the whole site + the receptionist.
  const PRODUCTS = [
    { id: "clasica", name: "Clásica Chocolate Chunk", cat: "clasicas", price: 18, desc: "Manteca tostada, azúcar morena y trozos de chocolate semi-amargo. La que empezó todo.", badge: "Más pedida", look: { base: "#D9A15A", edge: "#B97A37", chunks: ["#3B2314", "#4E2E1A"] } },
    { id: "doble-choco", name: "Doble Chocolate", cat: "clasicas", price: 20, desc: "Masa de cacao intenso con chocolate blanco y negro. Para los chocolateros sin remedio.", look: { base: "#5A3320", edge: "#3E2214", chunks: ["#F4E7D3", "#2A160B"] } },
    { id: "red-velvet", name: "Red Velvet", cat: "clasicas", price: 20, desc: "Red velvet suave con chips de chocolate blanco y un toque de queso crema.", look: { base: "#B3262A", edge: "#8C1B1F", chunks: ["#FFF4E2", "#F7EBD8"] } },
    { id: "mani", name: "Maní & Chocolate", cat: "clasicas", price: 20, desc: "Mantequilla de maní, maní tostado y chocolate de leche. Salado-dulce perfecto.", look: { base: "#C98D4E", edge: "#A56E35", chunks: ["#3B2314", "#E8C48C"] } },
    { id: "nutella-bomb", name: "Nutella Bomb", cat: "rellenas", price: 24, desc: "Rellena con un corazón de Nutella que se derrite. Calentala 10 segundos. De nada.", badge: "Rellena", look: { base: "#7A4A2A", edge: "#5B341C", chunks: ["#2A160B", "#C9A77D"], drizzle: "#3B2314" } },
    { id: "dulce-de-leche", name: "Dulce de Leche", cat: "rellenas", price: 24, desc: "Masa de vainilla rellena de dulce de leche y una pizca de sal marina encima.", look: { base: "#E2B270", edge: "#C38D47", chunks: ["#B06A28", "#FFF4E2"], drizzle: "#B9732E" } },
    { id: "pistacho", name: "Pistacho Real", cat: "rellenas", price: 26, desc: "Crema de pistacho por dentro, chocolate blanco y pistachos picados por fuera.", badge: "Premium", look: { base: "#D7B979", edge: "#B89A5C", chunks: ["#7FA14A", "#F6EEDC"], drizzle: "#8DB255" } },
    { id: "smoke-smores", name: "Smoke Match S'mores", cat: "especiales", price: 22, desc: "Marshmallow tostado al soplete, galleta graham y chocolate. Inspirada en nuestra Smoke Match.", badge: "Nueva", look: { base: "#C58C52", edge: "#9F6A36", chunks: ["#3B2314", "#3B2314"], mallow: true } },
    { id: "biscoff", name: "Lotus Biscoff", cat: "especiales", price: 24, desc: "Galleta Lotus triturada en la masa y crema Biscoff encima. Caramelo especiado.", look: { base: "#C9884A", edge: "#A66A30", chunks: ["#8A5524", "#E7B77A"], drizzle: "#A0622A" } },
    { id: "cookies-cream", name: "Cookies & Cream", cat: "especiales", price: 22, desc: "Masa blanca con trozos de galleta de chocolate y chocolate blanco.", look: { base: "#EFE2CB", edge: "#D6C3A3", chunks: ["#1F1A17", "#2C2520"] } },
    { id: "copoazu", name: "Copoazú & Chocolate Blanco", cat: "especiales", price: 24, desc: "Sabor del oriente boliviano: copoazú, chocolate blanco y ralladura de limón.", badge: "Hecho en Bolivia", look: { base: "#E7C27E", edge: "#C9A15A", chunks: ["#FFF6E6", "#F2D27A"], sprinkles: ["#F2C230", "#FFF4E2"] } },
    { id: "leche-fria", name: "Leche fría", cat: "bebidas", price: 8, desc: "El match obligatorio de cualquier cookie. 300 ml bien helada.", emoji: "🥛" },
    { id: "chocolatada", name: "Leche chocolatada", cat: "bebidas", price: 12, desc: "Leche con cacao boliviano, fría o caliente.", emoji: "🍫" },
    { id: "cafe", name: "Café americano", cat: "bebidas", price: 10, desc: "Café de los Yungas, tostado medio. Ideal con la Doble Chocolate.", emoji: "☕" },
  ];
  const BOX_SIZES = { 4: 64, 6: 90, 12: 168 };
  const BOX_FLAVORS = PRODUCTS.filter((p) => p.cat === "clasicas" || p.cat === "especiales");
  const byId = (id) => PRODUCTS.find((p) => p.id === id);

  /* ---------------- Cookie illustration (SVG) ---------------- */
  function rng(seed) {
    let h = 2166136261;
    for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
    return () => { h ^= h << 13; h ^= h >>> 17; h ^= h << 5; return ((h >>> 0) % 10000) / 10000; };
  }
  const svgCache = new Map();
  function cookieSVG(id) {
    if (svgCache.has(id)) return svgCache.get(id);
    const p = byId(id);
    if (!p || !p.look) return "";
    const L = p.look, r = rng(id);
    // wobbly outline
    const pts = [];
    for (let i = 0; i < 28; i++) {
      const a = (i / 28) * Math.PI * 2, rad = 88 + r() * 7;
      pts.push(`${(100 + Math.cos(a) * rad).toFixed(1)},${(100 + Math.sin(a) * rad).toFixed(1)}`);
    }
    let s = `<svg viewBox="0 0 200 200" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${p.name}">`;
    s += `<defs><radialGradient id="g-${id}" cx="40%" cy="35%" r="70%"><stop offset="0" stop-color="${L.base}"/><stop offset="1" stop-color="${L.edge}"/></radialGradient></defs>`;
    s += `<polygon points="${pts.join(" ")}" fill="url(#g-${id})" stroke="${L.edge}" stroke-width="3" stroke-linejoin="round"/>`;
    // cracks
    for (let i = 0; i < 5; i++) {
      const x = 50 + r() * 100, y = 50 + r() * 100;
      s += `<path d="M${x} ${y} q ${8 - r() * 16} ${6 - r() * 12} ${14 - r() * 28} ${4 - r() * 8}" stroke="${L.edge}" stroke-width="2.4" fill="none" stroke-linecap="round" opacity=".55"/>`;
    }
    if (L.drizzle) {
      let d = "M38 70";
      for (let i = 0; i < 6; i++) d += ` q ${12 + r() * 10} ${-18 + r() * 8} ${24} ${18 + r() * 14}`;
      s += `<path d="${d}" stroke="${L.drizzle}" stroke-width="6" fill="none" stroke-linecap="round" opacity=".9" transform="rotate(${-20 + r() * 40} 100 100)"/>`;
    }
    // chunks
    const n = 11;
    for (let i = 0; i < n; i++) {
      const a = r() * Math.PI * 2, d = Math.sqrt(r()) * 66;
      const x = 100 + Math.cos(a) * d, y = 100 + Math.sin(a) * d, w = 9 + r() * 11, h = 7 + r() * 9;
      const c = L.chunks[i % L.chunks.length];
      s += `<rect x="${(x - w / 2).toFixed(1)}" y="${(y - h / 2).toFixed(1)}" width="${w.toFixed(1)}" height="${h.toFixed(1)}" rx="3" fill="${c}" transform="rotate(${(r() * 90).toFixed(0)} ${x.toFixed(1)} ${y.toFixed(1)})"/>`;
    }
    if (L.mallow) {
      for (let i = 0; i < 4; i++) {
        const x = 60 + r() * 80, y = 60 + r() * 80;
        s += `<ellipse cx="${x}" cy="${y}" rx="15" ry="11" fill="#FFF8EE"/><ellipse cx="${x + 3}" cy="${y + 3}" rx="10" ry="6" fill="#D9A15A" opacity=".75"/>`;
      }
    }
    if (L.sprinkles) {
      for (let i = 0; i < 18; i++) {
        const x = 35 + r() * 130, y = 35 + r() * 130;
        if ((x - 100) ** 2 + (y - 100) ** 2 > 78 ** 2) continue;
        s += `<rect x="${x}" y="${y}" width="9" height="3" rx="1.5" fill="${L.sprinkles[i % 2]}" transform="rotate(${r() * 180} ${x} ${y})"/>`;
      }
    }
    s += `<ellipse cx="72" cy="62" rx="26" ry="12" fill="#fff" opacity=".12" transform="rotate(-30 72 62)"/></svg>`;
    svgCache.set(id, s);
    return s;
  }
  function paintCookies(root = document) {
    root.querySelectorAll("[data-cookie]").forEach((el) => {
      if (!el.dataset.painted) { el.innerHTML = cookieSVG(el.dataset.cookie); el.dataset.painted = "1"; }
    });
  }

  /* ---------------- Toast ---------------- */
  const toastEl = document.querySelector("[data-toast]");
  let toastT;
  function toast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add("show");
    clearTimeout(toastT);
    toastT = setTimeout(() => toastEl.classList.remove("show"), 2400);
  }

  /* ---------------- Storage helpers ---------------- */
  const store = {
    get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode */ } },
  };

  /* ---------------- Cart ---------------- */
  // line: { key, id, qty } for products; { key, box: {size, items:[ids]}, qty } for boxes
  let cart = store.get("bm-cart", []);
  let mode = "delivery";
  const lineInfo = (l) => {
    if (l.box) {
      const counts = {};
      l.box.items.forEach((id) => (counts[id] = (counts[id] || 0) + 1));
      const detail = Object.entries(counts).map(([id, c]) => `${c}× ${byId(id)?.name ?? id}`).join(", ");
      return { name: `Match Box de ${l.box.size}`, price: BOX_SIZES[l.box.size], detail, art: "📦" };
    }
    const p = byId(l.id);
    return p ? { name: p.name, price: p.price, detail: "", art: p.look ? cookieSVG(p.id) : p.emoji } : null;
  };
  const cartCount = () => cart.reduce((n, l) => n + l.qty, 0);
  const cartTotal = () => cart.reduce((n, l) => n + (lineInfo(l)?.price ?? 0) * l.qty, 0);

  function saveCart() { store.set("bm-cart", cart); renderCart(); }
  function bump() {
    const b = document.querySelector(".cart-btn");
    b.classList.remove("bump"); void b.offsetWidth; b.classList.add("bump");
  }
  function addToCart(id, qty = 1, { silent = false } = {}) {
    const p = byId(id);
    if (!p) return false;
    const line = cart.find((l) => l.id === id);
    if (line) line.qty += qty; else cart.push({ key: id, id, qty });
    saveCart(); bump();
    if (!silent) toast(`${p.name} agregada 🍪`);
    return true;
  }
  function addBox(size, items) {
    cart.push({ key: `box-${Date.now()}`, box: { size, items: [...items] }, qty: 1 });
    saveCart(); bump(); toast(`Match Box de ${size} agregada 📦`);
  }

  const cartEl = document.querySelector("[data-cart]");
  const scrim = document.querySelector("[data-scrim]");
  const itemsEl = document.querySelector("[data-cart-items]");
  let lastFocus;
  function renderCart() {
    document.querySelectorAll("[data-cart-count]").forEach((e) => (e.textContent = cartCount()));
    document.querySelector("[data-cart-total]").textContent = fmt(cartTotal());
    document.querySelector("[data-checkout]").disabled = cart.length === 0;
    if (!cart.length) {
      itemsEl.innerHTML = `<div class="empty"><div class="big">🍪</div><p><b>Tu caja está vacía.</b><br/>Las cookies no se comen solas.</p><a class="btn btn-red btn-sm" href="#menu" data-close-cart>Ver el menú</a></div>`;
      return;
    }
    itemsEl.innerHTML = cart.map((l) => {
      const i = lineInfo(l);
      if (!i) return "";
      return `<div class="line" data-key="${l.key}">
        <div class="line-art">${i.art}</div>
        <div><h4>${i.name}</h4>${i.detail ? `<small>${i.detail}</small>` : `<small>${fmt(i.price)} c/u</small>`}
          <div class="stepper"><button type="button" data-step="-1" aria-label="Quitar uno">−</button><span>${l.qty}</span><button type="button" data-step="1" aria-label="Agregar uno">+</button></div>
        </div>
        <div class="line-price">${fmt(i.price * l.qty)}</div>
      </div>`;
    }).join("");
  }
  itemsEl.addEventListener("click", (e) => {
    const b = e.target.closest("[data-step]");
    if (!b) return;
    const key = b.closest(".line").dataset.key;
    const l = cart.find((x) => x.key === key);
    l.qty += Number(b.dataset.step);
    if (l.qty <= 0) cart = cart.filter((x) => x !== l);
    saveCart();
  });
  function openCart() {
    lastFocus = document.activeElement;
    scrim.hidden = false; requestAnimationFrame(() => scrim.classList.add("show"));
    cartEl.classList.add("open"); cartEl.setAttribute("aria-hidden", "false"); cartEl.focus();
  }
  function closeCart() {
    scrim.classList.remove("show"); cartEl.classList.remove("open"); cartEl.setAttribute("aria-hidden", "true");
    setTimeout(() => (scrim.hidden = true), 300);
    lastFocus?.focus?.();
  }
  document.addEventListener("click", (e) => {
    if (e.target.closest("[data-open-cart]")) openCart();
    if (e.target.closest("[data-close-cart]") || e.target === scrim) closeCart();
    const add = e.target.closest("[data-add]");
    if (add) {
      addToCart(add.dataset.add);
      if (add.classList.contains("add-btn")) {
        add.classList.add("added"); add.innerHTML = "✓ Listo";
        setTimeout(() => { add.classList.remove("added"); add.innerHTML = "+ Agregar"; }, 1300);
      }
    }
  });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && cartEl.classList.contains("open")) closeCart(); });
  document.querySelectorAll("[data-mode]").forEach((b) => b.addEventListener("click", () => {
    mode = b.dataset.mode;
    document.querySelectorAll("[data-mode]").forEach((x) => x.setAttribute("aria-checked", String(x === b)));
  }));
  function orderText() {
    const lines = cart.map((l) => {
      const i = lineInfo(l);
      return `• ${l.qty}× ${i.name}${i.detail ? ` (${i.detail})` : ""} — ${fmt(i.price * l.qty)}`;
    });
    return `¡Hola Burger Match! 🍪 Quiero hacer este pedido de cookies:\n\n${lines.join("\n")}\n\nTotal: ${fmt(cartTotal())}\nEntrega: ${mode === "delivery" ? "Delivery (te paso mi ubicación)" : "Retiro en local"}\n\nPedido hecho desde la web.`;
  }
  document.querySelector("[data-checkout]").addEventListener("click", () => {
    window.open(`https://wa.me/${WHATSAPP}?text=${encodeURIComponent(orderText())}`, "_blank", "noopener");
  });

  /* ---------------- Product grid ---------------- */
  const grid = document.querySelector("[data-products]");
  let filter = "todas";
  function renderProducts() {
    const list = PRODUCTS.filter((p) => filter === "todas" || p.cat === filter);
    grid.innerHTML = list.map((p, i) => `
      <article class="card" style="animation-delay:${i * 40}ms">
        <div class="card-art">
          ${p.badge ? `<span class="badge ${p.cat === "rellenas" ? "mustard" : ""}">${p.badge}</span>` : ""}
          ${p.look ? `<div class="cookie-wrap">${cookieSVG(p.id)}</div>` : `<div class="drink" aria-hidden="true">${p.emoji}</div>`}
        </div>
        <div class="card-body">
          <h3>${p.name}</h3>
          <p>${p.desc}</p>
          <div class="card-meta"><span class="price">${fmt(p.price)}</span>
            <button class="add-btn" type="button" data-add="${p.id}" aria-label="Agregar ${p.name}">+ Agregar</button></div>
        </div>
      </article>`).join("");
  }
  function setFilter(f) {
    filter = f;
    document.querySelectorAll("[data-filter]").forEach((c) => c.classList.toggle("is-on", c.dataset.filter === f));
    renderProducts();
  }
  document.querySelectorAll("[data-filter]").forEach((c) => c.addEventListener("click", () => setFilter(c.dataset.filter)));
  document.querySelectorAll("[data-filter-link]").forEach((a) => a.addEventListener("click", () => setFilter(a.dataset.filterLink)));

  /* ---------------- Box builder ---------------- */
  let boxSize = 6, boxItems = [];
  const tray = document.querySelector("[data-tray]");
  const flavorsEl = document.querySelector("[data-flavors]");
  const boxStatus = document.querySelector("[data-box-status]");
  const boxAdd = document.querySelector("[data-box-add]");
  flavorsEl.innerHTML = BOX_FLAVORS.map((p) => `<button type="button" class="flavor" data-flavor="${p.id}"><span class="mini">${cookieSVG(p.id)}</span>${p.name.replace(" Chocolate Chunk", "")}<span class="qty"></span></button>`).join("");
  function renderBox() {
    tray.dataset.size = boxSize;
    tray.innerHTML = Array.from({ length: boxSize }, (_, i) => {
      const id = boxItems[i];
      return id ? `<div class="slot filled"><div>${cookieSVG(id)}</div><button type="button" data-remove="${i}" aria-label="Quitar ${byId(id).name}">✕</button></div>` : `<div class="slot" aria-hidden="true"></div>`;
    }).join("");
    flavorsEl.querySelectorAll("[data-flavor]").forEach((b) => {
      const c = boxItems.filter((x) => x === b.dataset.flavor).length;
      b.querySelector(".qty").textContent = c || "";
    });
    const left = boxSize - boxItems.length;
    boxStatus.textContent = left ? `Faltan ${left} de ${boxSize} · ${fmt(BOX_SIZES[boxSize])}` : `¡Caja lista! · ${fmt(BOX_SIZES[boxSize])}`;
    boxAdd.disabled = left !== 0;
  }
  flavorsEl.addEventListener("click", (e) => {
    const b = e.target.closest("[data-flavor]");
    if (!b) return;
    if (boxItems.length >= boxSize) return toast("¡Caja llena! Quitá una o agregala al carrito.");
    boxItems.push(b.dataset.flavor); renderBox();
  });
  tray.addEventListener("click", (e) => {
    const b = e.target.closest("[data-remove]");
    if (b) { boxItems.splice(Number(b.dataset.remove), 1); renderBox(); }
  });
  document.querySelectorAll("[data-size]").forEach((b) => b.addEventListener("click", () => {
    boxSize = Number(b.dataset.size); boxItems = boxItems.slice(0, boxSize);
    document.querySelectorAll("[data-size]").forEach((x) => x.setAttribute("aria-checked", String(x === b)));
    renderBox();
  }));
  document.querySelector("[data-box-random]").addEventListener("click", () => {
    while (boxItems.length < boxSize) boxItems.push(BOX_FLAVORS[Math.floor(Math.random() * BOX_FLAVORS.length)].id);
    renderBox();
  });
  boxAdd.addEventListener("click", () => { addBox(boxSize, boxItems); boxItems = []; renderBox(); openCart(); });

  /* ---------------- Hero carousel ---------------- */
  const hero = document.querySelector(".hero");
  const slides = [...hero.querySelectorAll(".slide")];
  const dots = [...hero.querySelectorAll(".dots button")];
  const pauseBtn = hero.querySelector("[data-hero-pause]");
  let cur = 0, timer, paused = matchMedia("(prefers-reduced-motion: reduce)").matches;
  function go(i) {
    cur = (i + slides.length) % slides.length;
    slides.forEach((s, k) => { s.classList.toggle("is-active", k === cur); s.setAttribute("aria-hidden", String(k !== cur)); s.inert = k !== cur; });
    dots.forEach((d, k) => d.setAttribute("aria-selected", String(k === cur)));
    hero.dataset.current = cur;
  }
  function play() { clearInterval(timer); if (!paused) timer = setInterval(() => go(cur + 1), 6500); }
  dots.forEach((d, k) => d.addEventListener("click", () => { go(k); play(); }));
  pauseBtn.addEventListener("click", () => {
    paused = !paused; pauseBtn.textContent = paused ? "▶" : "❚❚";
    pauseBtn.setAttribute("aria-label", paused ? "Reanudar carrusel" : "Pausar carrusel"); play();
  });
  hero.addEventListener("pointerenter", () => clearInterval(timer));
  hero.addEventListener("pointerleave", play);
  let x0 = null;
  hero.addEventListener("touchstart", (e) => (x0 = e.touches[0].clientX), { passive: true });
  hero.addEventListener("touchend", (e) => {
    if (x0 === null) return;
    const dx = e.changedTouches[0].clientX - x0;
    if (Math.abs(dx) > 50) { go(cur + (dx < 0 ? 1 : -1)); play(); }
    x0 = null;
  });

  /* ---------------- Mobile nav ---------------- */
  const toggle = document.querySelector(".menu-toggle");
  const mnav = document.getElementById("mobile-nav");
  toggle.addEventListener("click", () => {
    const open = toggle.getAttribute("aria-expanded") !== "true";
    toggle.setAttribute("aria-expanded", String(open)); mnav.hidden = !open;
  });
  mnav.addEventListener("click", (e) => { if (e.target.closest("a,button")) { toggle.setAttribute("aria-expanded", "false"); mnav.hidden = true; } });

  /* ---------------- Club form ---------------- */
  document.querySelector("[data-club-form]").addEventListener("submit", (e) => {
    e.preventDefault();
    const phone = e.target.phone.value.trim();
    const note = document.querySelector("[data-club-note]");
    note.textContent = "¡Listo! Te escribimos por WhatsApp para activar tu Match Club. 🎉";
    window.open(`https://wa.me/${WHATSAPP}?text=${encodeURIComponent(`¡Hola! Quiero unirme al Match Club 🍪 Mi número: +591 ${phone}`)}`, "_blank", "noopener");
    e.target.reset();
  });

  /* ---------------- Boot ---------------- */
  document.querySelector("[data-year]").textContent = new Date().getFullYear();
  paintCookies();
  renderProducts();
  renderBox();
  renderCart();
  go(0); play();

  // Public API for the AI receptionist
  window.BM = { PRODUCTS, BOX_SIZES, WHATSAPP, byId, addToCart, openCart, closeCart, cartCount, cartTotal, cookieSVG, toast, setFilter };
})();
