// Shared AI reply engine for the public /api/public/ai-chat endpoint.
// No database, no accounts — pure AI assistant logic.

export type ChatMsg = { role: "user" | "assistant" | "system"; content: string };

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
  const isBn = /[ঀ-৿]/.test(prompt);
  return isBn
    ? `আজকের তারিখ: ${bnDate}\nবর্তমান সময়: ${time} BST`
    : `Today's date: ${date}\nCurrent time: ${time} BST`;
}

async function webSearch(query: string): Promise<string> {
  try {
    const htmlRes = await fetch(`https://html.duckduckgo.com/html/?q=${encodeURIComponent(query)}`, {
      headers: { "User-Agent": "Mozilla/5.0 MHN-AI-Search/1.0" },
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

function buildDefaultSystem() {
  const { date, time, bnDate } = getCurrentDateBD();
  return `You are MHN AI, a powerful and friendly assistant built by MAHENDRO.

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
6. Use markdown for code, lists, and emphasis when helpful.`;
}

export async function generateAiReply(input: {
  prompt: string;
  history?: ChatMsg[];
}): Promise<{ error: string | null; response: string }> {
  if (isSimpleDateTimeQuestion(input.prompt)) {
    return { error: null, response: currentDateTimeAnswer(input.prompt) };
  }

  const groqKey = process.env.GROQ_API_KEY;
  const lovableKey = process.env.LOVABLE_API_KEY;
  if (!groqKey && !lovableKey) {
    return { error: "সার্ভার ব্যস্ত, একটু পরে চেষ্টা করুন 🙏", response: "" };
  }

  const webContext = shouldSearch(input.prompt) ? await webSearch(input.prompt) : "";
  const webBlock = webContext ? `\n\nLIVE WEB SEARCH RESULTS (use these as current facts, cite the URLs in **Sources:**):\n${webContext}` : "";
  const system = buildDefaultSystem() + webBlock;

  const messages = [
    { role: "system", content: system },
    ...(input.history ?? []),
    { role: "user", content: input.prompt },
  ];

  const providers: Array<{ url: string; key: string; model: string; name: string }> = [];
  if (groqKey) {
    providers.push({
      url: "https://api.groq.com/openai/v1/chat/completions",
      key: groqKey,
      model: "llama-3.3-70b-versatile",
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
}
