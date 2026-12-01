/* Burger Match · motion layer: Lenis smooth scroll + GSAP/ScrollTrigger choreography,
   3D tilt cards, magnetic buttons, split-text headings, marquee, pinned gallery.
   Loaded with `defer` after app.js. Does nothing under prefers-reduced-motion
   or if the CDN libraries fail to load (the page stays fully usable). */
(function () {
  "use strict";
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const fine = matchMedia("(hover: hover) and (pointer: fine)").matches;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  if (reduced || !window.gsap || !window.ScrollTrigger) return;

  const { gsap, ScrollTrigger } = window;
  gsap.registerPlugin(ScrollTrigger);
  document.documentElement.classList.add("has-motion");

  /* ---------------- Lenis smooth scroll ---------------- */
  let lenis = null;
  if (window.Lenis) {
    lenis = new window.Lenis({ duration: 1.15, easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)), smoothWheel: true });
    lenis.on("scroll", ScrollTrigger.update);
    gsap.ticker.add((t) => lenis.raf(t * 1000));
    gsap.ticker.lagSmoothing(0);
    window.__bmLenis = lenis;
    // in-page anchors glide; the fixed header is ~90px tall
    document.addEventListener("click", (e) => {
      const a = e.target.closest('a[href^="#"]');
      if (!a || a.getAttribute("href").length < 2) return;
      const t = document.getElementById(a.getAttribute("href").slice(1));
      if (!t) return;
      e.preventDefault();
      lenis.scrollTo(t, { offset: -90 });
    });
    // panels with their own scroll (cart drawer, chat, phone menu, rails) keep native wheel scrolling
    $$(".drawer, .chat, #chatlog, [data-mnav], .rail, .limited__track").forEach((el) => el.setAttribute("data-lenis-prevent", ""));
  }

  /* ---------------- scroll progress ---------------- */
  gsap.to(".progress span", { scaleX: 1, ease: "none", scrollTrigger: { start: 0, end: "max", scrub: 0.3 } });

  /* ---------------- split headings ---------------- */
  function split(el) {
    if (el.dataset.split) return;
    el.dataset.split = "1";
    const walk = (node, out) => {
      node.childNodes.forEach((n) => {
        if (n.nodeType === 3) n.textContent.split(/(\s+)/).forEach((w) => out.push(w.trim() ? { w, cls: null } : { sp: true }));
        else if (n.nodeName === "BR") out.push({ br: true });
        else { const sub = []; walk(n, sub); sub.forEach((s) => out.push(s.w ? { ...s, cls: s.cls || n.className || "hl" } : s)); }
      });
      return out;
    };
    const parts = walk(el, []);
    el.setAttribute("aria-label", el.textContent.replace(/\s+/g, " ").trim());
    el.innerHTML = parts.map((p) => (p.br ? "<br>" : p.sp ? " " : `<span class="split-line" aria-hidden="true"><span class="split-word${p.cls ? " " + p.cls : ""}">${p.w.replace(/</g, "&lt;")}</span></span>`)).join("");
    el.querySelectorAll(".split-line").forEach((l) => (l.style.display = "inline-block"));
  }
  $$("section .display").forEach((h) => {
    split(h);
    gsap.from(h.querySelectorAll(".split-word"), {
      yPercent: 115, rotate: 4, opacity: 0, duration: 1, ease: "expo.out", stagger: 0.06,
      scrollTrigger: { trigger: h, start: "top 85%", once: true },
    });
  });

  /* ---------------- section reveals (batched, staggered) ---------------- */
  // the CSS/IntersectionObserver .reveal still works; GSAP adds depth on the card grids
  const batch = (sel, vars) => ScrollTrigger.batch(sel, { start: "top 88%", once: true, onEnter: (els) => gsap.fromTo(els, vars.from, { ...vars.to, stagger: 0.09, overwrite: true }) });
  batch(".combo, .feat, .bcard", { from: { y: 80, rotateX: -18, opacity: 0, transformPerspective: 900 }, to: { y: 0, rotateX: 0, opacity: 1, duration: 1.1, ease: "power4.out" } });
  batch(".feed .tile", { from: { y: 60, scale: 0.9, opacity: 0, clipPath: "inset(30% 0 0 0 round 18px)" }, to: { y: 0, scale: 1, opacity: 1, clipPath: "inset(0% 0 0 0 round 18px)", duration: 1, ease: "power3.out" } });
  batch(".reel", { from: { y: 90, rotate: 6, opacity: 0 }, to: { y: 0, rotate: 0, opacity: 1, duration: 1.1, ease: "power3.out" } });
  batch(".mitem, .addon, .coin", { from: { y: 40, opacity: 0 }, to: { y: 0, opacity: 1, duration: 0.8, ease: "power3.out" } });

  /* ---------------- parallax ---------------- */
  gsap.utils.toArray(".story__media").forEach((el) => gsap.fromTo(el, { yPercent: 12, rotate: -3 }, { yPercent: -8, rotate: 2, ease: "none", scrollTrigger: { trigger: el, scrub: true } }));
  gsap.utils.toArray(".spot__price, .bigprice").forEach((el) => gsap.from(el, { scale: 0.6, opacity: 0, ease: "back.out(2)", duration: 1, scrollTrigger: { trigger: el, start: "top 85%", once: true } }));
  $$(".feed .tile").forEach((t, i) => gsap.to(t, { yPercent: i % 2 ? -10 : 6, ease: "none", scrollTrigger: { trigger: ".feed", scrub: true } }));

  // spotlight: the reel card turns in 3D as it crosses the screen
  if ($(".spotvid")) {
    gsap.fromTo(".spotvid", { rotateY: -28, rotateZ: -10, scale: 0.85 }, { rotateY: 16, rotateZ: 3, scale: 1, ease: "none", transformPerspective: 1000, scrollTrigger: { trigger: "#destacada", start: "top bottom", end: "bottom top", scrub: 1 } });
    gsap.fromTo(".spot__chip--a", { y: 60 }, { y: -60, ease: "none", scrollTrigger: { trigger: "#destacada", scrub: 1 } });
    gsap.fromTo(".spot__chip--b", { y: -40 }, { y: 70, ease: "none", scrollTrigger: { trigger: "#destacada", scrub: 1 } });
  }

  // hero: copy drifts up and fades as you leave, banner media sinks slower
  gsap.to(".hero .slide__inner", { yPercent: 18, opacity: 0.15, ease: "none", scrollTrigger: { trigger: ".hero", start: "top top", end: "bottom top", scrub: true } });

  /* ---------------- marquee: endless, speeds up and skews with scroll velocity ---------------- */
  const track = $("[data-marquee]");
  if (track) {
    track.innerHTML += track.innerHTML; // two copies for a seamless loop
    let x = 0, dir = -1, vel = 0;
    const half = () => track.scrollWidth / 2;
    gsap.ticker.add(() => {
      x += dir * (1.1 + Math.min(Math.abs(vel) / 220, 9));
      const h = half(); if (x <= -h) x += h; if (x > 0) x -= h;
      gsap.set(track, { x, skewX: gsap.utils.clamp(-12, 12, -vel / 120) });
      vel *= 0.9;
    });
    ScrollTrigger.create({ onUpdate: (s) => { vel = s.getVelocity(); dir = s.direction === 1 ? -1 : 1; } });
  }

  /* ---------------- limited editions: pinned horizontal scroll (desktop) ---------------- */
  const htrack = $("[data-htrack]");
  ScrollTrigger.matchMedia({
    "(min-width: 861px)": () => {
      if (!htrack) return;
      const dist = () => Math.max(0, htrack.scrollWidth - innerWidth + 40);
      const tw = gsap.to(htrack, { x: () => -dist(), ease: "none", scrollTrigger: { trigger: ".limited__pin", pin: true, start: "top top", end: () => "+=" + dist(), scrub: 1, invalidateOnRefresh: true } });
      $$(".lcard img", htrack).forEach((img) => gsap.fromTo(img, { xPercent: -6 }, { xPercent: 6, ease: "none", scrollTrigger: { trigger: img.parentNode, containerAnimation: tw, start: "left right", end: "right left", scrub: true } }));
      return () => tw.kill();
    },
  });

  /* ---------------- 3D tilt with glare ---------------- */
  function tilt(el, max = 10) {
    if (el.dataset.tiltOn) return;
    el.dataset.tiltOn = "1";
    if (getComputedStyle(el).position === "static") el.style.position = "relative";
    const glare = document.createElement("span"); glare.className = "tilt-glare"; el.appendChild(glare);
    const rx = gsap.quickTo(el, "rotationX", { duration: 0.6, ease: "power3" });
    const ry = gsap.quickTo(el, "rotationY", { duration: 0.6, ease: "power3" });
    gsap.set(el, { transformPerspective: 900 });
    el.addEventListener("pointermove", (e) => {
      const r = el.getBoundingClientRect(), px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height;
      ry((px - 0.5) * max * 2); rx((0.5 - py) * max * 2);
      el.style.setProperty("--gx", px * 100 + "%"); el.style.setProperty("--gy", py * 100 + "%");
    });
    el.addEventListener("pointerleave", () => { rx(0); ry(0); });
  }
  const tiltAll = () => { if (fine) $$("[data-tilt], .combo, .feat, .reel, .tile, .bcard, .lcard").forEach((el) => tilt(el, el.classList.contains("tile") ? 7 : 10)); };
  tiltAll();

  /* ---------------- magnetic buttons ---------------- */
  function magnet(el) {
    if (el.dataset.mag) return; el.dataset.mag = "1";
    const mx = gsap.quickTo(el, "x", { duration: 0.5, ease: "power3" }), my = gsap.quickTo(el, "y", { duration: 0.5, ease: "power3" });
    el.addEventListener("pointermove", (e) => { const r = el.getBoundingClientRect(); mx((e.clientX - r.left - r.width / 2) * 0.28); my((e.clientY - r.top - r.height / 2) * 0.35); });
    el.addEventListener("pointerleave", () => { mx(0); my(0); });
  }
  const magAll = () => { if (fine) $$(".btn--lg, .btn--accent, .icobtn, .arrow").forEach(magnet); };
  magAll();

  /* ---------------- cursor follower ---------------- */
  const cur = $(".cursor");
  if (fine && cur) {
    const cx = gsap.quickTo(cur, "x", { duration: 0.35, ease: "power3" }), cy = gsap.quickTo(cur, "y", { duration: 0.35, ease: "power3" });
    addEventListener("pointermove", (e) => { cx(e.clientX); cy(e.clientY); }, { passive: true });
    document.addEventListener("pointerover", (e) => cur.classList.toggle("is-hover", !!e.target.closest("a, button, [data-tilt], .reel, .tile, .lcard")));
  }

  /* ---------------- hero: price counts up and media follows the pointer ---------------- */
  const countUp = (slide) => {
    const n = slide && $(".price__num", slide); if (!n) return;
    const to = +n.dataset.v || +n.textContent; n.dataset.v = to;
    const o = { v: Math.round(to * 0.55) };
    gsap.to(o, { v: to, duration: 1.1, ease: "power3.out", onUpdate: () => (n.textContent = Math.round(o.v)) });
  };
  countUp($(".slide.is-active"));
  $$(".slide").forEach((s) => new MutationObserver(() => s.classList.contains("is-active") && !s.dataset.counting && (s.dataset.counting = 1, countUp(s), setTimeout(() => delete s.dataset.counting, 1200))).observe(s, { attributes: true, attributeFilter: ["class"] }));
  const hero = $(".hero");
  if (hero && fine) {
    hero.addEventListener("pointermove", (e) => {
      const px = e.clientX / innerWidth - 0.5, py = e.clientY / innerHeight - 0.5;
      gsap.to(".slide.is-active .slide__media", { x: px * 30, y: py * 20, rotateY: px * 8, rotateX: -py * 6, transformPerspective: 1000, duration: 1, ease: "power3.out" });
    });
    hero.addEventListener("pointerleave", () => gsap.to(".slide__media", { x: 0, y: 0, rotateX: 0, rotateY: 0, duration: 1 }));
  }

  /* ---------------- content rendered later (menu tabs, branch cards, chat) ---------------- */
  new MutationObserver(() => { tiltAll(); magAll(); }).observe(document.getElementById("main") || document.body, { childList: true, subtree: true });

  // images/videos change heights after load → recompute trigger positions
  addEventListener("load", () => ScrollTrigger.refresh());
  setTimeout(() => ScrollTrigger.refresh(), 1500);
})();
