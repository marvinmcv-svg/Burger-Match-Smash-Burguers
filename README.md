# Burger Match Cookies 🍪

Cookie storefront for [Burger Match](https://www.instagram.com/burgermatch_bo/) (Santa Cruz de la Sierra, Bolivia).
Bold, red, chunky-type layout in the spirit of big fast-food brand sites, with an original Burger Match identity.

## Features

- Hero carousel (auto-play, pause, swipe, reduced-motion aware)
- Menu with category filters; every cookie is a generated SVG illustration (no stock photos needed)
- **Match Box builder** — pick 4/6/12 and fill the box flavor by flavor (or "Sorprendeme")
- Cart drawer saved in the browser, delivery or pickup, **checkout straight to WhatsApp** with the full order
- Promos, Match Club sign-up (via WhatsApp), hours, location, socials
- **Mati, the AI receptionist** — see [RECEPTIONIST.md](RECEPTIONIST.md)

## Stack

Plain HTML/CSS/JS (no build step) + one Vercel serverless function (`api/chat.js`) using the Anthropic SDK.

## Run locally

```bash
npm install
npx vercel dev
```

(Opening `index.html` with any static server also works; the chat then uses its built-in FAQ.)

## Deploy

Deployed on Vercel. Set `ANTHROPIC_API_KEY` in the project's environment variables to turn on the AI replies.

## Before going live — please review

- Cookie flavors, descriptions and prices are **proposed launch values** — edit `PRODUCTS` in `app.js` and `CATALOG` in `api/_prompt.js`.
- Promos (Combo Match, Cookie Tuesday, Match Club) are suggestions; adjust or remove in `index.html` and `api/_prompt.js`.
- Hours, phone and Sucursal Norte address come from public Burger Match listings — confirm they're current.
