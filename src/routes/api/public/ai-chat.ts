import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

const ChatMsgSchema = z.object({
  role: z.enum(["user", "assistant", "system"]),
  content: z.string().min(1).max(8000),
});

const BodySchema = z.object({
  message: z.string().min(1).max(8000),
  history: z.array(ChatMsgSchema).max(40).optional(),
  secret_key: z.string().max(256).optional(),
  modeId: z.string().uuid().optional(),
});

function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

function extractSecret(request: Request, bodySecret?: string): string {
  const auth = request.headers.get("authorization") ?? "";
  if (auth.toLowerCase().startsWith("bearer ")) return auth.slice(7).trim();
  const headerKey = request.headers.get("x-api-key");
  if (headerKey) return headerKey.trim();
  return bodySecret?.trim() ?? "";
}

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-API-Key",
};

export const Route = createFileRoute("/api/public/ai-chat")({
  server: {
    handlers: {
      OPTIONS: async () => new Response(null, { status: 204, headers: CORS_HEADERS }),
      POST: async ({ request }) => {
        const expected = process.env.CHAT_API_SECRET;
        if (!expected) {
          return Response.json(
            { success: false, error: "API not configured" },
            { status: 500, headers: CORS_HEADERS },
          );
        }

        let body: z.infer<typeof BodySchema>;
        try {
          body = BodySchema.parse(await request.json());
        } catch {
          return Response.json(
            { success: false, error: "Invalid request body" },
            { status: 400, headers: CORS_HEADERS },
          );
        }

        const provided = extractSecret(request, body.secret_key);
        if (!provided || !timingSafeEqual(provided, expected)) {
          return Response.json(
            { success: false, error: "Unauthorized" },
            { status: 401, headers: CORS_HEADERS },
          );
        }

        const { generateAiReply } = await import("@/lib/ai-core.server");
        const result = await generateAiReply({
          prompt: body.message,
          history: body.history,
          modeId: body.modeId,
        });

        if (result.error) {
          return Response.json(
            { success: false, error: result.error },
            { status: 502, headers: CORS_HEADERS },
          );
        }
        return Response.json(
          { success: true, reply: result.response },
          { headers: CORS_HEADERS },
        );
      },
    },
  },
});
