/* Burger Match — site logic (no framework, no build step)
   Real content comes from @burgermatch_bo posts. Media files live in /media;
   anything missing falls back to an illustrated burger so the page never looks broken. */
(() => {
  "use strict";

  const WHATSAPP = "59177616377";
  const wa = (text) => `https://wa.me/${WHATSAPP}?text=${encodeURIComponent(text)}`;

  /* ---------------- Menu (from Instagram captions) ---------------- */
  const MENU = [
    { id: "bigmatch", name: "Big Match", desc: "La que le da nombre a la casa. Tu plan perfecto para el finde.", tags: ["La de la casa"], media: "bigmatch", feature: true,
      art: { patties: 2, cheese: true, lettuce: true, onion: true } },
    { id: "saltypie", name: "Salty Pie", desc: "Nuestra best seller. La que llevamos a representar a Bolivia en el Montevideo Burger Show.", tags: ["Best seller ⭐", "Burger Week"], media: "saltypie-champi",
      art: { patties: 2, cheese: true, sauce: "#C9762B" } },
    { id: "champi", name: "La Champi", desc: "La favorita de muchos. Protagonista de la Burger Week junto a la Salty Pie.", tags: ["Favorita 💘"], media: "saltypie-champi",
      art: { patties: 1, cheese: true, mushrooms: true } },
    { id: "melosa", name: "Melosa", desc: "Mozzarella, mermelada de tocino y mayo japonesa. Pedila con o sin jalapeños.", tags: ["Nueva ❤️‍🔥"], media: "melosa", feature: true,
      art: { patties: 2, mozzarella: true, bacon: true, jalapeno: true } },
    { id: "cheese", name: "Cheese Burger", desc: "Larga vida a la Cheese Burger 💛 Simple, perfecta, siempre.", tags: ["Clásica"], media: "cheese",
      art: { patties: 2, cheese: true } },
    { id: "smoke", name: "Smoke Match", desc: "Ahumada, con carácter. Para los que buscan algo más intenso.", tags: ["Clásica"], media: null,
      art: { patties: 2, cheese: true, bacon: true, sauce: "#5A2A12" } },
    { id: "bigbag", name: "Big Bag", desc: "Tres de nuestras clásicas en una sola bolsa. Para compartir o no tener que elegir.", tags: ["Good Deal 🤝🏼"], media: "bigbag",
      art: { patties: 2, cheese: true, lettuce: true } },
  ];

  const BRANCHES = [
    { id: "equipetrol", name: "BM Equipetrol", open: 11, close: 23, note: "Horario continuo", star: true, maps: "Burger Match Equipetrol Santa Cruz de la Sierra" },
    { id: "beni", name: "BM Beni", open: 18, close: 23, note: "Km 8,5 carretera al Norte, entrada a Las Praderas, puesto Nº 5", maps: "Burger Match Beni Santa Cruz de la Sierra" },
    { id: "radial19", name: "BM Radial 19", open: 18, close: 23, note: "Todos los días", maps: "Burger Match Radial 19 Santa Cruz de la Sierra" },
    { id: "chonta", name: "BM La Chonta", open: 18, close: 23, note: "Todos los días", maps: "Burger Match La Chonta Santa Cruz de la Sierra" },
  ];

  const REELS = [
    { media: "bigmatch", title: "Big Match", cap: "Te dejo un plan para tu finde 🍔" },
    { media: "bigbag", title: "What's in my Big Bag?", cap: "Disponible en todas nuestras sucursales ❤️‍🔥" },
    { media: "melosa", title: "Melosa", cap: "Después de años, una nueva burger en el menú" },
    { media: "classics", title: "Good Deal Department", cap: "The classics all together 🍔🍔🍔" },
    { media: "saltypie-show", title: "Burger Show 🇺🇾", cap: "Bolivia se mete en el Burger Show" },
    { media: "tbmc", title: "TBMC", cap: "The Burger Matchers Club, oficialmente abierto" },
    { media: "osa", title: "HamburgOSA", cap: "Burger Match × OSO: una cOSA de locos" },
    { media: "behind", title: "Detrás de escena", cap: "Nuestra producción rota cada 3 días porque se nos acaba (!!!)" },
    { media: "teorias", title: "¿Teorías?", cap: "Queremos leer sus teorías 🧐" },
  ];

  const IG_GRID = ["bigbag", "bigmatch", "melosa", "hamburgosa", "classics", "saltypie-show", "burgerweek", "cheese", "osa-reel", "teorias", "nov13", "saltypie-champi"];

  /* ---------------- Burger illustration (fallback art) ---------------- */
  function burgerSVG(a = {}) {
    const parts = [];
    let y = 150; // build bottom-up
    const layer = (svg) => parts.push(svg);
    layer(`<ellipse cx="120" cy="214" rx="96" ry="9" fill="rgba(0,0,0,.35)"/>`);
    layer(`<path d="M30 ${y + 30}h180c0 16-16 28-36 28H66c-20 0-36-12-36-28z" fill="#E8962F"/>`);
    y = 168;
    for (let i = 0; i < (a.patties || 1); i++) {
      y -= 22;
      layer(`<path d="M24 ${y + 6}q8-8 18-4 10-8 20-2 10-8 20-2 10-8 20-2 10-8 20-2 10-8 20-2 10-8 20-2 10-8 20-2 10-6 16 2v14q-6 10-16 6-10 8-20 2-10 8-20 2-10 8-20 2-10 8-20 2-10 8-20 2-10 8-20 2-10 8-20 2-10 6-18-4z" fill="#4A2513"/>`);
      if (a.cheese) layer(`<path d="M28 ${y}h184l-10 12-14-4-12 16-12-12-20 18-12-18-18 14-12-14-18 16-12-16-16 10-10-12-14 6z" fill="#FFC928"/>`);
      if (a.mozzarella) layer(`<path d="M28 ${y}h184c-8 10-20 8-26 18-6-10-20-6-26 4-8-10-22-8-30 6-6-12-22-10-30 2-8-12-22-10-30 0-8-10-18-10-24-6z" fill="#FFF3DA"/>`);
    }
    y -= 4;
    if (a.bacon) layer(`<path d="M30 ${y}q20-12 40 0t40 0 40 0 40 0 30 0v8q-15-12-30 0t-40 0-40 0-40 0-40 0z" fill="#9C2E16"/>`);
    if (a.mushrooms) layer([40, 78, 116, 154, 186].map((x) => `<path d="M${x} ${y + 2}q12-18 24 0z" fill="#B98A5E"/><rect x="${x + 9}" y="${y + 1}" width="6" height="8" rx="2" fill="#E8D5B8"/>`).join(""));
    if (a.jalapeno) layer([50, 96, 142, 182].map((x) => `<circle cx="${x}" cy="${y - 2}" r="9" fill="#3E8A2A"/><circle cx="${x}" cy="${y - 2}" r="4" fill="#9FD06B"/>`).join(""));
    if (a.sauce) layer(`<path d="M30 ${y}q30 14 60 2t60 4 60-4v6H30z" fill="${a.sauce}"/>`);
    if (a.onion) layer(`<path d="M34 ${y - 4}h172" stroke="#F2E6FF" stroke-width="6" stroke-linecap="round" stroke-dasharray="20 10"/>`);
    if (a.lettuce) layer(`<path d="M22 ${y}q12-12 24 0t24 0 24 0 24 0 24 0 24 0 24 0 24 0 24 0v6H22z" fill="#5FAE2E"/>`);
    const top = y - 6;
    layer(`<path d="M26 ${top}C26 ${top - 62} 70 ${top - 96} 120 ${top - 96}S214 ${top - 62} 214 ${top}z" fill="#F4A93B"/>`);
    layer(`<path d="M26 ${top}h188v-6H26z" fill="#D9862A"/>`);
    layer([[72, top - 58], [104, top - 74], [138, top - 72], [168, top - 54], [90, top - 40], [128, top - 46], [154, top - 30]].map(([x, yy]) => `<ellipse cx="${x}" cy="${yy}" rx="5" ry="3" fill="#FFF5E6" transform="rotate(-20 ${x} ${yy})"/>`).join(""));
    layer(`<path d="M60 ${top - 66}q30-24 60-26" stroke="#fff" stroke-opacity=".35" stroke-width="8" fill="none" stroke-linecap="round"/>`);
    return `<svg viewBox="0 0 240 230" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${parts.join("")}</svg>`;
  }
  const ART = Object.fromEntries(MENU.map((m) => [m.id, m.art]));
  ART.bigbag = { patties: 2, cheese: true, lettuce: true };
  ART.hamburgosa = { patties: 1, mozzarella: true, sauce: "#E05A7A" };
  const artFor = (key) => burgerSVG(ART[key] || ART.bigmatch);
  const artDiv = (key) => `<div class="burger-art">${artFor(key)}</div>`;

  /* <img data-fallback="burger:key"> → swap to art if the file is missing */
  function wireImgFallbacks(root = document) {
    root.querySelectorAll("img[data-fallback]").forEach((img) => {
      const swap = () => {
        const fb = img.dataset.fallback;
        if (fb === "logo") { img.replaceWith(Object.assign(document.createElement("span"), { className: "logo-img", innerHTML: burgerSVG(ART.bigmatch) })); return; }
        img.outerHTML = artDiv(fb.split(":")[1]);
      };
      if (img.complete && img.naturalWidth === 0) swap(); else img.addEventListener("error", swap, { once: true });
    });
  }
  document.querySelectorAll("[data-burger]").forEach((el) => (el.innerHTML = artFor(el.dataset.burger)));

  /* ---------------- Media existence check ---------------- */
  const exists = new Map();
  function has(path) {
    if (!exists.has(path)) exists.set(path, fetch(path, { method: "HEAD" }).then((r) => r.ok && !(r.headers.get("content-type") || "").includes("text/html")).catch(() => false));
    return exists.get(path);
  }

  /* ---------------- Hero video ---------------- */
  const hero = document.querySelector(".hero");
  const heroVid = hero.querySelector("video");
  has("/media/bigmatch.mp4").then((ok) => { if (!ok) hero.classList.add("no-media"); });
  heroVid.addEventListener("error", () => hero.classList.add("no-media"), true);

  /* ---------------- Menu ---------------- */
  const menuEl = document.querySelector("[data-menu]");
  menuEl.innerHTML = MENU.map((m) => `
    <article class="menu-card reveal${m.feature ? " feature-card" : ""}" id="burger-${m.id}">
      <div class="mc-media">${m.media ? `<img src="/media/${m.media}.jpg" alt="${m.name}" loading="lazy" data-fallback="burger:${m.id}" />` : artDiv(m.id)}</div>
      <div class="mc-tags">${m.tags.map((t, i) => `<span class="tag${i ? "" : " red"}">${t}</span>`).join("")}</div>
      <div class="mc-body">
        <h3>${m.name}</h3>
        <p>${m.desc}</p>
        <div class="mc-actions">
          <a class="btn btn-yellow" href="${wa(`¡Hola Burger Match! Quiero pedir una ${m.name} 🍔`)}" target="_blank" rel="noopener">Pedir por WhatsApp</a>
        </div>
      </div>
    </article>`).join("");

  /* ---------------- Reels ---------------- */
  const reelsEl = document.querySelector("[data-reels]");
  reelsEl.innerHTML = REELS.map((r, i) => `
    <button type="button" class="reel" data-reel="${i}" aria-label="Ver video: ${r.title}">
      <img src="/media/${r.media}.jpg" alt="" loading="lazy" data-fallback="burger:${r.media.split("-")[0]}" />
      <video muted loop playsinline preload="none" data-src="/media/${r.media}.mp4"></video>
      <span class="reel-play" aria-hidden="true">▶</span>
      <span class="reel-meta"><b>${r.title}</b><span>${r.cap}</span></span>
    </button>`).join("");
  reelsEl.querySelectorAll(".reel").forEach((el) => {
    const v = el.querySelector("video");
    el.addEventListener("pointerenter", async () => {
      if (matchMedia("(hover: none)").matches) return;
      if (!v.src) { if (!(await has(v.dataset.src))) return; v.src = v.dataset.src; }
      v.play().then(() => el.classList.add("playing")).catch(() => {});
    });
    el.addEventListener("pointerleave", () => { v.pause(); el.classList.remove("playing"); });
    el.addEventListener("click", () => openReel(REELS[el.dataset.reel]));
  });

  /* ---------------- Lightbox ---------------- */
  const lb = document.querySelector("[data-lightbox]");
  const lbVid = lb.querySelector("video");
  async function openReel(r) {
    const src = `/media/${r.media}.mp4`;
    if (!(await has(src))) { window.open("https://www.instagram.com/burgermatch_bo/", "_blank", "noopener"); return; }
    lbVid.src = src; lbVid.poster = `/media/${r.media}.jpg`;
    lb.querySelector("[data-lb-caption]").textContent = r.cap;
    lb.hidden = false; lbVid.play().catch(() => {});
    lb.querySelector("[data-lb-close]").focus();
  }
  function closeReel() { lbVid.pause(); lbVid.removeAttribute("src"); lbVid.load(); lb.hidden = true; }
  lb.addEventListener("click", (e) => { if (e.target === lb || e.target.closest("[data-lb-close]")) closeReel(); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !lb.hidden) closeReel(); });
  document.querySelectorAll("[data-play-reel]").forEach((b) => b.addEventListener("click", () => openReel(REELS.find((r) => r.media === b.dataset.playReel))));

  /* ---------------- Story phone video ---------------- */
  document.querySelectorAll("[data-autoplay-visible]").forEach(async (v) => {
    const src = v.querySelector("source")?.src;
    const phone = v.closest(".phone");
    if (!src || !(await has(new URL(src).pathname))) { phone?.classList.add("no-media"); return; }
    new IntersectionObserver(([en]) => (en.isIntersecting ? v.play().catch(() => {}) : v.pause()), { threshold: .4 }).observe(v);
  });

  /* ---------------- Branches + live open status (Bolivia, UTC-4) ---------------- */
  function boliviaHour() {
    const now = new Date();
    const h = (now.getUTCHours() - 4 + 24) % 24;
    return h + now.getUTCMinutes() / 60;
  }
  const isOpen = (b, h = boliviaHour()) => h >= b.open && h < b.close;
  const fmtH = (h) => `${h > 12 ? h - 12 : h} ${h >= 12 ? "pm" : "am"}`;
  function renderBranches() {
    document.querySelector("[data-branches]").innerHTML = BRANCHES.map((b) => {
      const open = isOpen(b);
      return `<article class="branch reveal in${b.star ? " star" : ""}${open ? "" : " closed"}">
        <span class="status"><span class="dot-live"></span>${open ? "Abierto ahora" : `Abre a las ${fmtH(b.open)}`}</span>
        <h3>${b.name}</h3>
        <p class="hrs">${fmtH(b.open)} – ${fmtH(b.close)}<small>${b.note}</small></p>
        <a class="btn btn-outline btn-sm" href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(b.maps)}" target="_blank" rel="noopener">Cómo llegar</a>
      </article>`;
    }).join("");
    const anyOpen = BRANCHES.some((b) => isOpen(b));
    const pill = document.querySelector("[data-open-status]");
    pill.classList.toggle("closed", !anyOpen);
    pill.querySelector("b").textContent = anyOpen ? "Abierto ahora" : "Abrimos 11 am";
  }
  renderBranches();
  setInterval(renderBranches, 60_000);

  /* ---------------- IG wall ---------------- */
  document.querySelector("[data-ig-grid]").innerHTML = IG_GRID.map((k) => `<div><img src="/media/${k}.jpg" alt="" loading="lazy" data-fallback="burger:${k.split("-")[0]}" /></div>`).join("");

  /* ---------------- Reveal + counters ---------------- */
  wireImgFallbacks();
  const io = new IntersectionObserver((entries) => entries.forEach((en) => {
    if (!en.isIntersecting) return;
    en.target.classList.add("in");
    const c = en.target.querySelector("[data-count]");
    if (c && !c.dataset.done) {
      c.dataset.done = 1;
      const end = Number(c.dataset.count), suf = c.dataset.suffix || "", t0 = performance.now();
      const tick = (t) => { const p = Math.min((t - t0) / 1400, 1), v = Math.round(end * (1 - (1 - p) ** 3)); c.textContent = v.toLocaleString("es-BO") + (p === 1 ? suf : ""); if (p < 1) requestAnimationFrame(tick); };
      requestAnimationFrame(tick);
    }
    io.unobserve(en.target);
  }), { threshold: .15 });
  document.querySelectorAll(".reveal").forEach((el) => io.observe(el));

  /* ---------------- Mobile nav ---------------- */
  const toggle = document.querySelector(".menu-toggle");
  const mnav = document.getElementById("mobile-nav");
  toggle.addEventListener("click", () => { const o = toggle.getAttribute("aria-expanded") !== "true"; toggle.setAttribute("aria-expanded", String(o)); mnav.hidden = !o; });
  mnav.addEventListener("click", (e) => { if (e.target.closest("a,button")) { toggle.setAttribute("aria-expanded", "false"); mnav.hidden = true; } });

  /* ---------------- Toast ---------------- */
  const toastEl = document.querySelector("[data-toast]");
  let tt;
  const toast = (m) => { toastEl.textContent = m; toastEl.classList.add("show"); clearTimeout(tt); tt = setTimeout(() => toastEl.classList.remove("show"), 2400); };

  document.querySelector("[data-year]").textContent = new Date().getFullYear();

  // Public API for the receptionist
  window.BM = { MENU, BRANCHES, WHATSAPP, wa, isOpen, boliviaHour, toast };
})();
