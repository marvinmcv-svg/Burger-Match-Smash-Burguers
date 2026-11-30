# Mati — AI Receptionist for Burger Match Cookies

Mati is the chat assistant on the cookie store (the 🍪 button, bottom-right). It answers customer
questions, recommends cookies, and puts "add to cart" buttons right in the conversation so the visitor
can go from question to WhatsApp order in a few taps.

## How it works

| Piece | File | What it does |
|---|---|---|
| Chat widget | `receptionist.js` | UI, conversation history (per browser tab), quick replies, action buttons |
| API | `api/chat.js` | Vercel serverless function that calls Claude (`claude-opus-5-5`, low effort for fast chat replies) |
| Brain | `api/_prompt.js` | Persona, business facts, menu, promos, allergen policy, rules |
| Fallback | `receptionist.js` → `fallback()` | Built-in FAQ used when the API isn't configured or is unreachable |

**Setup:** add `ANTHROPIC_API_KEY` in Vercel → Project → Settings → Environment Variables, then redeploy.
Without it the widget still works using the built-in FAQ.

## Persona

- Name: **Mati**. Voice: friendly cruceño Spanish using *vos*, short WhatsApp-style replies, max one emoji.
- Recommends concretely (one or two products with price), never pushy.
- Switches language if the customer writes in another language.

## What Mati knows

- Hours: Mon–Sun 18:00–23:00; Sat–Sun also 11:00–15:00.
- Sucursal Norte: Km 8.5 carretera al Norte, entrada a Las Praderas, puesto Nº 5, Santa Cruz.
- WhatsApp 776-16377 · Instagram @burgermatch_bo · TikTok @burgermatch.bo.
- Full cookie & drink menu with prices, Match Box sizes, promos, Match Club, payment methods.

## Guardrails

- Uses only the facts in `api/_prompt.js`; never invents prices, products, promos or delivery times.
- Allergens: all cookies contain gluten, dairy and egg; kitchen handles peanuts, hazelnut, pistachio.
  Mati never says something is safe for an allergy and sends those questions to WhatsApp.
- Never collects payment details. Unknowns (stock, events, complaints, invoices, big orders) → WhatsApp.
- Stays on Burger Match topics.

## Action tags

Mati can end a reply with tags the widget turns into buttons (the customer decides whether to tap):

- `[[ADD:<product-id>:<qty>]]` — add a product to the cart
- `[[BOX]]` — jump to the Match Box builder
- `[[CART]]` — open the cart to confirm the order
- `[[WHATSAPP]]` — chat with the team

## Updating

Change prices/products in **both** `app.js` (`PRODUCTS`) and `api/_prompt.js` (`CATALOG`), and update hours or
promos in `api/_prompt.js` and `index.html`.
