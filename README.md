# Burger Match 🍔

Website, AI ordering assistant (**Mati**), order database, public order tracking and staff backoffice for
[Burger Match](https://www.instagram.com/burgermatch_bo/), smash burgers in Santa Cruz de la Sierra, Bolivia.
The layout follows big fast-food chain sites (promo ticker, pill nav, full-width promo banners, "¿Dónde querés tu pedido?" box).

## Stack

- Static site, **no build step**: `index.html`, `css/styles.css`, `js/data.js` (all content + `catalog()`), `js/config.js`, `js/app.js`.
- Vercel serverless function `api/mati.js` (Claude or NVIDIA NIM) with deterministic tools in `api/_tools.js`.
- Supabase (Postgres + Auth + Realtime) for orders: `supabase/migrations/001–003`, seed generated from `data.js`.
- `/seguimiento/?t=<token>` public tracking page, `/admin` staff backoffice (ES modules, Supabase JS from a CDN).

## Features

- Promo ticker, sticky header with pill menu (goes single-row on scroll, recolours over light banners), phone menu.
- 5-banner promo carousel (Big Bag, Menú MedioDía, Big Match, Combo Hambre, La Bomba): autoplay, dots, swipe, keyboard, pauses on hover/focus/hidden tab/reduced motion.
- Order box with live branch status, promo rail, **Menú MedioDía** card (highlighted 11–17 h), menu tabs, add-ons, combos with honest savings, BM TV reels, 4-step **WhatsApp funnel** with a live phone mockup, branches with live open/closed (America/La_Paz), The Burger Matchers Club, story, Instagram links, footer dropdowns, cart drawer, mobile action bar.
- **Mi Pedido**: last 3 orders saved on the device ("lo de siempre").

## Mati (the assistant)

`POST /api/mati` streams NDJSON events: `text`, `cart`, `options`, `readback`, `location`, `order`, `track`, `handoff`, `state`, `error`.
The model only proposes tool calls; `api/_tools.js` computes every price, total, deal and opening hour from `js/data.js`.
The server places the order itself when the customer says "sí" to the read-back, and refuses any model attempt otherwise.
Voice mode uses the browser's Web Speech API (push-to-talk, hands-free, barge-in).

| Variable | Purpose |
|---|---|
| `ANTHROPIC_API_KEY` | Claude key. Without any key the chat shows "Mati se está preparando" |
| `MATI_NVIDIA_THINKING` | optional, `1` turns on Nemotron reasoning (slower); off by default |
| `MATI_MODEL` / `MATI_VOICE_MODEL` | optional (defaults `claude-sonnet-5-5` / `claude-haiku-5-5`) |
| `NVIDIA_API_KEY`, `MATI_NVIDIA_MODEL` | optional NVIDIA NIM provider (model must support tool calling) |
| `MATI_PROVIDER` | optional, forces `anthropic` or `nvidia` |
| `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` | optional server-side override of `js/config.js` |

Add them in Vercel → Project → Settings → Environment Variables, then redeploy.

**Teaching Mati new words:** unanswered searches are logged as `{"evt":"mati_miss",…}` in the function logs.
Add the word to `SYNONYMS` in `api/_tools.js` and a case to `tests/tools.test.js`.

## Backend (Supabase)

1. Create a project (São Paulo region is closest), then run `supabase/migrations/001_core_schema.sql`, `002_ops_security_rpcs.sql`, `003_rpcs.sql` and `supabase/seed.sql` in the SQL editor.
2. Create the owner in Authentication → Add user, then run the `insert into public.staff …` line at the end of `seed.sql` with that email.
3. Put the project URL and **publishable** key in `js/config.js` (safe to ship; row-level security limits it to `place_order` / `track_order`). Never use the service-role key.
4. Dashboard: Auth → turn **off** "Allow new users to sign up", turn **on** leaked-password protection. Run the security and performance advisors.

Rules enforced in the database: orders are priced from `menu_items` (client prices ignored), `client_ref` idempotency, sold-out and paused branches rejected,
Menú MedioDía only at BM Equipetrol 11:00–17:00, anti-abuse limits, role limits (kitchen can't dispatch, cashier can't cancel after cooking starts, managers see only their branch), audit log of price/status/staff changes.

**Keep prices in sync:** the site shows `js/data.js`, the DB charges `menu_items`. After a price change, edit both (or `npm run seed` and re-run `seed.sql`).

**Checks:** `npm test` runs the assistant's golden tests. `tests/db/run.sh` applies the migrations to a local Postgres 16 with a minimal Supabase stub and runs the RPC/RLS checks.

## WhatsApp

All branches currently route to the public line **776-16377** (`59177616377`). When each branch has its own number, set `whatsapp` per branch in `js/data.js` and in `/admin` → Sucursales.

## Photos & videos

All media is Burger Match's own, downloaded from @burgermatch_bo posts and reels (source post in `js/data.js` / `index.html` comments) and listed in `assets/media.json` (the page only requests listed files):

| File | Source post | Where it shows |
|---|---|---|
| `assets/hero/slide-bigbag.webp`, `assets/img/combo-bigbag.webp` | DfsFRgipV7m | hero banner 1, Big Bag combo card |
| `assets/hero/slide-cheese.webp` | DdaGXriI0A_ | hero banner 5 (Cheese Burger) |
| `assets/hero/bigmatch-hd.mp4` | DgOONFDPevg | hero banner 3 reel |
| `assets/video/{bigmatch,bigbag,classics,burgershow,tbmc,behind}.mp4` | see `reels` in data.js | BM TV, spotlight, story |
| `assets/img/feed-*.webp` | see `feed` in data.js | Instagram grid |
| `assets/img/{saltypie,champi,hamburgosa,melosa}.webp` | DenCuUoI65u, DfFhZLEIS_K, DdRvx8to2Gg | Ediciones limitadas (past specials, not orderable) |

Still without a photo: Menú MedioDía and Combo Hambre (typographic cards).

## Motion

`js/motion.js` + `css/motion.css`: Lenis smooth scroll, GSAP ScrollTrigger (split-text headings, staggered 3D card reveals, parallax, pinned horizontal "Ediciones limitadas" gallery, scroll-velocity marquee, 3D spotlight reel), pointer 3D tilt with glare, magnetic buttons, cursor follower, animated gradients. Libraries load from cdnjs/unpkg; everything is skipped under `prefers-reduced-motion` or if a CDN fails.

## Run locally

```bash
npm install
npm test
npx vercel dev
```

## Updating content

Everything (menu, prices, combos, promo, branches, hours, facts for Mati, story, reels) lives in `js/data.js`, with a source link per fact.
