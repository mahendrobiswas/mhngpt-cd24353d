import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

const ChatMsgSchema = z.object({
  role: z.enum(["user", "assistant"]),
  content: z.string().min(1).max(8000),
});

const BodySchema = z.object({
  message: z.string().trim().min(1).max(8000),
  history: z.array(ChatMsgSchema).max(40).optional(),
});

const HEADERS: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
  "Cache-Control": "no-store",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "no-referrer",
  "X-Powered-By": "MHN AI",
};

// Simple per-IP rate limit (per worker instance)
const WINDOW_MS = 60_000;
const MAX_PER_WINDOW = 20;
const hits = new Map<string, { n: number; t: number }>();

function limited(ip: string) {
  const now = Date.now();
  const h = hits.get(ip);
  if (!h || now - h.t > WINDOW_MS) {
    hits.set(ip, { n: 1, t: now });
    if (hits.size > 5000) hits.clear();
    return false;
  }
  h.n++;
  return h.n > MAX_PER_WINDOW;
}

const fail = (status: number, error: string) =>
  Response.json({ success: false, error }, { status, headers: HEADERS });

export const Route = createFileRoute("/api/public/ai-chat")({
  server: {
    handlers: {
      OPTIONS: async () => new Response(null, { status: 204, headers: HEADERS }),
      GET: async () => fail(405, "Use POST with JSON body { \"message\": \"...\" }"),
      POST: async ({ request }) => {
        const ip =
          request.headers.get("cf-connecting-ip") ??
          request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
          "unknown";
        if (limited(ip)) return fail(429, "Too many requests. Please wait a minute.");

        const len = Number(request.headers.get("content-length") ?? 0);
        if (len > 400_000) return fail(413, "Request too large");

        let body: z.infer<typeof BodySchema>;
        try {
          body = BodySchema.parse(await request.json());
        } catch {
          return fail(400, "Invalid request body");
        }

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
