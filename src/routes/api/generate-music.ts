import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

const InputSchema = z.object({
  prompt: z.string().trim().min(1).max(2000),
  durationSeconds: z.number().int().min(10).max(60).optional(),
});

export const Route = createFileRoute("/api/generate-music")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const key = process.env.ELEVENLABS_API_KEY;
        if (!key) {
          return new Response("Music service unavailable", { status: 500 });
        }

        let input: z.infer<typeof InputSchema>;
        try {
          input = InputSchema.parse(await request.json());
        } catch {
          return new Response("Invalid music request", { status: 400 });
        }

        const upstream = await fetch("https://api.elevenlabs.io/v1/music", {
          method: "POST",
          headers: {
            "xi-api-key": key,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            prompt: input.prompt,
            music_length_ms: (input.durationSeconds ?? 30) * 1000,
          }),
        });

        if (!upstream.ok) {
          const detail = await upstream.text().catch(() => "Music generation failed");
          console.error("ElevenLabs music error", upstream.status, detail);
          return new Response(detail || "Music generation failed", {
            status: upstream.status,
            headers: { "Content-Type": "text/plain; charset=utf-8" },
          });
        }

        const audio = await upstream.arrayBuffer();
        return new Response(audio, {
          headers: {
            "Content-Type": "audio/mpeg",
            "Cache-Control": "no-store",
          },
        });
      },
    },
  },
});
