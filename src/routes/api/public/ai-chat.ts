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
  let history: z.infer<typeof ChatMsgSchema>[] | undefined;
  try {
    const j = JSON.parse(raw);
    if (typeof j === "string") message = j;
    else if (j && typeof j === "object") {
      message = String(j.message ?? j.prompt ?? j.text ?? j.q ?? j.question ?? "");
      const h = z.array(ChatMsgSchema).safeParse(j.history);
      if (h.success) history = h.data.slice(-60);
    }
  } catch {
    try {
      const p = new URLSearchParams(raw);
      message = p.get("message") ?? p.get("prompt") ?? p.get("text") ?? "";
    } catch { /* ignore */ }
    if (!message) message = raw;
  }
  return { message: message.trim(), history };
}

export const Route = createFileRoute("/api/public/ai-chat")({
  server: {
    handlers: {
      OPTIONS: async () => new Response(null, { status: 204, headers: HEADERS }),
      GET: async () => fail(405, "Use POST with JSON body { \"message\": \"...\" }"),
      POST: async ({ request }) => {
        const body = await readInput(request);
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
