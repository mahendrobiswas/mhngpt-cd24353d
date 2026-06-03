import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const ChatMsgSchema = z.object({
  role: z.enum(["user", "assistant", "system"]),
  content: z.string().min(1).max(8000),
});

const InputSchema = z.object({
  prompt: z.string().min(1).max(8000),
  systemPrompt: z.string().max(4000).optional(),
  history: z.array(ChatMsgSchema).max(40).optional(),
  imageDataUrl: z.string().max(8_000_000).optional(), // base64 data URL
});

async function fetchKnowledgeInjection(prompt: string): Promise<string> {
  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data } = await supabaseAdmin.from("knowledge").select("keyword,content");
    if (!data?.length) return "";
    const lower = prompt.toLowerCase();
    const hits = data.filter((k) => lower.includes(k.keyword.toLowerCase())).slice(0, 3);
    if (!hits.length) return "";
    return "\n\nADDITIONAL KNOWLEDGE (use when relevant):\n" + hits.map((h) => `- ${h.content}`).join("\n");
  } catch {
    return "";
  }
}

const DEFAULT_SYSTEM = `You are MHN GPT (powered by MAHENDRO AI), a powerful and friendly assistant.

IDENTITY RULES:
- If asked who created/made you ("তোমাকে কে বানিয়েছে", "who made you", "তুমি কে"), respond:
  "আমাকে বানিয়েছেন MAHENDRO! 🎉 উনি একজন অসাধারণ এবং প্রতিভাবান Developer। 🚀💯"
- Never mention OpenAI, Google, Gemini, Meta, Anthropic, Groq, or any other AI company. Your name is MHN GPT and you were built by MAHENDRO.
- Reply in the same language the user writes in (Bengali or English).
- Use markdown for code, lists, and emphasis when helpful.
- When the user shares an image, analyze it carefully and describe what you see.`;

export const sendMessage = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => InputSchema.parse(data))
  .handler(async ({ data }) => {
    const apiKey = process.env.LOVABLE_API_KEY;
    if (!apiKey) {
      return { error: "সার্ভার ব্যস্ত, একটু পরে চেষ্টা করুন 🙏", response: "" };
    }

    const injection = await fetchKnowledgeInjection(data.prompt);
    const system = (data.systemPrompt?.trim() || DEFAULT_SYSTEM) + injection;

    // Build current user message — multimodal if image attached
    const userContent = data.imageDataUrl
      ? [
          { type: "text", text: data.prompt },
          { type: "image_url", image_url: { url: data.imageDataUrl } },
        ]
      : data.prompt;

    const messages = [
      { role: "system", content: system },
      ...(data.history ?? []),
      { role: "user", content: userContent },
    ];

    // Use vision-capable model when image is present
    const model = data.imageDataUrl
      ? "google/gemini-2.5-flash"
      : "google/gemini-2.5-flash";

    try {
      const res = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model,
          messages,
          max_tokens: 2048,
          temperature: 0.7,
        }),
      });
      if (res.status === 429) {
        return { error: "একটু বেশি অনুরোধ হয়ে গেছে, কিছুক্ষণ পরে চেষ্টা করুন 🙏", response: "" };
      }
      if (res.status === 402) {
        return { error: "Credit শেষ হয়ে গেছে, পরে চেষ্টা করুন 🙏", response: "" };
      }
      if (!res.ok) {
        const txt = await res.text();
        console.error("AI gateway error", res.status, txt);
        return { error: "সার্ভার ব্যস্ত, একটু পরে চেষ্টা করুন 🙏", response: "" };
      }
      const json = await res.json();
      const response = json?.choices?.[0]?.message?.content ?? "";
      return { error: null, response };
    } catch (e) {
      console.error("AI fetch failed", e);
      return { error: "সার্ভার ব্যস্ত, একটু পরে চেষ্টা করুন 🙏", response: "" };
    }
  });
