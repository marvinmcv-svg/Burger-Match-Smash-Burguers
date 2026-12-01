// POST /api/mati · Mati's agent loop. Streams NDJSON events: text, cart, options, readback, location, order, track, handoff, state, error.
"use strict";
const { runTool, makeCtx, anthropicTools, openaiTools } = require("./_tools.js");
const { STATIC, liveContext } = require("./_prompt.js");
const backend = require("./_backend.js");

const MAX_ROUNDS = 6;
const hits = new Map();
function limited(ip) {
  const now = Date.now(), arr = (hits.get(ip) || []).filter((t) => now - t < 60000);
  arr.push(now); hits.set(ip, arr);
  if (hits.size > 5000) hits.clear();
  return arr.length > 15;
}
const YES = /^(s[ií]+|si+p?|sip|dale|ok(ay|ey)?|okis|listo|de una|confirmo|confirmar|confirm[aá]|claro|perfecto|va|vamos|mand[aá]lo|enviar|yes|yep|sure|go ahead|correcto|as[ií] est[aá] bien|todo bien|exacto)(?=\s|$)/i;
const NOT_YES = /\b(no|pero|cambi|quit|sac|agreg|sum[aá]|añad|espera|esper[aá]|mejor|otra|otro|menos|m[aá]s)\b/i;
function isYes(t) { const s = String(t || "").trim().toLowerCase().replace(/[!.¡,👍✅🍔]+/gu, " ").trim(); return s.length > 0 && s.length <= 60 && YES.test(s) && !NOT_YES.test(s); }

function provider() {
  const forced = (process.env.MATI_PROVIDER || "").toLowerCase();
  if (forced === "nvidia" && process.env.NVIDIA_API_KEY) return "nvidia";
  if (forced === "anthropic" && process.env.ANTHROPIC_API_KEY) return "anthropic";
  if (process.env.NVIDIA_API_KEY && !forced) return "nvidia";
  if (process.env.ANTHROPIC_API_KEY) return "anthropic";
  return null;
}
function cleanMessages(m) {
  return (Array.isArray(m) ? m : []).filter((x) => x && (x.role === "user" || x.role === "assistant") && typeof x.content === "string" && x.content.trim())
    .slice(-16).map((x) => ({ role: x.role, content: x.content.slice(0, 1200) }))
    .reduce((acc, x) => { if (acc.length && acc[acc.length - 1].role === x.role) acc[acc.length - 1].content += "\n" + x.content; else acc.push(x); return acc; }, [])
    .filter((x, i, a) => !(i === 0 && x.role === "assistant"));
}

module.exports = async function handler(req, res) {
  if (req.method !== "POST") { res.setHeader("Allow", "POST"); return res.status(405).json({ error: "method_not_allowed" }); }
  const prov = provider();
  // No key yet: answer 200 with an NDJSON error event so the page shows "coming soon" without a console error.
  if (!prov) { res.setHeader("Content-Type", "application/x-ndjson; charset=utf-8"); return res.status(200).send(JSON.stringify({ type: "error", kind: "not_configured" }) + "\n"); }
  const ip = String(req.headers["x-forwarded-for"] || "").split(",")[0].trim() || "anon";
  if (limited(ip)) return res.status(429).json({ error: "rate_limited" });

  let body = req.body;
  if (typeof body === "string") { try { body = JSON.parse(body); } catch { body = {}; } }
  body = body || {};
  const messages = cleanMessages(body.messages);
  if (!messages.length || messages[messages.length - 1].role !== "user") return res.status(400).json({ error: "bad_request" });
  const channel = body.channel === "voice" ? "voice" : "text";

  res.statusCode = 200;
  res.setHeader("Content-Type", "application/x-ndjson; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Accel-Buffering", "no");
  const send = (e) => { try { res.write(JSON.stringify(e) + "\n"); } catch {} };

  const ctx = makeCtx(body.state, { backend: backend.configured() ? backend : null, emit: send });
  const st = ctx.state;
  const lastUser = messages[messages.length - 1].content;
  const tokenAtStart = st.stage === "awaiting_confirmation" ? st.token : null;
  const yes = !!tokenAtStart && isYes(lastUser);
  let placedNow = false;

  // Guard 1: the server places the order itself when the customer clearly says yes to the read-back.
  if (yes) {
    ctx.allowPlace = true;
    const r = await runTool("place_order", { token: tokenAtStart }, ctx);
    placedNow = !!(r && r.ok);
    ctx.allowPlace = false;
    if (!placedNow && r && r.error) messages[messages.length - 1].content += `\n[sistema: no se pudo confirmar: ${r.error}]`;
  }
  // The model may only place if the request started at confirmation, the newest message is a yes and the token is unchanged.
  const canModelPlace = () => yes && st.token === tokenAtStart;

  const system = [STATIC, liveContext(st, { channel, placedNow })];
  let textSoFar = "";
  const emitText = (t) => { if (!t) return; textSoFar += t; send({ type: "text", text: t }); };
  const roundBreak = () => { if (/[.!?…)\]🍔🔥💛]\s*$/u.test(textSoFar)) emitText("\n\n"); };

  async function exec(name, args) {
    ctx.allowPlace = name === "place_order" && canModelPlace();
    const out = await runTool(name, args, ctx);
    ctx.allowPlace = false;
    return JSON.stringify(out).slice(0, 12000);
  }

  try {
    if (prov === "anthropic") {
      const Anthropic = require("@anthropic-ai/sdk").default;
      const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
      const model = channel === "voice" ? process.env.MATI_VOICE_MODEL || "claude-haiku-5-5" : process.env.MATI_MODEL || "claude-sonnet-5-5";
      const tools = anthropicTools();
      const convo = messages.map((m) => ({ role: m.role, content: m.content }));
      for (let round = 0; round < MAX_ROUNDS; round++) {
        if (round) roundBreak();
        const stream = client.messages.stream({
          model, max_tokens: channel === "voice" ? 400 : 900, tools,
          system: [{ type: "text", text: system[0], cache_control: { type: "ephemeral" } }, { type: "text", text: liveContext(st, { channel, placedNow }) }],
          messages: convo,
        });
        stream.on("text", emitText);
        const msg = await stream.finalMessage();
        const uses = msg.content.filter((b) => b.type === "tool_use");
        if (!uses.length || msg.stop_reason !== "tool_use") break;
        convo.push({ role: "assistant", content: msg.content });
        const results = [];
        for (const u of uses) results.push({ type: "tool_result", tool_use_id: u.id, content: await exec(u.name, u.input) });
        convo.push({ role: "user", content: results });
      }
    } else {
      const OpenAI = require("openai").default;
      const client = new OpenAI({ apiKey: process.env.NVIDIA_API_KEY, baseURL: "https://integrate.api.nvidia.com/v1" });
      const model = process.env.MATI_NVIDIA_MODEL || "nvidia/nemotron-3-ultra-550b-a55b";
      const tools = openaiTools();
      const convo = [{ role: "system", content: system.join("\n\n") }, ...messages];
      for (let round = 0; round < MAX_ROUNDS; round++) {
        if (round) roundBreak();
        convo[0].content = STATIC + "\n\n" + liveContext(st, { channel, placedNow });
        const stream = await client.chat.completions.create({ model, messages: convo, tools, tool_choice: "auto", stream: true, max_tokens: channel === "voice" ? 400 : 1200, temperature: 0.3,
          // Fast replies: no visible chain-of-thought (MATI_NVIDIA_THINKING=1 turns it back on).
          chat_template_kwargs: { enable_thinking: process.env.MATI_NVIDIA_THINKING === "1" } });
        const calls = [];
        let text = "";
        for await (const chunk of stream) {
          const d = chunk.choices && chunk.choices[0] && chunk.choices[0].delta;
          if (!d) continue;
          if (d.content) { text += d.content; emitText(d.content); }
          for (const tc of d.tool_calls || []) {
            const c = (calls[tc.index || 0] = calls[tc.index || 0] || { id: "", name: "", args: "" });
            if (tc.id) c.id = tc.id;
            if (tc.function && tc.function.name) c.name += tc.function.name;
            if (tc.function && tc.function.arguments) c.args += tc.function.arguments;
          }
        }
        const real = calls.filter((c) => c && c.name);
        if (!real.length) break;
        convo.push({ role: "assistant", content: text || null, tool_calls: real.map((c, i) => ({ id: c.id || `call_${round}_${i}`, type: "function", function: { name: c.name, arguments: c.args || "{}" } })) });
        for (const [i, c] of real.entries()) {
          let args = {}; try { args = JSON.parse(c.args || "{}"); } catch {}
          convo.push({ role: "tool", tool_call_id: c.id || `call_${round}_${i}`, content: await exec(c.name, args) });
        }
      }
    }
    if (!textSoFar.trim() && placedNow) emitText("¡Listo! Tocá el botón verde para enviar tu pedido por WhatsApp 🔥");
  } catch (e) {
    console.error(JSON.stringify({ evt: "mati_error", provider: prov, msg: String(e && e.message).slice(0, 300) }));
    if (!textSoFar && !placedNow) send({ type: "error", kind: e && e.status === 429 ? "rate_limited" : "upstream" });
    else if (placedNow && !textSoFar) emitText("¡Listo! Tocá el botón verde para enviar tu pedido por WhatsApp.");
  }
  send({ type: "state", state: st });
  res.end();
};
module.exports.isYes = isYes;
