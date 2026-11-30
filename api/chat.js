// Vercel serverless function: POST /api/chat
// Body: { messages: [{ role: "user" | "assistant", content: string }], context?: string }
// Returns: { reply: string }
// Requires the ANTHROPIC_API_KEY environment variable in the Vercel project.
import Anthropic from "@anthropic-ai/sdk";
import { SYSTEM_PROMPT } from "./_prompt.js";

const client = new Anthropic();
const MAX_MESSAGES = 16;
const MAX_CHARS = 800;

function sanitize(messages) {
  if (!Array.isArray(messages)) return null;
  const clean = messages
    .filter((m) => m && (m.role === "user" || m.role === "assistant") && typeof m.content === "string" && m.content.trim())
    .slice(-MAX_MESSAGES)
    .map((m) => ({ role: m.role, content: m.content.slice(0, MAX_CHARS) }));
  // The conversation must start with a user turn and end with one.
  while (clean.length && clean[0].role !== "user") clean.shift();
  if (!clean.length || clean[clean.length - 1].role !== "user") return null;
  return clean;
}

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method not allowed" });
  }
  if (!process.env.ANTHROPIC_API_KEY) {
    // The widget falls back to its built-in FAQ when it gets a non-2xx.
    return res.status(503).json({ error: "Receptionist not configured" });
  }

  const body = typeof req.body === "string" ? safeJSON(req.body) : req.body;
  const messages = sanitize(body?.messages);
  if (!messages) return res.status(400).json({ error: "Invalid messages" });

  const context = typeof body?.context === "string" ? body.context.slice(0, 300) : "";

  try {
    const response = await client.beta.messages.create({
      model: "claude-opus-5-5",
      max_tokens: 4000,
      output_config: { effort: "low" },
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      system: [{ type: "text", text: SYSTEM_PROMPT, cache_control: { type: "ephemeral" } }],
      messages: context ? [...messages, { role: "system", content: context }] : messages,
    });

    if (response.stop_reason === "refusal") {
      return res.status(200).json({ reply: "Mejor te ayuda alguien del equipo por WhatsApp. 🍪 [[WHATSAPP]]" });
    }
    const reply = response.content
      .filter((b) => b.type === "text")
      .map((b) => b.text)
      .join("")
      .trim();
    if (!reply) return res.status(502).json({ error: "Empty reply" });
    return res.status(200).json({ reply });
  } catch (err) {
    if (err instanceof Anthropic.RateLimitError) return res.status(429).json({ error: "Busy, try again" });
    if (err instanceof Anthropic.APIError) {
      console.error("Anthropic API error", err.status, err.message);
      return res.status(502).json({ error: "Upstream error" });
    }
    console.error("Chat handler error", err);
    return res.status(500).json({ error: "Internal error" });
  }
}

function safeJSON(s) {
  try { return JSON.parse(s); } catch { return null; }
}
