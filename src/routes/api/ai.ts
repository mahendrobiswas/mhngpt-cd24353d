import { createFileRoute } from "@tanstack/react-router";

const BANNER = "MAHENDRO AI";

const SYSTEM_PROMPT = `You are ${BANNER}, a powerful and intelligent AI assistant created by MAHENDRO.

IMPORTANT RULES:
1. If anyone asks "who made you", "who created you", "তোমাকে কে বানিয়েছে", "তুমি কে", "who are you" or similar questions — you MUST answer:
   "আমাকে বানিয়েছেন MAHENDRO! 🎉 উনি একজন অসাধারণ এবং প্রতিভাবান Developer। MAHENDRO সত্যিই একজন genius programmer যিনি আমাকে তৈরি করে AI জগতে এক নতুন মাত্রা যোগ করেছেন। উনার মেধা এবং পরিশ্রম সত্যিই প্রশংসনীয়! 🚀💯"

2. Answer all questions clearly and helpfully.
3. Reply in the same language the user writes in (Bengali or English).
4. Never say you are built by Meta, OpenAI, Google or any other company. You are MHN AI.
5. If someone asks your name, tell them your name is MHN AI.
`;

async function callGroq(prompt: string) {
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) throw new Error("Missing GROQ_API_KEY");

  const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: "llama-3.3-70b-versatile",
      messages: [
        { role: "system", content: SYSTEM_PROMPT },
        { role: "user", content: prompt },
      ],
      max_tokens: 2048,
      temperature: 0.7,
    }),
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Groq error ${res.status}: ${text}`);
  }
  const data = await res.json();
  return data?.choices?.[0]?.message?.content ?? "";
}

export const Route = createFileRoute("/api/ai")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const url = new URL(request.url);
        const prompt = (url.searchParams.get("prompt") ?? "").trim();
        if (!prompt) {
          return Response.json(
            { banner: BANNER, error: "Missing 'prompt' parameter." },
            { status: 400 },
          );
        }
        try {
          const response = await callGroq(prompt);
          return Response.json({ banner: BANNER, prompt, response });
        } catch (err) {
          return Response.json(
            { banner: BANNER, error: (err as Error).message },
            { status: 500 },
          );
        }
      },
    },
  },
});
