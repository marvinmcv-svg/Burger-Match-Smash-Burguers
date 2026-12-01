/* Burger Match · all site content + catalog().
   Shared by the website (window.BM), the assistant's tools and the DB seed (module.exports).
   Every fact has its source next to it. Sources:
   [PY]  PedidosYa listing, BM Equipetrol (menu, descriptions, prices):
         https://www.pedidosya.com.bo/restaurantes/santa-cruz-de-la-sierra/burger-match--equipetrol-7c2c6364-a718-403c-aaf2-59c7e39598cf-menu
   [MD]  TikTok @burgermatch.bo, 2026-05-18 (Menú MedioDía, horario continuo Equipetrol):
         https://www.tiktok.com/@burgermatch.bo/video/7641250757315988744
   [IG]  Instagram bio @burgermatch_bo (branches, "Dine-In, Delivery & Pick up", Lunes a Lunes, WhatsApp):
         https://www.instagram.com/burgermatch_bo/
   [BAG] Big Bag launch, "Good Deal Department": https://www.instagram.com/p/DfsFRgipV7m/
   [MVD] Montevideo Burger Show: https://www.instagram.com/p/DfhjNQABxf2/
   [BW]  Burger Week Bolivia (Oct 2026): https://www.instagram.com/p/DenCuUoI65u/
   [TBMC] The Burger Matchers Club: https://www.instagram.com/p/DcmctuNh8OA/
   [MEL] Melosa (TBMC members): https://www.instagram.com/p/DdRvx8to2Gg/
   [OSO] HamburgOSA collab (past): https://www.instagram.com/reel/DfDhKFZvWcO/
   [BTS] "Nuestra producción rota cada 3 días": https://www.instagram.com/p/DcZfBCCvOfE/
   NOTE: [PY] prices are the delivery-app prices; the owner should confirm in-store prices. */
(function (root, factory) {
  const BM = factory();
  if (typeof module === "object" && module.exports) module.exports = BM;
  else root.BM = BM;
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  const BM = {
    config: {
      brand: "Burger Match",
      slug: "burgermatch",
      callCenter: "59177616377", // [IG] WhatsApp 776-16377
      instagram: "https://www.instagram.com/burgermatch_bo/",
      tiktok: "https://www.tiktok.com/@burgermatch.bo",
      pedidosya: "https://www.pedidosya.com.bo/restaurantes/santa-cruz-de-la-sierra/burger-match--equipetrol-7c2c6364-a718-403c-aaf2-59c7e39598cf-menu",
      timezone: "America/La_Paz",
      currency: "Bs",
      locale: "es-BO",
      phonePrefix: "591",
      phoneDigits: 8,
      city: "Santa Cruz de la Sierra",
    },

    base: "pan de hamburguesa y medallón smash de 120 g", // [PY] every burger: "Medallón de 120 gr"
    sizes: { simple: "Simple · 1 medallón de 120 g", doble: "Doble · 2 medallones de 120 g" }, // [PY]

    // [PY] Hamburguesas Simples / Dobles. pair = the same burger in the other size.
    menu: [
      { id: "simples", name: "Simples", size: "simple", items: [
        { id: "cheese-s", name: "Cheese Burger", price: 50, desc: "Medallón de 120 g, cheddar y salsa Match.", top: true, pair: "cheese-d" },
        { id: "bacon-s", name: "Bacon Cheese Burger", price: 57, desc: "Medallón de 120 g, cheddar, bacon y salsa Match.", top: true, pair: "bacon-d" },
        { id: "americana-s", name: "Americana", price: 57, desc: "Medallón de 120 g, cheddar, lechuga, tomate y salsa Match.", top: true, pair: "americana-d" },
        { id: "munchies-s", name: "Munchies", price: 61, desc: "Medallón de 120 g, cheddar, bacon, cebolla crispy, salsa Match y salsa Smoke.", top: true, pair: "munchies-d" },
        { id: "bomba-s", name: "La Bomba", price: 64, desc: "Medallón de 120 g, cheddar, bacon, cebolla crispy, lechuga, tomate, salsa Match y salsa Smoke.", pair: "bomba-d" },
        { id: "cuarto-s", name: "1/4 de Libra", price: 57, desc: "Medallón de 120 g, cheddar, cebolla picada, pepinillos, mostaza y ketchup.", pair: "cuarto-d" },
        { id: "mdf-s", name: "MDF#CKER", price: 64, desc: "Medallón de 120 g, cheddar, bacon, aros de cebolla y salsa Barbacoa, regular o picante (nivel medio).", hotSauce: true, pair: "mdf-d" },
        { id: "eggs-s", name: "Eggsplosion", price: 61, desc: "Medallón de 120 g, cheddar, bacon, huevo poché, cebollita verde, salsa Eggsplosion y pimienta molida.", pair: "eggs-d" },
        { id: "honey-s", name: "Hey Honey", price: 61, desc: "Medallón de 120 g, cheddar, bacon, miel y pimienta molida.", pair: "honey-d" },
        { id: "valverde-s", name: "Valverde Jr.", price: 54, desc: "Medallón de 120 g, cheddar, jalapeños y salsa Valverde (picante medio).", hotSauce: true, pair: "valverde-d" },
      ] },
      { id: "dobles", name: "Dobles", size: "doble", items: [
        { id: "bigmatch", name: "Big Match", price: 74, desc: "Doble medallón de 120 g, cheddar, lechuga, pepinillos, cebolla picada y salsa Big Match.", star: true },
        { id: "cheese-d", name: "Cheese Burger", price: 60, desc: "Doble medallón de 120 g, cheddar y salsa Match.", top: true, pair: "cheese-s" },
        { id: "bacon-d", name: "Bacon Cheese Burger", price: 67, desc: "Doble medallón de 120 g, cheddar, bacon y salsa Match.", top: true, pair: "bacon-s" },
        { id: "americana-d", name: "Americana", price: 67, desc: "Doble medallón de 120 g, cheddar, lechuga, tomate y salsa Match.", top: true, pair: "americana-s" },
        { id: "munchies-d", name: "Munchies", price: 71, desc: "Doble medallón de 120 g, cheddar, bacon, cebolla crispy, salsa Match y salsa Smoke.", top: true, pair: "munchies-s" },
        { id: "bomba-d", name: "La Bomba", price: 74, desc: "Doble medallón de 120 g, cheddar, bacon, cebolla crispy, lechuga, tomate, salsa Match y salsa Smoke.", pair: "bomba-s" },
        { id: "cuarto-d", name: "1/4 de Libra", price: 67, desc: "Doble medallón de 120 g, cheddar, cebolla picada, pepinillos, mostaza y ketchup.", pair: "cuarto-s" },
        { id: "mdf-d", name: "MDF#CKER", price: 74, desc: "Doble medallón de 120 g, cheddar, bacon, aros de cebolla y salsa Barbacoa, regular o picante (nivel medio).", hotSauce: true, pair: "mdf-s" },
        { id: "eggs-d", name: "Eggsplosion", price: 71, desc: "Doble medallón de 120 g, cheddar, bacon, huevo poché, cebollita verde, salsa Eggsplosion y pimienta molida.", pair: "eggs-s" },
        { id: "honey-d", name: "Hey Honey", price: 71, desc: "Doble medallón de 120 g, cheddar, bacon, miel y pimienta molida.", pair: "honey-s" },
        { id: "valverde-d", name: "Valverde Jr.", price: 64, desc: "Doble medallón de 120 g, cheddar, jalapeños y salsa Valverde (picante medio).", hotSauce: true, pair: "valverde-s" },
      ] },
      { id: "chicken", name: "Chicken Series", items: [ // [PY]
        { id: "honeychick", name: "Honey Chick", price: 52, desc: "Sándwich con tres piezas de chicken tenders, cheddar, bacon, pepinillos y salsa Miel Mostaza." },
        { id: "tenders", name: "Chicken Tenders", price: 54, desc: "5 piezas de chicken tenders con una porción de papas regular." },
      ] },
    ],

    // [PY] Acompañamientos, Postres, Bebidas
    addons: [
      { id: "sides", name: "Acompañamientos", kind: "side", items: [
        { id: "papas", name: "Porción de papas", price: 17, desc: "Porción regular / personal." },
        { id: "aros", name: "Aros de cebolla", price: 28, desc: "Porción de 8 unidades / personal." },
      ] },
      { id: "desserts", name: "Postres", kind: "dessert", items: [
        { id: "applepie", name: "Apple Pie", price: 21, desc: "Masa de hojaldre rellena con jalea de canela y pedacitos de manzana." },
      ] },
    ],
    drinks: [ // [PY] all "presentación personal, botella no retornable"
      { id: "pepsi", name: "Pepsi 500 ml", price: 13 },
      { id: "pepsiblack", name: "Pepsi Black 500 ml", price: 13 },
      { id: "guarana", name: "Guaraná Antártica 500 ml", price: 13 },
      { id: "coca", name: "Coca Cola 500 ml", price: 13 },
      { id: "sprite", name: "Sprite 500 ml", price: 13 },
      { id: "vital", name: "Agua Vital 600 ml", price: 13 },
    ],

    // [MD] Daily lunch promo, only BM Equipetrol, 11:00–17:00, burger + "gaseosa chiki".
    midday: {
      name: "Menú MedioDía", branch: "equipetrol", from: "11:00", to: "17:00",
      simple: 49, doble: 59,
      burgers: ["bacon", "americana", "cuarto", "honeychick", "munchies", "eggs"], // Honey Chick has no doble
      desc: "Tu burger en combo con gaseosa chiki a precio especial (!!!). Todos los días de 11 a 17, solo en BM Equipetrol.",
    },
    weekly: [], // no day-of-week promos found in their posts

    combos: [
      { id: "bigbag", name: "Big Bag", price: 129, img: "assets/img/combo-bigbag.webp", // [BAG] slide 2 "x129 Bs." (PedidosYa lists 164 on delivery)
        note: "Las clásicas, todas juntas: una Cheese Burger, una Bacon Cheese Burger y una Americana, todas simples.",
        parts: ["cheese-s", "bacon-s", "americana-s"], star: true, tag: "Good Deal" },
      { id: "hambre", name: "Combo Hambre", price: 111, // [PY]
        note: "Para compartir… ¿o no? Una Bacon Cheese Burger simple, 5 piezas de Chicken Tenders y una porción de papas regular.",
        parts: ["bacon-s", "tenders", "papas"], tag: "Para compartir" },
    ],

    special: null, // Melosa is only for TBMC members [MEL]; not orderable on the site
    partner: null, // HamburgOSA with OSO ended 1 Nov [OSO]

    featured: [
      { ref: "bigmatch", name: "Big Match", tag: "La de la casa", desc: "La que le da nombre a la casa: doble medallón, cheddar, lechuga, pepinillos, cebolla y salsa Big Match." },
      { ref: "munchies-d", name: "Munchies", tag: "Más vendido", desc: "Bacon, cebolla crispy y doble salsa: Match y Smoke." },
      { ref: "mdf-d", name: "MDF#CKER", tag: "Con carácter", desc: "Aros de cebolla y Barbacoa regular o picante. Para los que no se andan con vueltas." },
    ],

    // [IG] bio lists the 4 branches; hours from [IG]/[MD]. Branch WhatsApps not public → call centre.
    branches: [
      { id: "equipetrol", name: "BM Equipetrol", open: "11:00", close: "23:00", whatsapp: "59177616377", note: "Horario continuo" },
      { id: "beni", name: "BM Beni", open: "18:00", close: "23:00", whatsapp: "59177616377",
        address: "Km 8,5 carretera al Norte, entrada a Las Praderas, conjunto de locales comerciales, puesto Nº 5" },
      { id: "radial19", name: "BM Radial 19", open: "18:00", close: "23:00", whatsapp: "59177616377" },
      { id: "chonta", name: "BM La Chonta", open: "18:00", close: "23:00", whatsapp: "59177616377" },
    ],

    facts: [
      "Burger Match hace smash burgers en Santa Cruz de la Sierra, Bolivia. Instagram @burgermatch_bo, TikTok @burgermatch.bo.",
      "Atendemos Dine-In, Delivery y Pick up, de lunes a lunes, en las 4 sucursales.",
      "BM Equipetrol abre en horario continuo de 11:00 a 23:00; BM Beni, BM Radial 19 y BM La Chonta de 18:00 a 23:00.",
      "Menú MedioDía: todos los días de 11:00 a 17:00, solo en BM Equipetrol, combo simple 49 Bs o doble 59 Bs con gaseosa chiki. Burgers habilitadas: Bacon Cheese Burger, Americana, 1/4 de Libra, Honey Chick, Munchies y Eggsplosion.",
      "Las promos de la web no aplican en PedidosYa.",
      "Todas las burgers llevan medallón smash de 120 g; las dobles llevan dos.",
      "La Melosa (mozzarella, mermelada de tocino y mayo japonesa) es para los miembros de The Burger Matchers Club.",
      "Para entrar a The Burger Matchers Club: subí un video comiendo tu burger favorita de BM a TikTok o Instagram etiquetando a @burgermatch_bo y esperá a ser seleccionado.",
      "Burger Match representó a Bolivia en el Montevideo Burger Show con la Salty Pie (14 de noviembre de 2026).",
      "No hay información de alérgenos publicada: consultá siempre en la sucursal.",
    ],

    story: {
      eyebrow: "Nuestra historia",
      title: "Smash, cheddar y cero vueltas.",
      paragraphs: [
        "Somos Burger Match: smash burgers hechas al momento en Santa Cruz, con medallones de 120 g aplastados en la plancha hasta que la costra cruje. Cuatro sucursales, de lunes a lunes.",
        "Nuestra producción rota cada 3 días porque se nos acaba (!!!). Este año llevamos la Salty Pie a representar a Bolivia en el Montevideo Burger Show y armamos The Burger Matchers Club para los que prueban todo primero.",
      ],
      timeline: [
        { year: "Oct 2026", text: "Burger Week Bolivia con la Salty Pie y La Champi." },
        { year: "Nov 2026", text: "Representamos a Bolivia en el Montevideo Burger Show 🇺🇾." },
        { year: "2026", text: "Nace The Burger Matchers Club y la Big Bag del Good Deal Department." },
      ],
    },

    club: {
      title: "The Burger Matchers Club",
      steps: [
        "Grabá un video comiendo tu burger favorita de BM.",
        "Subilo a TikTok o Instagram etiquetando a @burgermatch_bo.",
        "Esperá a ser seleccionado: los miembros prueban primero las burgers nuevas y reciben merch exclusiva.",
      ],
      url: "https://www.instagram.com/p/DcmctuNh8OA/",
    },

    // Instagram reels and posts, downloaded into assets/ (see README "Fotos y videos").
    reels: [
      { src: "assets/video/bigmatch", caption: "Big Match · te dejo un plan para tu finde", url: "https://www.instagram.com/p/DgOONFDPevg/" },
      { src: "assets/video/bigbag", caption: "What's in my Big Bag?", url: "https://www.instagram.com/p/Df3InxzvRgw/" },
      { src: "assets/video/classics", caption: "Good Deal Department", url: "https://www.instagram.com/p/DfqQLbqPJfo/" },
      { src: "assets/video/burgershow", caption: "Bolivia se mete en el Burger Show 🇺🇾", url: "https://www.instagram.com/p/DfhjNQABxf2/" },
      { src: "assets/video/tbmc", caption: "The Burger Matchers Club", url: "https://www.instagram.com/p/DcmctuNh8OA/" },
      { src: "assets/video/behind", caption: "Detrás de escena", url: "https://www.instagram.com/p/DcZfBCCvOfE/" },
    ],
    feed: [
      { img: "assets/img/feed-bigbag.webp", url: "https://www.instagram.com/p/DfsFRgipV7m/", alt: "Big Bag" },
      { img: "assets/img/feed-bigmatch.webp", url: "https://www.instagram.com/p/DgOONFDPevg/", alt: "Big Match" },
      { img: "assets/img/feed-burgershow.webp", url: "https://www.instagram.com/p/DfhjNQABxf2/", alt: "Montevideo Burger Show" },
      { img: "assets/img/feed-burgerweek.webp", url: "https://www.instagram.com/p/DenCuUoI65u/", alt: "Burger Week · Salty Pie" },
      { img: "assets/img/feed-cheese.webp", url: "https://www.instagram.com/p/DdaGXriI0A_/", alt: "Día de la Cheese Burger" },
      { img: "assets/img/feed-melosa.webp", url: "https://www.instagram.com/p/DdRvx8to2Gg/", alt: "La Melosa" },
      { img: "assets/img/feed-tbmc.webp", url: "https://www.instagram.com/p/DcmctuNh8OA/", alt: "The Burger Matchers Club" },
      { img: "assets/img/feed-behind.webp", url: "https://www.instagram.com/p/DcZfBCCvOfE/", alt: "Detrás de escena" },
    ],
  };

  BM.mainItems = () => BM.menu.flatMap((c) => c.items.map((i) => ({ ...i, cat: c.id, size: c.size })));

  /* id → { id, name, price, kind, cat, size, desc, ... } — the single source of truth for prices. */
  BM.catalog = () => {
    const out = {};
    const md = BM.midday;
    for (const it of BM.mainItems()) {
      out[it.id] = { id: it.id, name: it.size ? `${it.name} ${it.size === "doble" ? "Doble" : "Simple"}` : it.name,
        short: it.name, price: it.price, kind: "main", cat: it.cat, size: it.size || null, desc: it.desc,
        star: !!it.star, top: !!it.top, pair: it.pair || null };
    }
    for (const g of BM.addons) for (const it of g.items)
      out[it.id] = { id: it.id, name: it.name, short: it.name, price: it.price, kind: g.kind, cat: g.id, size: null, desc: it.desc };
    for (const d of BM.drinks)
      out[d.id] = { id: d.id, name: d.name, short: d.name, price: d.price, kind: "drink", cat: "drinks", size: null, desc: "Presentación personal." };
    for (const c of BM.combos)
      out[c.id] = { id: c.id, name: c.name, short: c.name, price: c.price, kind: "combo", cat: "combos", size: null, desc: c.note, parts: c.parts };
    for (const b of md.burgers) for (const size of ["s", "d"]) {
      const baseId = b === "honeychick" ? "honeychick" : `${b}-${size}`;
      if (b === "honeychick" && size === "d") continue;
      const base = out[baseId];
      const id = `md-${b}-${size}`;
      out[id] = { id, name: `MedioDía ${size === "d" ? "Doble" : "Simple"} · ${base.short}`, short: `MedioDía ${base.short}`,
        price: size === "d" ? md.doble : md.simple, kind: "promo", cat: "mediodia", size: size === "d" ? "doble" : "simple",
        desc: `${base.desc} + gaseosa chiki. Solo BM Equipetrol, 11:00–17:00.`, branch: md.branch, window: [md.from, md.to] };
    }
    return out;
  };

  return BM;
});
