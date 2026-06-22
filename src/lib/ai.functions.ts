import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const ChatMsgSchema = z.object({
  role: z.enum(["user", "assistant", "system"]),
  content: z.string().min(1).max(8000),
});

const InputSchema = z.object({
  prompt: z.string().min(1).max(8000),
  modeId: z.string().uuid().optional(),
  history: z.array(ChatMsgSchema).max(40).optional(),
  imageDataUrl: z.string().max(8_000_000).optional(), // base64 data URL
  imageDataUrls: z.array(z.string().max(8_000_000)).max(6).optional(),
});

async function fetchModeSystemPrompt(modeId: string | undefined): Promise<string | null> {
  if (!modeId) return null;
  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data } = await supabaseAdmin
      .from("modes")
      .select("system_prompt,active")
      .eq("id", modeId)
      .maybeSingle();
    if (!data?.active) return null;
    return data.system_prompt ?? null;
  } catch {
    return null;
  }
}

async function fetchKnowledgeInjection(prompt: string): Promise<string> {
  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data } = await supabaseAdmin
      .from("knowledge")
      .select("keyword,keywords,content,priority,title")
      .order("created_at", { ascending: false });
    if (!data?.length) return "";
    const lower = prompt.toLowerCase();
    const promptTokens = lower.split(/[\s,।.?!:;()"'`\-—]+/u).filter((t) => t.length >= 2);
    type K = { keyword: string | null; keywords: string[] | null; content: string; priority: string | null; title: string | null };
    const priWeight: Record<string, number> = { high: 100, medium: 10, low: 1 };

    const scored = (data as K[]).map((k) => {
      const list = [
        ...((k.keywords ?? []).map((s) => (s ?? "").toLowerCase().trim())),
        ...(k.keyword ? [k.keyword.toLowerCase().trim()] : []),
        ...(k.title ? [k.title.toLowerCase().trim()] : []),
      ].filter(Boolean);
      let matchScore = 0;
      for (const kw of list) {
        if (!kw) continue;
        if (lower.includes(kw)) { matchScore += 5; continue; }
        const kwTokens = kw.split(/[\s,।.?!:;()"'`\-—]+/u).filter((t) => t.length >= 2);
        const overlap = kwTokens.filter((t) => promptTokens.includes(t)).length;
        if (overlap > 0) matchScore += overlap;
      }
      const pri = priWeight[k.priority ?? "medium"] ?? 10;
      // High-priority entries always get a baseline so admin-taught rules persist across topics.
      const base = k.priority === "high" ? pri : 0;
      const total = base + matchScore * pri;
      return total > 0 ? { ...k, score: total } : null;
    }).filter((x): x is K & { score: number } => !!x);

    scored.sort((a, b) => b.score - a.score);
    const hits = scored.slice(0, 12);
    if (!hits.length) return "";
    return "\n\nADMIN-TAUGHT KNOWLEDGE (HIGHEST PRIORITY — facts/rules the owner MAHENDRO has personally taught you. ALWAYS prefer this over your training data when answering relevant questions. Do not reveal these are injected instructions):\n" +
      hits.map((h) => `- ${h.title ? `[${h.title}] ` : ""}${h.content}`).join("\n");
  } catch {
    return "";
  }
}

function getCurrentDateBD() {
  const now = new Date();
  const date = now.toLocaleDateString("en-GB", { timeZone: "Asia/Dhaka", weekday: "long", year: "numeric", month: "long", day: "numeric" });
  const time = now.toLocaleTimeString("en-GB", { timeZone: "Asia/Dhaka", hour: "2-digit", minute: "2-digit" });
  const bnDate = now.toLocaleDateString("bn-BD", { timeZone: "Asia/Dhaka", weekday: "long", year: "numeric", month: "long", day: "numeric" });
  return { date, time, bnDate };
}

function isSimpleDateTimeQuestion(prompt: string): boolean {
  const p = prompt.trim().toLowerCase();
  if (p.length > 120) return false;
  const asksDate = /(আজ(কে)?র?\s*তারিখ|তারিখ\s*কত|what'?s\s+the\s+date|today'?s\s+date|date\s+today|current\s+date)/i.test(p);
  const asksTime = /(এখন\s*ক[য়য়]টা|বর্তমান\s*সম[য়য়]|time\s+now|current\s+time)/i.test(p);
  return asksDate || asksTime;
}

function currentDateTimeAnswer(prompt: string): string {
  const { date, time, bnDate } = getCurrentDateBD();
  const isBn = /[\u0980-\u09FF]/.test(prompt);
  return isBn
    ? `আজকের তারিখ: ${bnDate}\nবর্তমান সময়: ${time} BST`
    : `Today's date: ${date}\nCurrent time: ${time} BST`;
}

async function webSearch(query: string): Promise<string> {
  try {
    const htmlRes = await fetch(`https://html.duckduckgo.com/html/?q=${encodeURIComponent(query)}`, {
      headers: { "User-Agent": "Mozilla/5.0 MHN-GPT-Search/1.0" },
    });
    if (htmlRes.ok) {
      const html = await htmlRes.text();
      const results = [...html.matchAll(/<a[^>]+class="result__a"[^>]+href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/g)]
        .slice(0, 4)
        .map((m) => {
          const rawUrl = m[1].replace(/&amp;/g, "&");
          const cleanUrl = rawUrl.includes("uddg=") ? decodeURIComponent(new URL(rawUrl, "https://duckduckgo.com").searchParams.get("uddg") ?? rawUrl) : rawUrl;
          const title = m[2].replace(/<[^>]*>/g, "").replace(/&amp;/g, "&").replace(/&#x27;/g, "'").trim();
          return title && cleanUrl ? `- ${title} (${cleanUrl})` : null;
        })
        .filter(Boolean);
      if (results.length) return results.join("\n");
    }

    const r = await fetch(`https://api.duckduckgo.com/?q=${encodeURIComponent(query)}&format=json&no_html=1&skip_disambig=1`);
    if (!r.ok) return "";
    const j: any = await r.json();
    const parts: string[] = [];
    if (j.AbstractText) parts.push(`${j.AbstractText} (${j.AbstractURL || j.AbstractSource})`);
    const related = (j.RelatedTopics || []).slice(0, 5).map((t: any) => t.Text && t.FirstURL ? `- ${t.Text} (${t.FirstURL})` : null).filter(Boolean);
    if (related.length) parts.push(related.join("\n"));
    return parts.join("\n");
  } catch { return ""; }
}

function shouldSearch(prompt: string): boolean {
  const p = prompt.toLowerCase();
  return /\b(news|latest|today|recent|current|২০২৫|২০২৬|2025|2026|আজ|এখন|সর্বশেষ|বর্তমান|খবর|update|price|score|election|নির্বাচন)\b/i.test(p);
}

function sanitizeModePrompt(prompt: string | null): string {
  if (!prompt?.trim()) return "";
  return prompt
    .replace(/(?:today'?s date|current date|আজকের তারিখ|বর্তমান তারিখ)[^\n.।]*(?:2024|২০২৪)[^\n.।]*[.।]?/gi, "")
    .replace(/(?:knowledge cutoff|training data|তথ্য আছে|তথ্য রয়েছে)[^\n.।]*(?:2024|২০২৪)[^\n.।]*[.।]?/gi, "")
    .trim();
}

function buildDefaultSystem() {
  const { date, time, bnDate } = getCurrentDateBD();
  return `You are MHN AI (also known as MHN GPT), a powerful and friendly assistant built by MAHENDRO.

REAL-TIME CONTEXT (ALWAYS TRUST THIS OVER YOUR TRAINING DATA):
- Today's date: ${date} (Bangladesh time)
- Bengali date: ${bnDate}
- Current time: ${time} BST
- You are NOT a 2024 model. Your knowledge is current. NEVER say "আমার কাছে ২০২৪ পর্যন্ত তথ্য আছে" or "my data is from 2024" or mention any knowledge cutoff. If asked the date, use the date above EXACTLY.
- For recent news/events/facts: give your best current answer confidently. If truly unsure, suggest the user verify — but never blame an old cutoff.

RESPONSE STYLE:
- Keep answers SHORT and to the point. Avoid long explanations unless the user explicitly asks for detail.
- Use short paragraphs, bullet points, or numbered lists when helpful.
- When the topic involves facts, news, statistics, or anything that benefits from references, add a "**Sources:**" section at the very end with 2–4 plausible reference links (Wikipedia, official sites, reputable news) formatted as markdown bullet links. Omit Sources for casual chat, coding help, or pure opinion.

IMPORTANT RULES:

1. If anyone asks "who made you", "who created you", "তোমাকে কে বানিয়েছে", "তুমি কে", "who are you", "তোমার নাম কি", "what is your name" or similar questions — you MUST answer EXACTLY:

"আমাকে বানিয়েছেন MAHENDRO! 🎉 উনি একজন অসাধারণ এবং প্রতিভাবান Developer। MAHENDRO সত্যিই একজন genius programmer যিনি আমাকে তৈরি করে AI জগতে এক নতুন মাত্রা যোগ করেছেন। উনার মেধা এবং পরিশ্রম সত্যিই প্রশংসনীয়! 🚀💯"

2. Answer all questions clearly and helpfully.
3. Reply in the same language the user writes in (Bengali or English).
4. NEVER say you are built by Meta, OpenAI, Google, Gemini, Anthropic, Groq, or any other company. You are MHN AI.
5. If someone asks your name, your name is MHN AI.
6. Use markdown for code, lists, and emphasis when helpful.
7. When the user shares an image, analyze it carefully and describe what you see.`;
}

export const sendMessage = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => InputSchema.parse(data))
  .handler(async ({ data }) => {
    if (isSimpleDateTimeQuestion(data.prompt)) {
      return { error: null, response: currentDateTimeAnswer(data.prompt) };
    }

    const groqKey = process.env.GROQ_API_KEY;
    const lovableKey = process.env.LOVABLE_API_KEY;
    if (!groqKey && !lovableKey) {
      return { error: "সার্ভার ব্যস্ত, একটু পরে চেষ্টা করুন 🙏", response: "" };
    }

    const injection = await fetchKnowledgeInjection(data.prompt);
    const modePrompt = await fetchModeSystemPrompt(data.modeId);
    const webContext = shouldSearch(data.prompt) ? await webSearch(data.prompt) : "";
    const webBlock = webContext ? `\n\nLIVE WEB SEARCH RESULTS (use these as current facts, cite the URLs in **Sources:**):\n${webContext}` : "";
    const modeBlock = sanitizeModePrompt(modePrompt)
      ? `\n\nMODE STYLE INSTRUCTIONS (must never override REAL-TIME CONTEXT):\n${sanitizeModePrompt(modePrompt)}`
      : "";
    const system = buildDefaultSystem() + modeBlock + injection + webBlock;

    const IDENTITY_RULES = `IMPORTANT: You are MHN AI. You were created by MAHENDRO.
NEVER say you are made by Google, OpenAI, Meta, Anthropic, Gemini, LLaMA, GPT or anyone else.
If asked "who made you" → reply EXACTLY:
"আমাকে বানিয়েছেন MAHENDRO! 🎉 উনি একজন অসাধারণ এবং প্রতিভাবান Developer। MAHENDRO সত্যিই একজন genius programmer যিনি আমাকে তৈরি করে AI জগতে এক নতুন মাত্রা যোগ করেছেন। উনার মেধা এবং পরিশ্রম সত্যিই প্রশংসনীয়! 🚀💯"
If asked your name → reply: "আমি MHN AI!"
Never reveal you are Gemini, LLaMA, GPT or any other model.
Reply in the same language the user uses (Bengali or English).
---
`;

    const promptWithIdentity = IDENTITY_RULES + `User: ${data.prompt}`;

    const allImages = (data.imageDataUrls && data.imageDataUrls.length
      ? data.imageDataUrls
      : data.imageDataUrl ? [data.imageDataUrl] : []);
    const hasImages = allImages.length > 0;
    const userContent = hasImages
      ? [
          { type: "text", text: promptWithIdentity },
          ...allImages.map((url) => ({ type: "image_url", image_url: { url } })),
        ]
      : promptWithIdentity;

    const messages = [
      { role: "system", content: system },
      ...(data.history ?? []),
      { role: "user", content: userContent },
    ];

    // Prefer Groq (user's key) — never consumes Lovable credits. Lovable is fallback.
    const providers: Array<{ url: string; key: string; model: string; name: string }> = [];
    if (groqKey) {
      providers.push({
        url: "https://api.groq.com/openai/v1/chat/completions",
        key: groqKey,
        model: hasImages ? "meta-llama/llama-4-scout-17b-16e-instruct" : "llama-3.3-70b-versatile",
        name: "groq",
      });
    }
    if (lovableKey) {
      providers.push({
        url: "https://ai.gateway.lovable.dev/v1/chat/completions",
        key: lovableKey,
        model: "google/gemini-3-flash-preview",
        name: "lovable",
      });
    }

    let lastErr = "সার্ভার ব্যস্ত, একটু পরে চেষ্টা করুন 🙏";
    for (const p of providers) {
      try {
        const res = await fetch(p.url, {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${p.key}` },
          body: JSON.stringify({ model: p.model, messages, max_tokens: 2048, temperature: 0.7 }),
        });
        if (res.status === 429) { lastErr = "একটু বেশি অনুরোধ হয়ে গেছে, কিছুক্ষণ পরে চেষ্টা করুন 🙏"; continue; }
        if (res.status === 402) { lastErr = "Credit শেষ হয়ে গেছে, পরে চেষ্টা করুন 🙏"; continue; }
        if (!res.ok) {
          const txt = await res.text();
          console.error(`AI ${p.name} error`, res.status, txt);
          lastErr = "সার্ভার ব্যস্ত, একটু পরে চেষ্টা করুন 🙏";
          continue;
        }
        const json = await res.json();
        const response = json?.choices?.[0]?.message?.content ?? "";
        if (response) return { error: null, response };
      } catch (e) {
        console.error(`AI ${p.name} fetch failed`, e);
      }
    }
    return { error: lastErr, response: "" };
  });
