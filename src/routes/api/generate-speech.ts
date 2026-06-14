import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

const InputSchema = z.object({
  text: z.string().trim().min(1).max(2000),
  voiceId: z.string().trim().min(1).optional(),
});

// Default: "Sarah" — natural, multilingual-friendly
const DEFAULT_VOICE = "EXAVITQu4vr4xnSDxMaL";

export const Route = createFileRoute("/api/generate-speech")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const key = process.env.ELEVENLABS_API_KEY;
        if (!key) {
          return new Response("Speech service unavailable", { status: 500 });
        }

        let input: z.infer<typeof InputSchema>;
        try {
          input = InputSchema.parse(await request.json());
        } catch {
          return new Response("Invalid speech request", { status: 400 });
        }

        const voiceId = input.voiceId || DEFAULT_VOICE;

        const upstream = await fetch(
          `https://api.elevenlabs.io/v1/text-to-speech/${voiceId}?output_format=mp3_44100_128`,
          {
            method: "POST",
            headers: {
              "xi-api-key": key,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              text: input.text,
              model_id: "eleven_multilingual_v2",
              voice_settings: {
                stability: 0.5,
                similarity_boost: 0.75,
                style: 0.3,
                use_speaker_boost: true,
              },
            }),
          },
        );

        if (!upstream.ok) {
          const detail = await upstream.text().catch(() => "TTS failed");
          console.error("ElevenLabs TTS error", upstream.status, detail);
          return new Response(detail || "TTS failed", {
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
