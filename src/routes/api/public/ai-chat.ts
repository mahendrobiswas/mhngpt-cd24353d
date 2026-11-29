import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

const ChatMsgSchema = z.object({
  role: z.enum(["user", "assistant"]),
  content: z.string().min(1),
});

const HEADERS: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "*",
  "Cache-Control": "no-store",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "no-referrer",
  "X-Powered-By": "MHNGPT AI",
};

const fail = (status: number, error: string) =>
  Response.json({ success: false, error }, { status, headers: HEADERS });

// Accept message from JSON (message/prompt/text/q), form data, or plain text.
async function readInput(request: Request) {
  const raw = await request.text().catch(() => "");
  let message = "";
  let key: string | undefined;
  let history: z.infer<typeof ChatMsgSchema>[] | undefined;
  try {
    const j = JSON.parse(raw);
    if (typeof j === "string") message = j;
    else if (j && typeof j === "object") {
      message = String(j.message ?? j.prompt ?? j.text ?? j.q ?? j.question ?? "");
      if (typeof j.key === "string") key = j.key;
      const h = z.array(ChatMsgSchema).safeParse(j.history);
      if (h.success) history = h.data.slice(-60);
    }
  } catch {
    try {
      const p = new URLSearchParams(raw);
      message = p.get("message") ?? p.get("prompt") ?? p.get("text") ?? "";
      key = p.get("key") ?? undefined;
    } catch { /* ignore */ }
    if (!message) message = raw;
  }
  return { message: message.trim(), history, key };
}

export const Route = createFileRoute("/api/public/ai-chat")({
  server: {
    handlers: {
      OPTIONS: async () => new Response(null, { status: 204, headers: HEADERS }),
      GET: async () => fail(405, "Use POST with JSON body { \"message\": \"...\" }"),
      POST: async ({ request }) => {
        const body = await readInput(request);
        const url = new URL(request.url);
        const key = (
          url.searchParams.get("key") ??
          request.headers.get("x-api-key") ??
          request.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ??
          body.key ??
          ""
        ).trim();
        if (!key) return fail(401, "API key missing. Add ?key=YOUR_API_KEY to the URL.");

        const { getDb } = await import("@/lib/db.server");
        const supabaseAdmin = await getDb();
        const { data: k } = await supabaseAdmin.from("api_keys").select("*").eq("key", key).maybeSingle();
        if (!k || !k.active) return fail(401, "Invalid API key");
        if (k.expires_at && new Date(k.expires_at).getTime() < Date.now()) return fail(403, "API key expired");
        if (k.request_limit != null && k.used_count >= k.request_limit) return fail(429, "API key request limit reached");
        await supabaseAdmin
          .from("api_keys")
          .update({ used_count: k.used_count + 1, last_used_at: new Date().toISOString() })
          .eq("id", k.id);

        if (!body.message) return fail(400, "message is required");

        try {
          const { generateAiReply } = await import("@/lib/ai-core.server");
          const result = await generateAiReply({ prompt: body.message, history: body.history });
          if (result.error || !result.response) {
            return fail(503, "Service temporarily unavailable. Please try again.");
          }
          return Response.json({ success: true, reply: result.response }, { headers: HEADERS });
        } catch (e) {
          console.error("ai-chat failed", e);
          return fail(500, "Internal error");
        }
      },
    },
  },
});
