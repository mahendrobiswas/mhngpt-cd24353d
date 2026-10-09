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
});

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
        let body: z.infer<typeof BodySchema>;
        try {
          body = BodySchema.parse(await request.json());
        } catch {
          return Response.json(
            { success: false, error: "Invalid request body" },
            { status: 400, headers: CORS_HEADERS },
          );
        }

        const { generateAiReply } = await import("@/lib/ai-core.server");
        const result = await generateAiReply({
          prompt: body.message,
          history: body.history,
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
