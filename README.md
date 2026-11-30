# Burger Match 🍔

Website for [Burger Match](https://www.instagram.com/burgermatch_bo/), smash burgers in Santa Cruz de la Sierra, Bolivia.
Layout inspired by big fast-food brand sites (Wendy's), built around Burger Match's own Instagram content.

## What's on the page

- Full-screen video hero, scrolling marquee, animated stats
- Menu from real posts: Big Match, Salty Pie, La Champi, Melosa, Cheese Burger, Smoke Match, Big Bag. Each one has a "Pedir por WhatsApp" button
- Big Bag feature, **BM TV** reel wall (plays on hover, full-screen on tap), Montevideo Burger Show story + OSO collab
- The Burger Matchers Club (TBMC) section
- 4 branches with **live open/closed status** in Bolivia time (Equipetrol 11 am–11 pm, others 6–11 pm)
- **Mati, the AI receptionist**: see [RECEPTIONIST.md](RECEPTIONIST.md)

## Photos & videos

Drop files into `media/` using the names in [media/README.md](media/README.md). Anything missing shows an illustrated burger instead.

## Stack

Plain HTML/CSS/JS (no build step) + one Vercel serverless function (`api/chat.js`) using the Anthropic SDK.
Deployed on Vercel (project `burger-match-cookies`, auto-deploys on push). Set `ANTHROPIC_API_KEY` in the
Vercel project to turn on AI replies; without it the chat uses its built-in FAQ.

## Please review before promoting

- Descriptions of **Big Match** and **Smoke Match** are generic (no ingredient lists were in the posts). Edit `MENU` in `app.js` and `api/_prompt.js`.
- No prices are shown (none were posted). Add them to `MENU` if you want them on the site.
- Exact addresses are only known for BM Beni; map buttons search Google Maps by branch name.
- Colors and fonts are chosen to fit a smash burger brand; swap the tokens at the top of `styles.css` for your official brand colors/fonts.
