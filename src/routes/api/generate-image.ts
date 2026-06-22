import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

const InputSchema = z.object({
  prompt: z.string().trim().min(1).max(2000),
});

// Free image generation via Pollinations.ai — no API key, no credits.
// Returns a single SSE `image_generation.completed` event so existing
// streaming clients keep working without changes.
export const Route = createFileRoute("/api/generate-image")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        let prompt: string;
        try {
          prompt = InputSchema.parse(await request.json()).prompt;
        } catch {
          return new Response("Invalid prompt", { status: 400 });
        }

        const seed = Math.floor(Math.random() * 1_000_000);
        const url = `https://image.pollinations.ai/prompt/${encodeURIComponent(prompt)}?width=1024&height=1024&nologo=true&seed=${seed}&model=flux`;

        const upstream = await fetch(url, { headers: { "User-Agent": "MHN-GPT/1.0" } });
        if (!upstream.ok) {
          return new Response("Image generation failed", {
            status: upstream.status,
            headers: { "Content-Type": "text/plain; charset=utf-8" },
          });
        }

        const buf = Buffer.from(await upstream.arrayBuffer());
        const b64 = buf.toString("base64");

        const stream = new ReadableStream<Uint8Array>({
          start(controller) {
            const enc = new TextEncoder();
            const payload = JSON.stringify({
              type: "image_generation.completed",
              created_at: Math.floor(Date.now() / 1000),
              b64_json: b64,
            });
            controller.enqueue(
              enc.encode(`event: image_generation.completed\ndata: ${payload}\n\n`),
            );
            controller.close();
          },
        });

        return new Response(stream, {
          headers: {
            "Content-Type": "text/event-stream; charset=utf-8",
            "Cache-Control": "no-cache, no-transform",
            Connection: "keep-alive",
          },
        });
      },
    },
  },
});
