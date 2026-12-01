/* Burger Match · site logic. Vanilla, no build step. Content comes from js/data.js (window.BM). */
(function () {
  "use strict";
  const BM = window.BM, CFG = window.BM_CONFIG || {};
  const C = BM.catalog();
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const money = (n) => `${BM.config.currency} ${Number(n).toLocaleString("es-BO")}`;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const ls = { get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} } };
  const ss = { get(k, d) { try { return JSON.parse(sessionStorage.getItem(k)) ?? d; } catch { return d; } }, set(k, v) { try { sessionStorage.setItem(k, JSON.stringify(v)); } catch {} } };
  const icon = (id) => `<svg aria-hidden="true"><use href="#i-${id}"/></svg>`;
  const plusBtn = (id, name, cls = "") => `<button class="plus ${cls}" type="button" data-add="${esc(id)}" aria-label="Agregar ${esc(name)}">${icon("plus")}</button>`;
  const wa = (num, text) => `https://wa.me/${num}?text=${encodeURIComponent(text)}`;

  /* ---------------- time & branches (America/La_Paz) ---------------- */
  function localNow() {
    const p = Object.fromEntries(new Intl.DateTimeFormat("en-GB", { timeZone: BM.config.timezone, hour12: false, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", weekday: "short" }).formatToParts(new Date()).map((x) => [x.type, x.value]));
    const h = +p.hour % 24;
    return { mins: h * 60 + +p.minute, hhmm: `${String(h).padStart(2, "0")}:${p.minute}` };
  }
  const toMin = (s) => { const [h, m] = s.split(":").map(Number); return h * 60 + m; };
  function bstatus(b, mins = localNow().mins) {
    const o = toMin(b.open), c = toMin(b.close);
    if (mins >= o && mins < c) return c - mins <= 30 ? { s: "soon", label: `Cierra a las ${b.close}` } : { s: "open", label: "Abierto" };
    if (mins < o) return { s: "opens", label: `Abre a las ${b.open}` };
    return { s: "closed", label: `Cerrado · mañana ${b.open}` };
  }
  const isOpen = (b) => ["open", "soon"].includes(bstatus(b).s);
  const branchById = (id) => BM.branches.find((b) => b.id === id);
  const mapsUrl = (b) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent((b.address ? b.address + ", " : "") + "Burger Match " + b.name.replace("BM ", "") + ", Santa Cruz de la Sierra")}`;
  const middayOn = () => { const m = localNow().mins; return m >= toMin(BM.midday.from) && m < toMin(BM.midday.to); };

  /* ---------------- toast ---------------- */
  let toastT;
  function toast(msg) { const t = $("#toast"); t.textContent = msg; t.classList.add("on"); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove("on"), 2600); }

  /* ---------------- cart (shared with Mati) ---------------- */
  let cart = sanitizeCart(ls.get("bm_cart", {}));
  function sanitizeCart(c) { const out = {}; for (const [id, q] of Object.entries(c || {})) if (C[id]) out[id] = Math.max(1, Math.min(50, q | 0)); return out; }
  const cartLines = () => Object.entries(cart).map(([id, qty]) => ({ id, qty, item: C[id], total: C[id].price * qty }));
  const cartTotal = () => cartLines().reduce((s, l) => s + l.total, 0);
  const cartCount = () => cartLines().reduce((s, l) => s + l.qty, 0);
  function setCart(next, { silent } = {}) { cart = sanitizeCart(next); ls.set("bm_cart", cart); renderCart(); if (!silent) bumpCount(); }
  function addToCart(id, qty = 1) {
    if (!C[id]) return;
    setCart({ ...cart, [id]: (cart[id] || 0) + qty });
    toast(`✓ ${C[id].name} al pedido`);
  }
  function bumpCount() { $$("[data-count]").forEach((el) => { el.classList.remove("bump"); void el.offsetWidth; el.classList.add("bump"); }); }
  function renderCart() {
    const n = cartCount();
    $$("[data-count]").forEach((el) => { el.textContent = n; el.hidden = !n; });
    $("#mbarcart span").textContent = n ? `${n} · ${money(cartTotal())}` : "Pedido";
    const body = $("#cartbody");
    body.innerHTML = n ? cartLines().map((l) => `
      <div class="line">
        <span class="line__name">${esc(l.item.name)}</span><span class="line__price">${money(l.total)}</span>
        <span class="qty"><button type="button" data-qty="${l.id}" data-d="-1" aria-label="Quitar uno">−</button><span>${l.qty}</span><button type="button" data-qty="${l.id}" data-d="1" aria-label="Agregar uno">+</button></span>
      </div>`).join("") : `<div class="empty"><b>Tu pedido está vacío</b>Agregá una burger con el botón +, o pedile a Mati que lo arme por vos.</div>`;
    $("#carttotal").textContent = money(cartTotal());
    renderFunnelCart();
  }
  document.addEventListener("click", (e) => {
    const add = e.target.closest("[data-add]");
    if (add) { addToCart(add.dataset.add); return; }
    const q = e.target.closest("[data-qty]");
    if (q) { const id = q.dataset.qty, v = (cart[id] || 0) + +q.dataset.d; const next = { ...cart }; if (v <= 0) delete next[id]; else next[id] = v; setCart(next, { silent: true }); }
  });

  /* ---------------- overlays (drawer, menu, chat) ---------------- */
  let lastFocus = null;
  function openLayer(el, cls = "open") { lastFocus = document.activeElement; el.hidden = false; requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add(cls))); }
  function closeLayer(el, cls = "open") { el.classList.remove(cls); setTimeout(() => { if (!el.classList.contains(cls)) el.hidden = true; }, 450); if (lastFocus && lastFocus.focus) lastFocus.focus(); }
  const drawer = $("#drawer"), scrim = $("#scrim");
  function openCart() { openLayer(drawer); scrim.classList.add("on"); setTimeout(() => $(".xbtn", drawer).focus(), 60); updateMbar(); }
  function closeCart() { closeLayer(drawer); scrim.classList.remove("on"); updateMbar(); }
  $$("[data-open-cart]").forEach((b) => b.addEventListener("click", openCart));
  $("[data-close-cart]").addEventListener("click", closeCart);
  scrim.addEventListener("click", closeCart);
  $("[data-checkout]").addEventListener("click", () => { closeCart(); if (cartCount()) startFunnel("delivery"); });
  const mpanel = $("#mpanel");
  $("[data-open-menu]").addEventListener("click", (e) => { e.currentTarget.setAttribute("aria-expanded", "true"); openLayer(mpanel); setTimeout(() => $("[data-close-menu]").focus(), 60); });
  const closeMenu = () => { $("[data-open-menu]").setAttribute("aria-expanded", "false"); closeLayer(mpanel); };
  $("[data-close-menu]").addEventListener("click", closeMenu);
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape") return;
    if (drawer.classList.contains("open")) closeCart();
    else if (mpanel.classList.contains("open")) closeMenu();
    else if ($("#chat").classList.contains("open")) closeChat();
  });

  /* ---------------- nav + ticker ---------------- */
  const NAV = [["#promos", "Promos"], ["#combos", "Combos"], ["#menu", "Menú"], ["#pedir", "Pedir"], ["#sucursales", "Sucursales"], ["#historia", "Historia"]];
  $$("[data-nav]").forEach((ul) => { ul.innerHTML = NAV.map(([h, t]) => `<li><a href="${h}">${t}</a></li>`).join("") + `<li><button type="button" class="ai" data-open-chat>Mati ✨</button></li>`; });
  $("[data-mnav]").innerHTML = NAV.map(([h, t]) => `<a href="${h}">${t}</a>`).join("") + `<button type="button" data-open-chat style="color:var(--mustard)">Mati ✨</button>`;
  $("[data-mnav]").addEventListener("click", (e) => { if (e.target.closest("a,button")) closeMenu(); });

  (function ticker() {
    const cheapest = BM.combos.reduce((a, c) => (c.price < a.price ? c : a));
    const items = [
      middayOn() ? `<b>Menú MedioDía</b> hoy hasta las 17:00: combo simple <b>Bs ${BM.midday.simple}</b> en BM Equipetrol` : `<b>Menú MedioDía</b> todos los días de 11 a 17: combo desde <b>Bs ${BM.midday.simple}</b>`,
      `<b>Big Bag</b>: las 3 clásicas en una bolsa, <b>Bs ${BM.combos[0].price}</b>`,
      `Combos desde <b>Bs ${cheapest.price}</b> · <b>${esc(cheapest.name)}</b>`,
      `Pedí por <b>WhatsApp</b> en 4 pasos o con <b>Mati ✨</b>`,
    ];
    const one = items.map((t) => `<span class="ticker__item">${icon("burger")}<span>${t}</span></span>`).join("");
    $("#ticker").innerHTML = one + one.replace(/<span class="ticker__item">/g, '<span class="ticker__item" aria-hidden="true">');
  })();

  /* ---------------- header ---------------- */
  const hdr = $("#hdr");
  function onScroll() {
    const tick = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--tick")) || 48;
    hdr.classList.toggle("solid", scrollY > tick);
    updateMbar();
  }
  addEventListener("scroll", onScroll, { passive: true });

  /* ---------------- open/closed summary ---------------- */
  function renderOpen() {
    const open = BM.branches.filter(isOpen).length, N = BM.branches.length;
    const next = BM.branches.map((b) => b.open).sort()[0];
    const mins = localNow().mins;
    const txt = open ? `<b>${open} de ${N}</b> sucursales abiertas ahora` : mins < toMin(next) ? `Abrimos hoy a las ${next}` : `Volvemos mañana desde las ${next}`;
    $$("[data-open-dot]").forEach((d) => (d.className = `dot ${open ? "dot--open" : ""}`));
    $$("[data-open-text]").forEach((t) => (t.textContent = open ? `${open} de ${N} abiertas` : "Cerrado ahora"));
    const sl = $("[data-status-line]"); sl.querySelector(".dot").className = `dot ${open ? "dot--open" : ""}`; sl.lastElementChild.innerHTML = txt;
    const np = $("[data-nowpill]"); np.querySelector(".dot").className = `dot ${open ? "dot--open" : ""}`;
    np.lastElementChild.innerHTML = `${localNow().hhmm} en Santa Cruz · <b>${open} de ${N}</b> abiertas`;
    $$("[data-branch-select]").forEach((sel) => {
      const v = sel.value;
      sel.innerHTML = BM.branches.map((b) => `<option value="${b.id}">${esc(b.name)} · ${bstatus(b).label}</option>`).join("") + (sel.hasAttribute("data-with-callcenter") ? `<option value="callcenter">Central · consultas generales</option>` : "");
      if (v) sel.value = v; else { const f = BM.branches.find(isOpen); if (f) sel.value = f.id; }
    });
    renderBranches();
  }
  function renderBranches() {
    $("#branches").innerHTML = BM.branches.map((b) => {
      const st = bstatus(b);
      return `<article class="bcard reveal in">
        <div class="bcard__top"><h3>${esc(b.name)}</h3><span class="spill spill--${st.s}">${st.s === "open" ? '<span class="dot dot--open"></span>' : ""}${esc(st.label)}</span></div>
        <p class="bcard__meta"><b>${b.open}–${b.close}</b> · lunes a lunes${b.note ? ` · ${esc(b.note)}` : ""}</p>
        ${b.address ? `<p class="bcard__meta">${esc(b.address)}</p>` : ""}
        ${b.id === BM.midday.branch ? `<p class="bcard__meta">⭐ Menú MedioDía de 11 a 17</p>` : ""}
        <div class="bcard__links"><a href="${mapsUrl(b)}" target="_blank" rel="noopener">Cómo llegar ↗</a><a href="${wa(b.whatsapp, `¡Hola ${b.name}! 🍔`)}" target="_blank" rel="noopener">WhatsApp 776-16377</a></div>
      </article>`;
    }).join("");
  }

  /* ---------------- media (only the restaurant's own files; typographic fallback otherwise) ---------------- */
  // Only files listed in assets/media.json are requested (no 404 probing while photos are pending).
  const mediaList = fetch("/assets/media.json", { cache: "no-cache" }).then((r) => (r.ok ? r.json() : { files: [] })).then((j) => new Set(j.files || [])).catch(() => new Set());
  function tryImage(el) {
    const src = el.dataset.media; if (!src) return;
    mediaList.then((have) => { if (have.has(src)) loadImage(el, src); });
  }
  function loadImage(el, src) {
    const img = new Image(); img.decoding = "async";
    img.onload = () => { img.alt = el.dataset.alt || ""; img.width = img.naturalWidth; img.height = img.naturalHeight; el.replaceWith(img); };
    img.src = "/" + src;
  }
  function tryVideo(el, { autoplay = true } = {}) {
    const base = el.dataset.video; if (!base) return;
    mediaList.then((have) => {
      if (!have.has(`${base}.mp4`)) return;
      const v = document.createElement("video");
      Object.assign(v, { muted: true, loop: true, playsInline: true, preload: "metadata", poster: `/${base}.webp` });
      v.setAttribute("muted", ""); v.setAttribute("playsinline", "");
      v.src = `/${base}.mp4`;
      el.prepend(v); el.classList.add("has-video");
      if (autoplay) visPlay(v);
    });
  }
  const vidObs = "IntersectionObserver" in window ? new IntersectionObserver((es) => es.forEach((e) => { const v = e.target; if (e.intersectionRatio >= .35 && !reduced && (!v.closest(".slide") || v.closest(".slide.is-active"))) v.play().catch(() => {}); else v.pause(); }), { threshold: [0, .35] }) : null;
  const visPlay = (v) => vidObs && vidObs.observe(v);
  $$("[data-media]").forEach(tryImage);

  /* ---------------- hero carousel ---------------- */
  const slides = $$("#slides .slide"), dotsEl = $("#dots"), hero = $(".hero");
  let cur = 0, timer = null, paused = false;
  dotsEl.innerHTML = slides.map((s, i) => `<button type="button" role="tab" aria-selected="${i === 0}" aria-label="${esc(s.getAttribute("aria-label"))}"></button>`).join("");
  const dots = $$("button", dotsEl);
  function go(i) {
    cur = (i + slides.length) % slides.length;
    slides.forEach((s, k) => { s.classList.toggle("is-active", k === cur); s.inert = k !== cur; $$("video", s).forEach((v) => (k === cur ? (!reduced && v.play().catch(() => {})) : v.pause())); });
    dots.forEach((d, k) => { d.setAttribute("aria-selected", k === cur); d.tabIndex = k === cur ? 0 : -1; });
    const light = slides[cur].dataset.tone === "light";
    hdr.classList.toggle("on-light", light); hero.classList.toggle("tone-light", light);
  }
  const start = () => { stop(); if (!reduced && !paused) timer = setInterval(() => go(cur + 1), 6500); };
  const stop = () => clearInterval(timer);
  dots.forEach((d, i) => { d.addEventListener("click", () => { go(i); start(); }); d.addEventListener("keydown", (e) => { if (e.key === "ArrowRight") { go(cur + 1); dots[cur].focus(); } if (e.key === "ArrowLeft") { go(cur - 1); dots[cur].focus(); } }); });
  hero.addEventListener("mouseenter", () => { paused = true; stop(); });
  hero.addEventListener("mouseleave", () => { paused = false; start(); });
  hero.addEventListener("focusin", () => { paused = true; stop(); });
  hero.addEventListener("focusout", () => { paused = false; start(); });
  document.addEventListener("visibilitychange", () => (document.hidden ? stop() : start()));
  let tx = null;
  hero.addEventListener("touchstart", (e) => (tx = e.touches[0].clientX), { passive: true });
  hero.addEventListener("touchend", (e) => { if (tx == null) return; const dx = e.changedTouches[0].clientX - tx; if (Math.abs(dx) > 50) { go(cur + (dx < 0 ? 1 : -1)); start(); } tx = null; });
  $$(".reelcard[data-video]").forEach((el) => tryVideo(el));
  go(0); start();
  try { if (sessionStorage.getItem("bm_qr") === "0") $("#qrcard").hidden = true; } catch {}
  $("[data-close-qr]").addEventListener("click", () => { $("#qrcard").hidden = true; try { sessionStorage.setItem("bm_qr", "0"); } catch {} });

  /* ---------------- order box ---------------- */
  let obSvc = "delivery";
  $$("[data-ob-svc]").forEach((b) => b.addEventListener("click", () => { obSvc = b.dataset.obSvc; $$("[data-ob-svc]").forEach((x) => x.setAttribute("aria-pressed", x === b)); }));
  $("#orderbox").addEventListener("submit", (e) => { e.preventDefault(); $("#f-branch").value = $("#ob-branch").value; startFunnel(obSvc); });

  /* ---------------- promos rail ---------------- */
  const promoCards = [
    { cls: "", tag: "Good Deal", name: "Big Bag", price: BM.combos[0].price, note: "Cheese, Bacon Cheese y Americana simples.", href: "#combos", add: "bigbag" },
    { cls: "pcard--mustard", tag: "11 a 17 h", name: "MedioDía Simple", price: BM.midday.simple, note: "Burger + gaseosa chiki. Solo BM Equipetrol.", href: "#mediodia" },
    { cls: "pcard--wine", tag: "11 a 17 h", name: "MedioDía Doble", price: BM.midday.doble, note: "Doble + gaseosa chiki. Solo BM Equipetrol.", href: "#mediodia" },
    { cls: "pcard--deep", tag: "Para compartir", name: "Combo Hambre", price: BM.combos[1].price, note: "Bacon Cheese, 5 tenders y papas.", href: "#combos", add: "hambre" },
    { cls: "pcard--cream", tag: "La de la casa", name: "Big Match", price: C.bigmatch.price, note: "Doble smash y salsa Big Match.", href: "#destacada", add: "bigmatch" },
    { cls: "", tag: "Solo miembros", name: "The Burger Matchers Club", price: null, note: "Probá primero la Melosa y llevate merch.", href: "#club" },
  ];
  $("#promorail").innerHTML = promoCards.map((p) => `<a class="pcard ${p.cls}" href="${p.href}"><span class="pcard__tag">${esc(p.tag)}</span><span><span class="pcard__name">${esc(p.name)}</span>${p.price != null ? `<span class="pcard__price" style="display:block;margin-top:10px"><small>Bs</small>${p.price}</span>` : ""}<span class="pcard__note" style="display:block">${esc(p.note)}</span></span></a>`).join("");

  function wireRail(id) {
    const rail = document.getElementById(id); if (!rail) return;
    const prev = $(`[data-rail-prev="${id}"]`), next = $(`[data-rail-next="${id}"]`);
    const step = () => (rail.firstElementChild ? rail.firstElementChild.getBoundingClientRect().width + 20 : 300);
    prev && prev.addEventListener("click", () => rail.scrollBy({ left: -step(), behavior: "smooth" }));
    next && next.addEventListener("click", () => rail.scrollBy({ left: step(), behavior: "smooth" }));
    const upd = () => { if (prev) prev.disabled = rail.scrollLeft < 8; if (next) next.disabled = rail.scrollLeft + rail.clientWidth >= rail.scrollWidth - 8; };
    rail.addEventListener("scroll", upd, { passive: true }); addEventListener("resize", upd); upd();
  }

  /* ---------------- Menú MedioDía ---------------- */
  let mdSize = "s";
  function renderMidday() {
    const now = middayOn();
    const card = $("#mdcard");
    card.classList.toggle("is-now", now);
    const names = { bacon: "Bacon Cheese", americana: "Americana", cuarto: "1/4 de Libra", honeychick: "Honey Chick", munchies: "Munchies", eggs: "Eggsplosion" };
    card.innerHTML = `${now ? '<span class="nowtag">Ahora</span>' : ""}
      <span class="midday__day">Lunes a lunes · ${BM.midday.from}–${BM.midday.to}</span>
      <h3 class="midday__title">Burger + gaseosa chiki</h3>
      <p style="margin:0">${esc(BM.midday.desc)}</p>
      <div class="duo"><div><span>Combo simple</span><div class="bigprice"><small>Bs</small>${BM.midday.simple}</div></div><div><span>Combo doble</span><div class="bigprice"><small>Bs</small>${BM.midday.doble}</div></div></div>
      <div class="pickrow"><span style="font-weight:700">Tamaño:</span>
        <div class="seg" style="margin:0;background:${now ? "rgba(0,0,0,.18)" : "var(--cream-2)"}" role="group" aria-label="Tamaño">
          <button type="button" data-md-size="s" aria-pressed="${mdSize === "s"}">Simple</button><button type="button" data-md-size="d" aria-pressed="${mdSize === "d"}">Doble</button></div></div>
      <p style="font-weight:700;margin:18px 0 10px">Tocá tu burger para sumarla:</p>
      <div class="chips">${BM.midday.burgers.filter((b) => mdSize === "s" || b !== "honeychick").map((b) => `<button type="button" class="chip" data-add="md-${b}-${mdSize}">+ ${names[b]}</button>`).join("")}</div>
      ${mdSize === "d" ? '<p class="hint" style="margin-top:10px">La Honey Chick viene solo en simple.</p>' : ""}`;
    $$("[data-md-size]", card).forEach((b) => b.addEventListener("click", () => { mdSize = b.dataset.mdSize; renderMidday(); }));
  }

  /* ---------------- menu ---------------- */
  const TABS = BM.menu.map((c) => ({ id: c.id, name: c.name }));
  let tab = TABS[0].id;
  function renderMenu() {
    $("#tabs").innerHTML = TABS.map((t) => `<button class="tab" role="tab" type="button" aria-selected="${t.id === tab}" data-tab="${t.id}">${esc(t.name)}</button>`).join("");
    const cat = BM.menu.find((c) => c.id === tab);
    const list = $("#mlist");
    list.innerHTML = cat.items.map((it) => `
      <div class="mitem">
        <div><div class="mitem__name">${esc(it.name)}${it.star ? '<span class="badge badge--red">La de la casa</span>' : ""}${it.top ? '<span class="badge">Más vendido</span>' : ""}${it.hotSauce ? '<span class="badge badge--hot">Picante medio</span>' : ""}</div>
          <p class="mitem__desc">${esc(it.desc)}</p></div>
        <span class="mitem__price"><small>Bs</small>${it.price}</span>
        ${plusBtn(it.id, C[it.id].name)}
      </div>`).join("");
    const more = $("#seemore");
    list.classList.add("collapsed");
    more.hidden = cat.items.length <= 6 || !matchMedia("(max-width: 860px)").matches; more.textContent = `Ver las ${cat.items.length} ↓`;
  }
  $("#tabs").addEventListener("click", (e) => { const b = e.target.closest("[data-tab]"); if (b) { tab = b.dataset.tab; renderMenu(); } });
  $("#seemore").addEventListener("click", (e) => { $("#mlist").classList.remove("collapsed"); e.currentTarget.hidden = true; });
  $("#addons").innerHTML = [...BM.addons.map((g) => ({ name: g.name, items: g.items })), { name: "Bebidas", items: BM.drinks }].map((g) => `
    <div class="addon reveal"><h3>${esc(g.name)}</h3><ul>${g.items.map((i) => `<li><span class="addon__l">${plusBtn(i.id, i.name)}<span>${esc(i.name)}</span></span><b>${money(i.price)}</b></li>`).join("")}</ul></div>`).join("");

  /* ---------------- combos + featured ---------------- */
  $("#combolist").innerHTML = BM.combos.map((c) => {
    const sep = c.parts.reduce((s, id) => s + C[id].price, 0);
    return `<article class="combo ${c.star ? "combo--star" : ""} reveal">
      <div class="combo__media"><div data-media="assets/img/combo-${c.id}.webp" data-alt="${esc(c.name)}" class="combo__type">${esc(c.name)}<small>${esc(c.tag)}</small></div>
        <span class="badge combo__badge">${c.star ? "Favorito" : "Para compartir"}</span></div>
      <div class="combo__body">
        <h3 class="combo__name">${esc(c.name)}</h3>
        <p class="combo__note">${esc(c.note)}</p>
        <div class="combo__foot"><div><div class="combo__price"><small>Bs</small>${c.price}</div>${sep > c.price ? `<div class="combo__sep">Por separado: ${money(sep)} · ahorrás ${money(sep - c.price)}</div>` : ""}</div>${plusBtn(c.id, c.name, "plus--cream")}</div>
      </div></article>`;
  }).join("");
  $$("#combolist [data-media]").forEach(tryImage);
  $("#featured").innerHTML = BM.featured.map((f) => `<article class="feat reveal"><span class="badge feat__tag">${esc(f.tag)}</span><h3 class="feat__name">${esc(f.name)}</h3><p class="feat__desc">${esc(f.desc)}</p>
    <div class="feat__foot"><span class="feat__price"><small>Bs</small>${C[f.ref].price}</span>${plusBtn(f.ref, C[f.ref].name)}</div></article>`).join("");

  /* ---------------- reels ---------------- */
  $("#reelrail").innerHTML = BM.reels.map((r, i) => `<a class="reel" href="${esc(r.url)}" target="_blank" rel="noopener" data-video="${esc(r.src)}"><span class="reel__mono" aria-hidden="true">BM<br>${String(i + 1).padStart(2, "0")}</span><span class="reel__ig">${icon("ig")}</span><span class="reel__cap">${esc(r.caption)}</span></a>`).join("");
  $$("#reelrail [data-video], .story__media[data-video], .spotvid[data-video]").forEach((el) => tryVideo(el));

  /* ---------------- club, story, feed, footer ---------------- */
  $("#clubsteps").innerHTML = BM.club.steps.map((s) => `<li>${esc(s)}</li>`).join("");
  $("#story").innerHTML = `<p class="eyebrow">${esc(BM.story.eyebrow)}</p><h2 class="display" id="s-title">${esc(BM.story.title)}</h2>${BM.story.paragraphs.map((p) => `<p class="lede" style="margin-top:18px">${esc(p)}</p>`).join("")}<ul class="timeline">${BM.story.timeline.map((t) => `<li><b>${esc(t.year)}</b><span>${esc(t.text)}</span></li>`).join("")}</ul>`;
  $("#feed").innerHTML = BM.feed.map((f) => `<a class="tile reveal${f.img ? " tile--img" : ""}" href="${esc(f.url)}" target="_blank" rel="noopener" aria-label="${esc(f.alt)} en Instagram">${f.img ? `<img src="/${esc(f.img)}" alt="" loading="lazy" decoding="async" width="900" height="1125">` : ""}${icon("ig")}<span>${esc(f.alt)}</span></a>`).join("");
  const FG = [
    ["Productos", [["#menu", "Menú"], ["#combos", "Combos"], ["#mediodia", "Menú MedioDía"], ["#club", "Melosa (TBMC)"]]],
    ["Promos", [["#promos", "Promos"], ["#mediodia", "MedioDía 11–17"], [BM.config.instagram, "Instagram ↗"]]],
    ["Pedidos", [["#pedir", "Pedir por WhatsApp"], ["chat", "Pedir con Mati ✨"], [CFG.trackPath || "/seguimiento/", "Seguí tu burger"]]],
    ["Sucursales", BM.branches.map((b) => ["#sucursales", b.name])],
    ["Burger Match", [["#historia", "Historia"], ["#club", "The Burger Matchers Club"], [BM.config.tiktok, "TikTok ↗"]]],
  ];
  $("#fgroups").innerHTML = FG.map(([t, ls_]) => `<details class="fgroup"><summary>${esc(t)}</summary><ul>${ls_.map(([h, x]) => h === "chat" ? `<li><button type="button" data-open-chat>${esc(x)}</button></li>` : `<li><a href="${esc(h)}"${h.startsWith("http") ? ' target="_blank" rel="noopener"' : ""}>${esc(x)}</a></li>`).join("")}</ul></details>`).join("");
  const groups = $$(".fgroup");
  groups.forEach((d) => d.addEventListener("toggle", () => { if (d.open && innerWidth > 860) groups.forEach((o) => o !== d && (o.open = false)); }));
  document.addEventListener("click", (e) => { if (innerWidth > 860 && !e.target.closest(".fgroup")) groups.forEach((d) => (d.open = false)); });
  $("[data-year]").textContent = new Date().getFullYear();

  /* ---------------- WhatsApp funnel ---------------- */
  const F = { step: 1, intent: null, when: "asap", ref: null };
  const funnel = $("#funnel");
  function showStep(n) {
    F.step = n;
    $$(".fstep", funnel).forEach((s) => s.classList.toggle("on", +s.dataset.step === n));
    $$(".steps li", funnel).forEach((li, i) => li.classList.toggle("on", i < n));
    $$("[data-err]").forEach((e) => (e.textContent = ""));
    const isOrder = F.intent === "delivery" || F.intent === "pickup";
    $('[data-for="order"]').hidden = !isOrder;
    $('[data-for="event"]').hidden = F.intent !== "event";
    $('[data-for="question"]').hidden = F.intent !== "question";
    $('[data-for="delivery"]').hidden = F.intent !== "delivery";
    if (n === 4) $("#review").textContent = buildMessage();
    updatePhone();
  }
  function startFunnel(intent) {
    F.intent = intent; F.ref = null;
    $$("[data-intent]").forEach((b) => b.setAttribute("aria-pressed", b.dataset.intent === intent));
    showStep(2);
    $("#pedir").scrollIntoView({ behavior: reduced ? "auto" : "smooth" });
  }
  $$("[data-intent]").forEach((b) => b.addEventListener("click", () => startFunnel(b.dataset.intent)));
  $$("[data-back]", funnel).forEach((b) => b.addEventListener("click", () => showStep(Math.max(1, F.step - 1))));
  $$("[data-next]", funnel).forEach((b) => b.addEventListener("click", () => { const err = validate(F.step); if (err) { $(`[data-err="${F.step}"]`).textContent = err; return; } showStep(F.step + 1); }));
  $$("[data-when]").forEach((b) => b.addEventListener("click", () => { F.when = b.dataset.when; $$("[data-when]").forEach((x) => x.setAttribute("aria-pressed", x === b)); $("#f-time").hidden = F.when !== "later"; updatePhone(); }));
  funnel.addEventListener("input", updatePhone);
  funnel.addEventListener("change", updatePhone);

  function renderFunnelCart() {
    const el = $("#fcart"); if (!el) return;
    el.innerHTML = cartCount() ? cartLines().map((l) => `<div class="minicart__line"><span>${l.qty} × ${esc(l.item.name)}</span><span>${money(l.total)}</span></div>`).join("") + `<div class="minicart__total"><span>Total</span><span>${money(cartTotal())}</span></div>` : `<span class="hint">Tu pedido está vacío: sumá algo de la lista 👇</span>`;
    updatePhone();
  }
  $("#picker").innerHTML = [...BM.menu.map((c) => ({ name: c.name, items: c.items })), { name: "Combos", items: BM.combos }, ...BM.addons.map((g) => ({ name: g.name, items: g.items })), { name: "Bebidas", items: BM.drinks }]
    .map((g) => `<h4>${esc(g.name)}</h4>` + g.items.map((i) => `<div class="picker__row"><span>${esc(C[i.id].name)}</span><span style="display:flex;gap:10px;align-items:center"><b>${money(i.price)}</b>${plusBtn(i.id, C[i.id].name, "plus--cream")}</span></div>`).join("")).join("");

  const normPhone = (s) => { const d = String(s || "").replace(/\D/g, "").replace(/^591/, ""); return /^[67]\d{7}$/.test(d) ? d : null; };
  function validate(step) {
    const isOrder = F.intent === "delivery" || F.intent === "pickup";
    if (step === 2) {
      if (isOrder && !cartCount()) return "Sumá al menos un producto a tu pedido.";
      if (F.intent === "event" && !$("#f-date").value) return "Elegí una fecha para el evento.";
    }
    if (step === 3) {
      if (!$("#f-name").value.trim()) return "¿Cómo te llamás?";
      if (!normPhone($("#f-phone").value)) return "Poné tu WhatsApp de 8 dígitos (ej: 7XXXXXXX).";
      const br = $("#f-branch").value;
      if (isOrder && br === "callcenter") return "Elegí la sucursal que va a preparar tu pedido.";
      if (F.intent === "delivery" && !$("#f-address").value.trim()) return "Necesitamos tu dirección para el delivery.";
      if (F.when === "later" && !$("#f-time").value) return "Elegí la hora.";
      const promo = cartLines().filter((l) => l.item.kind === "promo");
      if (isOrder && promo.length && br !== BM.midday.branch) return "El Menú MedioDía es solo en BM Equipetrol: cambiá la sucursal o quitá el combo.";
      if (isOrder && promo.length) {
        const t = F.when === "later" ? toMin($("#f-time").value) : localNow().mins;
        if (t < toMin(BM.midday.from) || t >= toMin(BM.midday.to)) return "El Menú MedioDía es de 11:00 a 17:00. Programalo dentro de ese horario o quitá el combo.";
      }
      if (isOrder) {
        const b = branchById(br), t = F.when === "later" ? toMin($("#f-time").value) : localNow().mins;
        if (b && (t < toMin(b.open) || t >= toMin(b.close))) return `${b.name} atiende de ${b.open} a ${b.close}. ${F.when === "asap" ? "Programá tu pedido para cuando abra." : "Elegí una hora dentro del horario."}`;
      }
    }
    return "";
  }
  function selectedBranch() { const id = $("#f-branch").value; return branchById(id) || { id: "callcenter", name: "Central", whatsapp: BM.config.callCenter }; }
  function buildMessage(extra = "") {
    const b = selectedBranch(), name = $("#f-name").value.trim(), phone = normPhone($("#f-phone").value);
    const when = F.when === "later" && $("#f-time").value ? `a las ${$("#f-time").value}` : "lo antes posible";
    const note = $("#f-note").value.trim();
    let m = "";
    if (F.intent === "delivery" || F.intent === "pickup") {
      m = `¡Hola ${b.name}! Quiero hacer un pedido 🍔\n\n` + cartLines().map((l) => `• ${l.qty} × ${l.item.name} — ${money(l.total)}`).join("\n") + `\n\nTotal: ${money(cartTotal())}\n`;
      m += F.intent === "delivery" ? `🛵 Delivery a: ${$("#f-address").value.trim()}${$("#f-ref").value.trim() ? ` (${$("#f-ref").value.trim()})` : ""}\n` : `🛍️ Paso a recoger\n`;
      m += `⏰ ${when}\n`;
    } else if (F.intent === "event") {
      m = `¡Hola ${b.name}! Quiero consultar por una reserva/evento 🎉\n📅 ${$("#f-date").value}\n👥 ${$("#f-guests").value || "?"} personas\n🎈 ${$("#f-occasion").value || "-"}\n`;
    } else if (F.intent === "question") {
      m = `¡Hola Burger Match! Tengo una consulta sobre: ${$("#f-topic").value}\n`;
    } else m = "¡Hola Burger Match! 🍔\n";
    if (name) m += `👤 ${name}${phone ? ` · ${phone}` : ""}\n`;
    if (note) m += `📝 ${note}\n`;
    return (m + extra).trim();
  }
  function updatePhone() {
    const pm = $("#phonemsg"); if (!pm) return;
    const t = localNow().hhmm;
    pm.innerHTML = `${esc(F.intent ? buildMessage() : "¡Hola Burger Match! Quiero hacer un pedido 🍔")}<time>${t}</time>`;
    $("[data-phone-branch]").textContent = F.intent ? selectedBranch().name : "en línea";
  }

  const ERRORS = { store_paused: "Esa sucursal pausó los pedidos un ratito. Probá otra o escribinos.", delivery_unavailable: "Esa sucursal no está haciendo delivery ahora. Probá pick up u otra sucursal.", pickup_unavailable: "Esa sucursal no está con pick up ahora.", invalid_phone: "Revisá tu número de WhatsApp.", missing_address: "Falta la dirección del delivery.", rate_limited: "Recibimos varios pedidos seguidos de tu número. Esperá unos minutos o escribinos.", customer_blocked: "No pudimos registrar el pedido. Escribinos por WhatsApp." };
  const bizError = (e) => (e.startsWith("sold_out:") ? `Se nos acabó: ${e.slice(9)}. Quitalo o cambialo por otra.` : e.startsWith("promo_unavailable:") ? `El Menú MedioDía es solo en BM Equipetrol de 11:00 a 17:00 (${e.slice(18)}).` : ERRORS[e] || null);
  async function placeOrderRPC(payload) {
    if (!CFG.supabaseUrl || !CFG.supabaseKey) return { offline: true };
    const ctrl = new AbortController(); const t = setTimeout(() => ctrl.abort(), 6000);
    try {
      const r = await fetch(`${CFG.supabaseUrl}/rest/v1/rpc/place_order`, { method: "POST", signal: ctrl.signal, headers: { "Content-Type": "application/json", apikey: CFG.supabaseKey, Authorization: `Bearer ${CFG.supabaseKey}` }, body: JSON.stringify({ payload }) });
      const j = await r.json().catch(() => ({}));
      if (r.ok && j && j.ok) return j;
      const code = String(j.message || j.error || "").trim();
      return bizError(code) ? { error: bizError(code) } : { offline: true };
    } catch { return { offline: true }; } finally { clearTimeout(t); }
  }
  const trackUrl = (token) => `${CFG.siteUrl || location.origin}${CFG.trackPath || "/seguimiento/"}?t=${token}`;
  function saveHistory(entry) { const h = ls.get("bm_history", []); h.unshift(entry); ls.set("bm_history", h.slice(0, 3)); }

  funnel.addEventListener("submit", async (e) => {
    e.preventDefault();
    const btn = $('button[type="submit"]', funnel); btn.disabled = true;
    const b = selectedBranch(), isOrder = F.intent === "delivery" || F.intent === "pickup";
    let extra = "", res = { offline: true };
    if (isOrder) {
      F.ref = F.ref || "web-" + (crypto.randomUUID ? crypto.randomUUID() : Date.now() + "-" + Math.random().toString(36).slice(2));
      res = await placeOrderRPC({ client_ref: F.ref, channel: "web", store: b.id, service: F.intent, customer_name: $("#f-name").value.trim(), customer_phone: normPhone($("#f-phone").value), address: $("#f-address").value.trim() || null, reference: $("#f-ref").value.trim() || null, scheduled_for: F.when === "later" ? $("#f-time").value : null, notes: $("#f-note").value.trim() || null, items: cartLines().map((l) => ({ id: l.id, qty: l.qty })) });
      if (res.error) { $('[data-err="4"]').textContent = res.error; btn.disabled = false; return; }
      if (res.code) extra = `\n\nPedido ${res.code}\nSeguí tu pedido: ${trackUrl(res.tracking_token)}`;
    }
    const url = wa(b.whatsapp, buildMessage(extra));
    if (isOrder) saveHistory({ at: Date.now(), branch: b.id, service: F.intent, cart: { ...cart }, code: res.code || null, track: res.tracking_token || null });
    const ok = $("#okcard"); ok.hidden = false;
    ok.innerHTML = `<h4>${res.code ? `Pedido ${esc(res.code)} listo` : "¡Listo!"}</h4><p style="margin:0 0 12px">Se abrió WhatsApp con tu pedido para ${esc(b.name)}. Solo tocá enviar.</p>
      <div class="ctas"><a class="btn btn--dark btn--sm" href="${url}" target="_blank" rel="noopener">Abrir WhatsApp otra vez</a>${res.tracking_token ? `<a class="btn btn--cream btn--sm" href="${trackUrl(res.tracking_token)}">📍 Seguí tu pedido</a>` : ""}</div>`;
    window.open(url, "_blank", "noopener");
    btn.disabled = false;
  });

  /* ---------------- mobile action bar ---------------- */
  const mbar = $("#mbar"), aibtn = $("#aibtn");
  function inView(el) { if (!el) return false; const r = el.getBoundingClientRect(); return r.top < innerHeight * .8 && r.bottom > innerHeight * .2; }
  function updateMbar() {
    const hide = inView($(".hero")) || inView($("#pedir")) || inView($("footer")) || drawer.classList.contains("open") || $("#chat").classList.contains("open");
    mbar.classList.toggle("hide", hide);
    aibtn.classList.toggle("hide", inView($("footer")) || $("#chat").classList.contains("open"));
  }

  /* ---------------- reveal ---------------- */
  if ("IntersectionObserver" in window && !reduced) {
    const ro = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("in"); ro.unobserve(e.target); } }), { threshold: .12 });
    const watch = () => $$(".reveal:not(.in)").forEach((el) => ro.observe(el));
    watch(); window.__bmReveal = watch;
  } else $$(".reveal").forEach((el) => el.classList.add("in"));

  /* ================= Mati: the AI ordering assistant ================= */
  const chat = $("#chat"), log = $("#chatlog"), input = $("#chatinput");
  let msgs = ss.get("bm_chat", []);
  let state = ss.get("bm_state", null);
  let busy = false, channel = "text";
  const history = () => ls.get("bm_history", []);
  function getState() {
    const s = state || {};
    return { ...s, cart: { ...cart }, history: history().map((h) => ({ at: h.at, branch: h.branch, service: h.service, cart: h.cart, track: h.track || null })) };
  }
  function md(s) {
    let h = esc(s).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>");
    const blocks = h.split(/\n{2,}/).map((b) => {
      const lines = b.split("\n");
      if (lines.every((l) => /^\s*[-•]\s+/.test(l))) return `<ul>${lines.map((l) => `<li>${l.replace(/^\s*[-•]\s+/, "")}</li>`).join("")}</ul>`;
      return `<p>${lines.join("<br>")}</p>`;
    });
    return blocks.join("");
  }
  function addMsg(role, text) { const d = document.createElement("div"); d.className = `msg msg--${role === "user" ? "user" : "bot"}`; d.innerHTML = role === "user" ? esc(text) : md(text); log.appendChild(d); log.scrollTop = log.scrollHeight; return d; }
  function addNode(html) { const d = document.createElement("div"); d.innerHTML = html; const n = d.firstElementChild; log.appendChild(n); log.scrollTop = log.scrollHeight; return n; }
  function chips(opts) {
    if (!opts || !opts.length) return;
    const n = addNode(`<div class="qr">${opts.slice(0, 4).map((o) => `<button type="button">${esc(o)}</button>`).join("")}</div>`);
    $$("button", n).forEach((b) => b.addEventListener("click", () => { n.remove(); send(b.textContent); }));
  }
  const safeWa = (u) => (typeof u === "string" && u.startsWith("https://wa.me/") ? u : null);
  const safeTrack = (u) => { try { const x = new URL(u, location.origin); return x.pathname === (CFG.trackPath || "/seguimiento/") && /^[0-9a-f-]{36}$/i.test(x.searchParams.get("t") || "") ? x.href : null; } catch { return null; } };
  function cartCard(c, el) {
    const lines = Object.entries(c).filter(([id]) => C[id]);
    const html = `<div class="ccard"><h5>Tu pedido</h5>${lines.length ? lines.map(([id, q]) => `<div class="ccard__l"><span>${q} × ${esc(C[id].name)}</span><span>${money(C[id].price * q)}</span></div>`).join("") + `<div class="ccard__t"><span>Total</span><span>${money(lines.reduce((s, [id, q]) => s + C[id].price * q, 0))}</span></div>` : "<span>Vacío</span>"}</div>`;
    if (el) { el.outerHTML = html; return log.lastElementChild; }
    return addNode(html);
  }
  function greet() {
    const h = history();
    addMsg("bot", `¡Hola! Soy **Mati** 🍔, te ayudo a armar tu pedido de Burger Match. ¿Qué se te antoja?`);
    chips([...(h.length ? ["🍔 Lo de siempre"] : []), "¿Qué promos hay hoy?", "Quiero pedir", "¿Qué sucursales están abiertas?", "Algo picante"].slice(0, 4));
  }
  function restore() { log.innerHTML = ""; if (!msgs.length) return greet(); msgs.forEach((m) => addMsg(m.role, m.content)); }
  function openChat() { openLayer(chat); document.body.classList.add("chat-open"); if (!log.children.length) restore(); setTimeout(() => input.focus(), 80); updateMbar(); }
  function closeChat() { closeLayer(chat); document.body.classList.remove("chat-open"); stopVoice(); updateMbar(); }
  document.addEventListener("click", (e) => { if (e.target.closest("[data-open-chat]")) { if (mpanel.classList.contains("open")) closeMenu(); openChat(); } });
  $("[data-close-chat]").addEventListener("click", closeChat);
  $("#chatform").addEventListener("submit", (e) => { e.preventDefault(); const t = input.value.trim(); if (t) { input.value = ""; send(t); } });

  function errorMsg(kind) {
    const m = { setup: "Mati se está preparando 🛠️ Mientras tanto, armá tu pedido en el menú o mandalo por WhatsApp en 4 pasos.", rate: "Muchas preguntas seguidas 😅 Esperá un minuto y seguimos.", network: "Se cortó la conexión. Probá de nuevo, o pedí directo por WhatsApp." }[kind];
    addMsg("bot", m);
    addNode(`<div class="qr"><a class="btn btn--primary btn--sm" href="#menu">Ver menú</a><a class="btn btn--whatsapp btn--sm" href="#pedir">Pedir por WhatsApp</a></div>`).addEventListener("click", (e) => { if (e.target.closest("a")) closeChat(); });
  }

  async function send(text) {
    if (busy) return;
    busy = true;
    $$(".qr", log).forEach((q) => q.querySelector("button") && q.remove());
    addMsg("user", text);
    msgs.push({ role: "user", content: text.slice(0, 1200) });
    const typing = addNode(`<div class="msg msg--bot"><span class="typing"><i></i><i></i><i></i></span></div>`);
    setVoice("thinking");
    let bot = null, acc = "", ccard = null, answered = false;
    const ensureBot = () => { if (!bot) { typing.remove(); bot = addMsg("bot", ""); } return bot; };
    try {
      const r = await fetch("/api/mati", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ messages: msgs.slice(-16), state: getState(), channel }) });
      if (!r.ok || !r.body) { typing.remove(); msgs.pop(); errorMsg(r.status === 429 ? "rate" : [404, 405, 501, 503].includes(r.status) ? "setup" : "network"); return finish(); }
      const reader = r.body.getReader(), dec = new TextDecoder(); let buf = "";
      for (;;) {
        const { value, done } = await reader.read(); if (done) break;
        buf += dec.decode(value, { stream: true });
        let i;
        while ((i = buf.indexOf("\n")) >= 0) {
          const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1);
          if (!line) continue;
          let ev; try { ev = JSON.parse(line); } catch { continue; }
          handle(ev);
        }
      }
      if (buf.trim()) { try { handle(JSON.parse(buf)); } catch {} }
      typing.remove();
      if (acc) { msgs.push({ role: "assistant", content: acc }); answered = true; speak(acc); }
      else if (!answered) msgs.pop();
    } catch { typing.remove(); msgs.pop(); errorMsg("network"); }
    finish();

    function handle(ev) {
      switch (ev.type) {
        case "text": acc += ev.text; ensureBot().innerHTML = md(acc); log.scrollTop = log.scrollHeight; break;
        case "cart": setCart(ev.cart || {}, { silent: false }); ccard = cartCard(cart, ccard && ccard.isConnected ? ccard : null); break;
        case "options": chips(ev.options); break;
        case "readback": addNode(`<div class="ccard"><h5>Confirmá tu pedido</h5><div style="white-space:pre-wrap">${esc(ev.summary)}</div></div>`); chips(["Sí, confirmo", "Cambiar algo"]); break;
        case "location": {
          const n = addNode(`<button type="button" class="btn btn--dark btn--sm chat__btn">📍 Compartir mi ubicación</button>`);
          n.addEventListener("click", () => {
            if (!navigator.geolocation) return toast("Tu navegador no comparte ubicación");
            navigator.geolocation.getCurrentPosition((p) => { state = { ...(state || {}), order: { ...((state || {}).order || {}), location: { lat: +p.coords.latitude.toFixed(6), lng: +p.coords.longitude.toFixed(6) } } }; ss.set("bm_state", state); n.remove(); send("📍 Ubicación compartida"); }, () => toast("No pudimos leer tu ubicación"), { enableHighAccuracy: true, timeout: 10000 });
          });
          break;
        }
        case "order": {
          const u = safeWa(ev.url), t = ev.track ? safeTrack(ev.track) : null;
          if (u) addNode(`<div class="ccard ccard--order"><h5>Pedido ${esc(ev.id)} listo</h5><div>${esc(ev.branch || "")} · ${money(ev.total || 0)}</div><a class="btn btn--whatsapp btn--block" href="${u}" target="_blank" rel="noopener">Enviar por WhatsApp a ${esc(ev.branch || "la sucursal")}</a>${t ? `<a class="btn btn--dark btn--block" href="${t}">📍 Seguí tu pedido</a>` : ""}</div>`);
          if (ev.entry) saveHistory({ ...ev.entry, at: Date.now() });
          break;
        }
        case "track": { const t = safeTrack(ev.url); if (t) addNode(`<a class="btn btn--dark btn--sm chat__btn" href="${t}">📍 Seguí tu pedido ${esc(ev.code || "")}</a>`); break; }
        case "handoff": { const u = safeWa(ev.url); if (u) addNode(`<a class="btn btn--whatsapp btn--sm chat__btn" href="${u}" target="_blank" rel="noopener">Hablar con una persona (${esc(ev.to || "Burger Match")})</a>`); break; }
        case "state": state = ev.state; ss.set("bm_state", state); break;
        case "error": typing.remove(); errorMsg(ev.kind === "not_configured" ? "setup" : ev.kind === "rate_limited" ? "rate" : "network"); answered = true; break;
      }
    }
    function finish() { busy = false; msgs = msgs.slice(-20); ss.set("bm_chat", msgs); if (!speaking) setVoice("idle"); }
  }

  /* ---- voice (Web Speech API) ---- */
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  const mic = $("#mic"), vbar = $("#voicebar"), vstatus = $("#voicestatus");
  let rec = null, listening = false, speaking = false, wake = null;
  const VS = { idle: "Tocá el micrófono y hablá", listening: "Escuchando…", thinking: "Pensando…", speaking: "Hablando… tocá para interrumpir" };
  function setVoice(s) { if (!SR) return; mic.className = `mic ${s === "idle" ? "" : s}`; vstatus.textContent = VS[s]; }
  if (SR) {
    mic.hidden = false; vbar.hidden = false;
    mic.addEventListener("click", () => {
      if (speaking) { speechSynthesis.cancel(); speaking = false; }
      if (listening) { rec && rec.stop(); return; }
      startListening();
    });
  }
  function startListening() {
    if (!SR || busy) return;
    rec = new SR(); rec.lang = "es-BO"; rec.interimResults = true; rec.maxAlternatives = 1;
    let final = "";
    rec.onresult = (e) => { let interim = ""; for (const r of e.results) (r.isFinal ? (final = r[0].transcript) : (interim += r[0].transcript)); input.value = final || interim; };
    rec.onerror = (e) => { listening = false; setVoice("idle"); if (e.error === "not-allowed") toast("Sin permiso de micrófono: escribí tu pedido 🙂"); else if (e.error === "language-not-supported") { try { rec.lang = "es-419"; } catch {} } };
    rec.onend = () => { listening = false; const t = input.value.trim(); if (t && final) { input.value = ""; channel = "voice"; send(t).then(() => (channel = "text")); } else setVoice("idle"); };
    try { rec.start(); listening = true; setVoice("listening"); if ("wakeLock" in navigator && !wake) navigator.wakeLock.request("screen").then((w) => (wake = w)).catch(() => {}); } catch {}
  }
  function stopVoice() { try { rec && rec.abort(); } catch {} try { speechSynthesis.cancel(); } catch {} listening = speaking = false; if (wake) { wake.release().catch(() => {}); wake = null; } setVoice("idle"); }
  function speak(text) {
    if (channel !== "voice" || !("speechSynthesis" in window)) return;
    const clean = text.replace(/\*\*/g, "").replace(/https?:\S+/g, "").replace(/[\u{1F300}-\u{1FAFF}☀-➿]/gu, "").replace(/Bs\.?\s?(\d+)/g, "$1 bolivianos").replace(/^\s*[-•]\s*/gm, "");
    const u = new SpeechSynthesisUtterance(clean);
    const voices = speechSynthesis.getVoices();
    u.voice = voices.find((v) => /es[-_]BO/i.test(v.lang)) || voices.find((v) => /es[-_](419|US|MX|AR)/i.test(v.lang)) || voices.find((v) => /^es/i.test(v.lang)) || null;
    u.lang = (u.voice && u.voice.lang) || "es-BO";
    u.onstart = () => { speaking = true; setVoice("speaking"); };
    u.onend = () => { speaking = false; setVoice("idle"); if ($("#handsfree").checked && chat.classList.contains("open")) startListening(); };
    speechSynthesis.speak(u);
  }

  /* ---------------- init ---------------- */
  renderCart(); renderOpen(); renderMidday(); renderMenu();
  wireRail("promorail"); wireRail("reelrail");
  setInterval(() => { renderOpen(); renderMidday(); }, 60000);
  onScroll();
  if (window.__bmReveal) window.__bmReveal();
  window.BM_APP = { addToCart, openChat };
})();
