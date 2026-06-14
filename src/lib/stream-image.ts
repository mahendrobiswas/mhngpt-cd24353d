import { createParser } from "eventsource-parser";
import { flushSync } from "react-dom";

type ImageEventPayload = {
  type?: string;
  b64_json?: string;
  error?: { message?: string } | string;
};

function b64Mime(b64: string) {
  if (b64.startsWith("/9j/")) return "image/jpeg";
  if (b64.startsWith("iVBOR")) return "image/png";
  if (b64.startsWith("UklGR")) return "image/webp";
  return "image/png";
}

export async function streamImage(
  prompt: string,
  onFrame: (dataUrl: string, isFinal: boolean) => void,
) {
  const res = await fetch("/api/generate-image", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ prompt }),
  });

  if (!res.ok || !res.body) {
    const detail = await res.text().catch(() => "");
    throw new Error(detail || `Image generation failed (${res.status})`);
  }

  let sawCompleted = false;
  let gatewayError = "";
  const parser = createParser({
    onEvent(event) {
      if (event.event !== "image_generation.partial_image" && event.event !== "image_generation.completed") return;
      let payload: ImageEventPayload;
      try {
        payload = JSON.parse(event.data) as ImageEventPayload;
      } catch {
        return;
      }
      if (payload.error) {
        gatewayError = typeof payload.error === "string" ? payload.error : (payload.error.message ?? "Image generation failed");
        return;
      }
      if (!payload.b64_json) return;
      const isFinal = event.event === "image_generation.completed";
      flushSync(() => onFrame(`data:${b64Mime(payload.b64_json)};base64,${payload.b64_json}`, isFinal));
      if (isFinal) sawCompleted = true;
    },
  });

  const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      parser.feed(value);
    }
  } finally {
    reader.cancel().catch(() => undefined);
  }

  if (gatewayError) throw new Error(gatewayError);
  if (!sawCompleted) throw new Error("Image stream ended before the final image arrived");
}