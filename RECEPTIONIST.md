# Mati — AI Receptionist for Burger Match

Mati is the chat assistant on the site (the 🍔 button, bottom-right). It answers customer questions,
recommends burgers, knows which branches are open right now, and puts "Pedir por WhatsApp" buttons
right in the conversation.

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
- Recommends concretely (one or two burgers), never pushy.
- Switches language if the customer writes in another language.

## What Mati knows (from @burgermatch_bo posts)

- Branches: BM Equipetrol, BM Beni (Km 8.5 carretera al Norte, Las Praderas, puesto Nº 5), BM Radial 19, BM La Chonta.
- Hours: every day 6–11 pm; BM Equipetrol non-stop 11 am–11 pm. The widget sends the current Santa Cruz time so Mati knows who's open.
- Dine in, delivery and pick up; promos not valid on PedidosYa. WhatsApp 776-16377.
- Menu: Big Match, Salty Pie (best seller, Montevideo Burger Show), La Champi, Melosa (mozzarella, bacon jam, Japanese mayo, optional jalapeños), Cheese Burger, Smoke Match, Big Bag.
- The Burger Matchers Club (how to join) and past collabs (HamburgOSA with OSO).

## Guardrails

- Uses only the facts in `api/_prompt.js`; never invents prices, ingredients, addresses or promos. Prices → WhatsApp.
- No allergen info is on file, so Mati never says something is safe for an allergy and sends those questions to WhatsApp.
- Doesn't take orders or payments in chat; orders are confirmed on WhatsApp.

## Action tags

- `[[ORDER:<burger-id>]]` — WhatsApp order button for that burger
- `[[MENU]]`, `[[BRANCHES]]`, `[[CLUB]]` — jump to that section
- `[[WHATSAPP]]` — chat with the team

## Updating

Change menu items in **both** `app.js` (`MENU`) and `api/_prompt.js`. Branch hours live in `BRANCHES` in `app.js`
and in `api/_prompt.js`.
