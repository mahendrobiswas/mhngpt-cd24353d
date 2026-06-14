import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

export const generateImage = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) =>
    z.object({ prompt: z.string().min(1).max(2000) }).parse(d),
  )
  .handler(async ({ data }) => {
    const apiKey = process.env.LOVABLE_API_KEY;
    if (!apiKey) return { error: "Image service unavailable", imageDataUrl: "" };

    try {
      const res = await fetch("https://ai.gateway.lovable.dev/v1/images/generations", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model: "google/gemini-2.5-flash-image",
          prompt: data.prompt,
          size: "1024x1024",
          n: 1,
        }),
      });
      if (res.status === 429) return { error: "একটু বেশি অনুরোধ হয়ে গেছে, পরে চেষ্টা করুন 🙏", imageDataUrl: "" };
      if (res.status === 402) return { error: "Credit শেষ হয়ে গেছে, পরে চেষ্টা করুন 🙏", imageDataUrl: "" };
      if (!res.ok) {
        const txt = await res.text();
        console.error("Image gen error", res.status, txt);
        return { error: "ছবি তৈরি করতে পারলাম না, পরে চেষ্টা করুন 🙏", imageDataUrl: "" };
      }
      const json = await res.json();
      const b64 = json?.data?.[0]?.b64_json;
      if (!b64) return { error: "ছবি তৈরি হয়নি, আবার চেষ্টা করুন 🙏", imageDataUrl: "" };
      return { error: null, imageDataUrl: `data:image/png;base64,${b64}` };
    } catch (e) {
      console.error("Image gen failed", e);
      return { error: "সার্ভার ব্যস্ত, একটু পরে চেষ্টা করুন 🙏", imageDataUrl: "" };
    }
  });
