import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

const InputSchema = z.object({
  prompt: z.string().trim().min(1).max(2000),
  imageDataUrl: z.string().max(8_000_000),
});

function dataUrlToFile(dataUrl: string) {
  const match = /^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/.exec(dataUrl);
  if (!match) throw new Error("Invalid image data");
  const mime = match[1];
  const binary = atob(match[2]);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  const ext = mime.includes("jpeg") ? "jpg" : mime.split("/")[1]?.split("+")[0] || "png";
  return new File([bytes], `source.${ext}`, { type: mime });
}

export const Route = createFileRoute("/api/edit-image")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const key = process.env.LOVABLE_API_KEY;
        if (!key) return new Response("Image service unavailable", { status: 500 });

        let input: z.infer<typeof InputSchema>;
        try {
          input = InputSchema.parse(await request.json());
        } catch {
          return new Response("Invalid image edit request", { status: 400 });
        }

        let image: File;
        try {
          image = dataUrlToFile(input.imageDataUrl);
        } catch (e) {
          return new Response(e instanceof Error ? e.message : "Invalid image data", { status: 400 });
        }

        const dataUrl = `data:${image.type};base64,${input.imageDataUrl.split(",")[1]}`;
        const upstream = await fetch("https://ai.gateway.lovable.dev/v1/images/generations", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${key}`,
          },
          body: JSON.stringify({
            model: "google/gemini-3.1-flash-image-preview",
            messages: [
              {
                role: "user",
                content: [
                  { type: "text", text: input.prompt },
                  { type: "image_url", image_url: { url: dataUrl } },
                ],
              },
            ],
            modalities: ["image", "text"],
          }),
        });

        if (!upstream.ok) {
          const detail = await upstream.text().catch(() => "Image edit failed");
          console.error("Image edit gateway error", upstream.status, detail);
          return new Response(detail || "Image edit failed", {
            status: upstream.status,
            headers: { "Content-Type": "text/plain; charset=utf-8" },
          });
        }

        const json = await upstream.json().catch(() => null);
        const b64 = json?.data?.[0]?.b64_json;
        if (!b64) return new Response("Image edit returned no image", { status: 502 });

        return Response.json({ imageUrl: `data:image/png;base64,${b64}` });
      },
    },
  },
});