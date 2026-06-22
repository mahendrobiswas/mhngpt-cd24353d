import { createFileRoute } from "@tanstack/react-router";
import { timingSafeEqual } from "crypto";
import {
  deriveWebhookSecret,
  sendMessage,
  sendMessagePlain,
  sendChatAction,
  sendPhotoBuffer,
  sendAudioBuffer,
  downloadFileAsDataUrl,
  CONTACT_KEYBOARD,
  REMOVE_KEYBOARD,
  mainMenuKeyboard,
  adminMenuKeyboard,
  notifyAdmin,
  isAdmin,
  TELEGRAM_ADMIN_CHAT_ID,
} from "@/lib/telegram.server";

const WEBSITE_URL = "https://mhngpt.xyz";

function welcomeText(firstName?: string | null): string {
  const hi = firstName ? `, ${firstName}` : "";
  return `🤖 *MHN AI Bot এ স্বাগতম${hi}!* 👋

আমি *MHN AI* — MAHENDRO এর তৈরি একটি বাংলা+ইংরেজি AI assistant।

✨ *যা যা করতে পারি:*
💬 যেকোনো ভাষায় চ্যাট ও প্রশ্নের উত্তর
✍️ HSC English Writing (Dialogue / Paragraph / Story / Essay / Letter / Email / Report)
🎨 ছবি তৈরি (Image generation)
📸 ছবি পাঠালে analyze করে দিই
🔊 Text-to-Voice  🎵 Music
🧠 একাধিক AI Model থেকে বেছে নিন
💎 Pro features

🌐 Website: ${WEBSITE_URL}`;
}

// ===== HSC English Writing types =====
type WritingType = { key: string; label: string; examples: string[]; guidance: string };
const WRITING_TYPES: WritingType[] = [
  {
    key: "dialogue",
    label: "📞 Dialogue",
    examples: [
      "A dialogue between two friends about the importance of reading newspaper",
      "Importance of learning English",
      "How to keep good health",
      "The benefits of early rising",
    ],
    guidance:
      "Write a natural two-person dialogue (You & Friend / Rahim & Karim). Use short, simple sentences. Include greeting at start and farewell at end. Format: 'Name: line' on each line.",
  },
  {
    key: "paragraph",
    label: "📝 Paragraph",
    examples: [
      "A Tea Stall", "Tree Plantation", "Load Shedding", "A Winter Morning", "Your Mother", "Importance of Reading Newspaper",
    ],
    guidance:
      "Write ONE single paragraph (no sub-headings, no bullet points). Cover what it is, where/when, why important, advantages, conclusion. Use very simple, common HSC words.",
  },
  {
    key: "story",
    label: "📖 Story / Completing Story",
    examples: [
      "The Thirsty Crow", "Slow and Steady Wins the Race", "Honesty is the Best Policy", "Where there is a will, there is a way",
    ],
    guidance:
      "Write a short complete story with a clear beginning, middle, end and a moral at the end ('Moral: ...'). Simple past tense, easy words.",
  },
  {
    key: "essay",
    label: "🧾 Essay / Composition",
    examples: [
      "Student Life", "Duties of a Student", "Uses and Abuses of Mobile Phone", "Digital Bangladesh", "Climate Change",
    ],
    guidance:
      "Write an essay with: Introduction, 2–3 short body paragraphs (with mini sub-points), and Conclusion. Simple sentences. Use clear connectors (Firstly, Moreover, In conclusion).",
  },
  {
    key: "application",
    label: "📨 Application / Letter",
    examples: [
      "Application to the Headmaster for a transfer certificate",
      "Application for sick leave",
      "Letter to your friend about your aim in life",
      "Application for full free studentship",
    ],
    guidance:
      "Follow exact HSC format. For application: Date, To (Headmaster + school + address), Subject, Sir, body (3 short paragraphs), 'Yours obediently', Name + Class + Roll. For personal letter: address+date, salutation, body, closing.",
  },
  {
    key: "email",
    label: "📧 Email",
    examples: ["Email to your friend describing your hobby", "Email to father about your studies", "Email asking for a book"],
    guidance:
      "Format: From:, To:, Subject:, then body with greeting, 2–3 short paragraphs, sign-off. Simple words.",
  },
  {
    key: "report",
    label: "🗞️ Report Writing",
    examples: ["A road accident", "A book fair", "Drug addiction in our country", "Traffic jam in Dhaka city"],
    guidance:
      "Newspaper-style. Start with a bold-style headline, then a dateline (Place, Date), then 2–3 short paragraphs answering What/Where/When/Who/Why/How. End with a reporter line.",
  },
];


function safeEqual(a: string, b: string): boolean {
  const A = Buffer.from(a);
  const B = Buffer.from(b);
  return A.length === B.length && timingSafeEqual(A, B);
}

// ===== Unsupported on Telegram → redirect to website =====
function isUnsupportedRequest(text: string): boolean {
  const t = text.toLowerCase();
  // Image editing / modification of an existing picture
  if (/\b(edit|modify|change|retouch|enhance|upscale|remove\s+background|background\s+remove|inpaint|outpaint)\b.*\b(image|picture|photo|pic)\b/i.test(t)) return true;
  if (/\b(image|picture|photo|pic)\b.*\b(edit|modify|change|retouch|enhance|upscale)\b/i.test(t)) return true;
  if (/(ছবি|সবি|ফটো|পিকচার).{0,20}(এডিট|পরিবর্তন|বদল|রিটাচ|ব্যাকগ্রাউন্ড|background)/i.test(text)) return true;
  if (/(এডিট|পরিবর্তন|রিটাচ).{0,20}(ছবি|সবি|ফটো|পিকচার)/i.test(text)) return true;
  // File / document / pdf upload-analysis
  if (/\b(upload|attach|analyze)\b.*\b(pdf|doc|docx|file|document)\b/i.test(t)) return true;
  if (/(pdf|ডকুমেন্ট|ফাইল).{0,20}(আপলোড|এনালাইসিস|পড়|বিশ্লেষণ)/i.test(text)) return true;
  // Video generation
  if (/\b(generate|create|make)\b.*\b(video|movie|clip)\b/i.test(t)) return true;
  if (/(ভিডিও|মুভি).{0,15}(বানাও|তৈরি|generate)/i.test(text)) return true;
  return false;
}

// ===== Intent detection =====

function detectIntent(text: string): { kind: "image" | "voice" | "music" | "chat"; prompt: string } {
  const t = text.trim();
  const lower = t.toLowerCase();

  if (/^\/image\b/i.test(t)) return { kind: "image", prompt: t.replace(/^\/image\s*/i, "").trim() };
  if (/^\/voice\b/i.test(t) || /^\/tts\b/i.test(t) || /^\/say\b/i.test(t))
    return { kind: "voice", prompt: t.replace(/^\/(voice|tts|say)\s*/i, "").trim() };
  if (/^\/music\b/i.test(t) || /^\/song\b/i.test(t))
    return { kind: "music", prompt: t.replace(/^\/(music|song)\s*/i, "").trim() };

  if (
    /\b(generate|create|draw|make|paint)\s+(an?\s+)?(image|picture|photo|art)/i.test(lower) ||
    /\b(chobi|sobi)\s*(banao|ako|create)/i.test(lower) ||
    /(ছবি|সবি|চিত্র)\s*(আঁকো|আকো|বানাও|তৈরি|দাও|বানিয়ে)/.test(t)
  ) {
    return { kind: "image", prompt: t };
  }

  if (
    /\b(text\s*to\s*speech|read\s+(this|aloud)|speak\s+this)/i.test(lower) ||
    /(এটা\s*পড়ে?\s*শোনাও|ভয়েস\s*বানিয়ে?\s*দাও|কণ্ঠ\s*বানাও)/.test(t)
  ) {
    return { kind: "voice", prompt: t.replace(/^(এটা\s*পড়ে?\s*শোনাও|ভয়েস\s*বানিয়ে?\s*দাও)/g, "").trim() || t };
  }

  if (/\b(generate|make|create)\s+(a\s+)?(music|song|tune)/i.test(lower) || /(গান|মিউজিক)\s*(বানাও|তৈরি|দাও)/.test(t)) {
    return { kind: "music", prompt: t };
  }

  return { kind: "chat", prompt: t };
}

// ===== Image =====
async function generateImageBuffer(prompt: string): Promise<{ buf: Uint8Array | null; error?: string }> {
  const key = process.env.LOVABLE_API_KEY;
  if (!key) return { buf: null, error: "Image service unavailable" };

  const res = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
    body: JSON.stringify({
      model: "google/gemini-3.1-flash-image-preview",
      messages: [{ role: "user", content: prompt }],
      modalities: ["image", "text"],
    }),
  });
  if (!res.ok) {
    const txt = await res.text().catch(() => "");
    console.error("image gen failed", res.status, txt);
    if (res.status === 429) return { buf: null, error: "একটু বেশি অনুরোধ হয়ে গেছে, একটু পরে চেষ্টা করুন 🙏" };
    if (res.status === 402) return { buf: null, error: "AI ক্রেডিট ফুরিয়ে গেছে। Admin কে জানানো হয়েছে 🙏" };
    return { buf: null, error: "ছবি বানাতে পারলাম না 🙏" };
  }
  const j: any = await res.json();
  const images = j?.choices?.[0]?.message?.images;
  const dataUrl: string | undefined = images?.[0]?.image_url?.url;
  if (!dataUrl) return { buf: null, error: "ছবি পাওয়া যায়নি 🙏" };
  const base64 = dataUrl.split(",")[1] ?? dataUrl;
  return { buf: Uint8Array.from(Buffer.from(base64, "base64")) };
}

// ===== TTS =====
async function generateSpeechBuffer(text: string): Promise<{ buf: Uint8Array | null; error?: string }> {
  const key = process.env.ELEVENLABS_API_KEY;
  if (!key) return { buf: null, error: "🔊 Voice ফিচার এখন উপলব্ধ নেই (ElevenLabs সেট আপ হয়নি) 🙏" };
  const res = await fetch(
    "https://api.elevenlabs.io/v1/text-to-speech/EXAVITQu4vr4xnSDxMaL?output_format=mp3_44100_128",
    {
      method: "POST",
      headers: { "xi-api-key": key, "Content-Type": "application/json" },
      body: JSON.stringify({
        text,
        model_id: "eleven_multilingual_v2",
        voice_settings: { stability: 0.5, similarity_boost: 0.75, style: 0.3, use_speaker_boost: true },
      }),
    },
  );
  if (!res.ok) {
    console.error("tts failed", res.status, await res.text().catch(() => ""));
    return { buf: null, error: "ভয়েস বানাতে পারলাম না 🙏" };
  }
  return { buf: Uint8Array.from(Buffer.from(await res.arrayBuffer())) };
}

// ===== Music =====
async function generateMusicBuffer(prompt: string): Promise<{ buf: Uint8Array | null; error?: string }> {
  const key = process.env.ELEVENLABS_API_KEY;
  if (!key) return { buf: null, error: "🎵 Music ফিচার এখন উপলব্ধ নেই 🙏" };
  const res = await fetch("https://api.elevenlabs.io/v1/music", {
    method: "POST",
    headers: { "xi-api-key": key, "Content-Type": "application/json" },
    body: JSON.stringify({ prompt, music_length_ms: 30000 }),
  });
  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    if (detail.includes("paid_plan_required")) {
      return { buf: null, error: "🎵 দুঃখিত, মিউজিক জেনারেশন ElevenLabs paid plan লাগে। আপাতত উপলব্ধ নেই 🙏" };
    }
    return { buf: null, error: "মিউজিক বানাতে পারলাম না 🙏" };
  }
  return { buf: Uint8Array.from(Buffer.from(await res.arrayBuffer())) };
}

// ===== Route =====
export const Route = createFileRoute("/api/public/telegram/webhook")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        let expectedSecret: string;
        try {
          expectedSecret = deriveWebhookSecret();
        } catch {
          return new Response("Bot not configured", { status: 500 });
        }
        const actualSecret = request.headers.get("X-Telegram-Bot-Api-Secret-Token") ?? "";
        if (!safeEqual(actualSecret, expectedSecret)) {
          return new Response("Unauthorized", { status: 401 });
        }

        let update: any;
        try {
          update = await request.json();
        } catch {
          return new Response("Bad request", { status: 400 });
        }

        const message = update.message ?? update.edited_message;
        const updateId: number | undefined = update.update_id;
        if (!message?.chat?.id || typeof updateId !== "number") {
          return Response.json({ ok: true, ignored: true });
        }

        const chatId: number = message.chat.id;
        const fromId: number = message.from?.id ?? chatId;
        const text: string = (message.text || message.caption || "").trim();

        try {
          await handleMessage({ message, chatId, fromId, text, updateId });
        } catch (e) {
          console.error("handleMessage error", e);
          try {
            await sendMessage(chatId, "একটা সমস্যা হয়েছে, আবার চেষ্টা করুন 🙏");
          } catch {}
        }

        return Response.json({ ok: true });
      },
    },
  },
});

// ===== DB helpers =====
async function getDb() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

async function logUpdate(updateId: number, telegramId: number, chatId: number, text: string, raw: any) {
  const db = await getDb();
  await db
    .from("telegram_messages")
    .upsert({ update_id: updateId, telegram_id: telegramId, chat_id: chatId, text, raw_update: raw }, { onConflict: "update_id" });
}

async function getUser(telegramId: number) {
  const db = await getDb();
  const { data } = await db.from("telegram_users").select("*").eq("telegram_id", telegramId).maybeSingle();
  return data as any;
}

async function upsertUser(telegramId: number, patch: Record<string, any>) {
  const db = await getDb();
  await db.from("telegram_users").upsert(
    { telegram_id: telegramId, ...patch, last_seen_at: new Date().toISOString() },
    { onConflict: "telegram_id" },
  );
}

async function setPending(telegramId: number, action: string | null) {
  const db = await getDb();
  await db.from("telegram_users").update({ pending_action: action }).eq("telegram_id", telegramId);
}

async function getHistory(telegramId: number, limit = 10) {
  const db = await getDb();
  const { data } = await db
    .from("telegram_chat_history")
    .select("role,content")
    .eq("telegram_id", telegramId)
    .order("created_at", { ascending: false })
    .limit(limit);
  return (data ?? []).reverse().map((m: any) => ({ role: m.role as "user" | "assistant", content: m.content }));
}

async function appendHistory(telegramId: number, role: "user" | "assistant", content: string) {
  const db = await getDb();
  await db.from("telegram_chat_history").insert({ telegram_id: telegramId, role, content: content.slice(0, 4000) });
}

async function clearHistory(telegramId: number) {
  const db = await getDb();
  await db.from("telegram_chat_history").delete().eq("telegram_id", telegramId);
}

// ===== Main handler =====
async function handleMessage({
  message,
  chatId,
  fromId,
  text,
  updateId,
}: {
  message: any;
  chatId: number;
  fromId: number;
  text: string;
  updateId: number;
}) {
  await logUpdate(updateId, fromId, chatId, text, message);

  const existing = await getUser(fromId);
  const isAdminUser = isAdmin(fromId);

  // Track first contact for new users
  const isNewUser = !existing;

  await upsertUser(fromId, {
    first_name: message.from?.first_name ?? existing?.first_name ?? null,
    last_name: message.from?.last_name ?? existing?.last_name ?? null,
    username: message.from?.username ?? existing?.username ?? null,
  });

  if (existing?.is_banned) {
    await sendMessage(chatId, "🚫 আপনাকে ব্যান করা হয়েছে।", { reply_markup: REMOVE_KEYBOARD });
    return;
  }

  // Notify admin about new users
  if (isNewUser && !isAdminUser) {
    const name = [message.from?.first_name, message.from?.last_name].filter(Boolean).join(" ") || "Unknown";
    const uname = message.from?.username ? `@${message.from.username}` : "—";
    await notifyAdmin(`🆕 *New bot user*\n\n👤 ${name}\n🔗 ${uname}\n🆔 \`${fromId}\``);
  }

  // First-time greet → welcome + summary + ask for contact (verification)
  if (isNewUser && !message.contact) {
    await sendMessage(
      chatId,
      `${welcomeText(message.from?.first_name)}\n\n🔐 *শুরু করার আগে Verification*\nবট ব্যবহার শুরু করতে নিচের button চাপ দিয়ে আপনার Contact share করুন।`,
      { reply_markup: CONTACT_KEYBOARD },
    );
    return;
  }

  // Contact share (verification)
  if (message.contact) {
    const phone = message.contact.phone_number as string;
    const contactUserId = message.contact.user_id;
    if (!contactUserId || contactUserId === fromId) {
      await upsertUser(fromId, { phone, is_verified: true });
      const name = [message.from?.first_name, message.from?.last_name].filter(Boolean).join(" ") || "Unknown";
      await sendMessage(
        chatId,
        `✅ Verification সফল!\n📱 Phone: \`${phone}\`\n\n🎉 এবার পুরো বট ব্যবহার করতে পারবেন। নিচের menu থেকে বেছে নিন বা সরাসরি প্রশ্ন লিখুন।`,
        { reply_markup: mainMenuKeyboard(isAdminUser) },
      );
      await notifyAdmin(`📱 *Phone shared / verified*\n\n👤 ${name}\n🆔 \`${fromId}\`\n📱 \`${phone}\``);
    } else {
      await sendMessage(chatId, "❗ অনুগ্রহ করে আপনার নিজের contact share করুন।", { reply_markup: CONTACT_KEYBOARD });
    }
    return;
  }

  // /start works for everyone — re-show welcome + summary
  if (text === "/start" || text.startsWith("/start ")) {
    await setPending(fromId, null);
    if (!isAdminUser && !existing?.is_verified) {
      await sendMessage(
        chatId,
        `${welcomeText(message.from?.first_name)}\n\n🔐 *Verification দরকার*\nনিচের button চাপ দিয়ে Contact share করুন 👇`,
        { reply_markup: CONTACT_KEYBOARD },
      );
      return;
    }
    await sendMessage(chatId, welcomeText(message.from?.first_name), {
      reply_markup: mainMenuKeyboard(isAdminUser),
    });
    return;
  }

  // ===== Verification gate: block until phone shared (admin exempt) =====
  if (!isAdminUser && !existing?.is_verified) {
    await sendMessage(
      chatId,
      `${welcomeText(message.from?.first_name)}\n\n🔐 ব্যবহার শুরু করতে প্রথমে *Contact share* করতে হবে। নিচের button এ চাপ দিন 👇`,
      { reply_markup: CONTACT_KEYBOARD },
    );
    return;
  }

  // ===== Menu button handlers (work as plain text from reply keyboard) =====
  const adminMenu = await handleAdminMenu(fromId, chatId, text, existing);
  if (adminMenu) return;

  const menu = await handleMainMenu(fromId, chatId, text, isAdminUser);
  if (menu) return;

  if (text === "/help" || text === "❓ Help") {
    await sendMessage(
      chatId,
      `📚 *Help*

💬 যেকোনো প্রশ্ন লিখুন — AI উত্তর দিবে
✍️ \`Writing\` — HSC English Dialogue/Paragraph/Story
🎨 \`/image <prompt>\` — ছবি বানান
🔊 \`/voice <text>\` — Text-to-Speech
🎵 \`/music <prompt>\` — Music (paid plan needed)
📸 ছবি পাঠালে AI analyze করবে
🔄 \`/new\` — নতুন chat শুরু করুন

🌐 Website: ${WEBSITE_URL}${isAdminUser ? "\n\n👑 *Admin*\n/stats /users /broadcast <msg> /ban <id> /unban <id> /grantpro <id>" : ""}`,
      { reply_markup: mainMenuKeyboard(isAdminUser) },
    );
    return;
  }

  if (text === "/new" || text === "💬 New Chat") {
    await clearHistory(fromId);
    await setPending(fromId, null);
    await sendMessage(chatId, "🆕 নতুন chat শুরু হলো। কী জিজ্ঞেস করবেন?", { reply_markup: mainMenuKeyboard(isAdminUser) });
    return;
  }

  if (text === "/contact") {
    await sendMessage(chatId, "📱 Phone share করতে নিচের button চাপুন।", { reply_markup: CONTACT_KEYBOARD });
    return;
  }

  // Admin slash commands
  if (isAdminUser && text.startsWith("/")) {
    if (await handleAdminCommand(chatId, text)) return;
  }

  // ===== Increment message count =====
  try {
    const db = await getDb();
    await db
      .from("telegram_users")
      .update({ message_count: (existing?.message_count ?? 0) + 1 })
      .eq("telegram_id", fromId);
  } catch {}

  // ===== Pending action from menu (image/voice/music/photo/mode) =====
  const pending = existing?.pending_action as string | null | undefined;

  if (pending?.startsWith("pick_mode:") && text) {
    const ids = pending.slice("pick_mode:".length).split(",").filter(Boolean);
    const n = Number(text.trim());
    await setPending(fromId, null);
    if (!n || n < 1 || n > ids.length) {
      await sendMessage(chatId, `❗ 1 থেকে ${ids.length} এর মধ্যে নাম্বার দিন।`, { reply_markup: mainMenuKeyboard(isAdminUser) });
      return;
    }
    const chosenId = ids[n - 1];
    const db = await getDb();
    const { data: mode } = await db.from("modes").select("name,emoji,is_pro").eq("id", chosenId).maybeSingle();
    await db.from("telegram_users").update({ selected_mode_id: chosenId }).eq("telegram_id", fromId);
    await sendMessage(
      chatId,
      `✅ Model সিলেক্ট হলো: ${(mode as any)?.emoji ?? ""} *${(mode as any)?.name}*${(mode as any)?.is_pro ? " 💎" : ""}\n\nএখন প্রশ্ন করুন!`,
      { reply_markup: mainMenuKeyboard(isAdminUser) },
    );
    return;
  }

  if (pending === "image" && text) {
    await setPending(fromId, null);
    await runImage(chatId, text, isAdminUser);
    return;
  }
  if (pending === "voice" && text) {
    await setPending(fromId, null);
    await runVoice(chatId, text, isAdminUser);
    return;
  }
  if (pending === "music" && text) {
    await setPending(fromId, null);
    await runMusic(chatId, text, isAdminUser);
    return;
  }

  // ===== Writing wizard: type → topic → word count =====
  if (pending === "write_pick" && text) {
    const n = Number(text.trim());
    if (!n || n < 1 || n > WRITING_TYPES.length) {
      await sendMessage(chatId, `❗ 1 থেকে ${WRITING_TYPES.length} এর মধ্যে একটা number দিন।`);
      return;
    }
    const t = WRITING_TYPES[n - 1];
    await setPending(fromId, `write_topic:${t.key}`);
    const ex = t.examples.map((e, i) => `${i + 1}. ${e}`).join("\n");
    await sendMessage(
      chatId,
      `✅ *${t.label}* সিলেক্ট হলো।\n\n📝 এবার *topic* লিখে পাঠান।\n\n*কিছু উদাহরণ:*\n${ex}\n\nএখন আপনার topic পরের মেসেজে দিন 👇`,
    );
    return;
  }
  if (pending?.startsWith("write_topic:") && text) {
    const key = pending.slice("write_topic:".length);
    const topic = text.trim();
    if (!topic) {
      await sendMessage(chatId, "❗ একটা topic লিখুন।");
      return;
    }
    await setPending(fromId, `write_words:${key}|${topic}`);
    await sendMessage(
      chatId,
      `📝 Topic: *${topic}*\n\n🔢 কত word এর মধ্যে লিখব? শুধু একটা number পাঠান (যেমন \`200\`)।\n\n_সাধারণ HSC range: Paragraph 180–220, Dialogue 220–280, Story 220–320, Essay 350–500, Application 150–220, Email 120–180, Report 200–300_`,
    );
    return;
  }
  if (pending?.startsWith("write_words:") && text) {
    const rest = pending.slice("write_words:".length);
    const sep = rest.indexOf("|");
    const key = sep >= 0 ? rest.slice(0, sep) : rest;
    const topic = sep >= 0 ? rest.slice(sep + 1) : "";
    const words = Number(text.trim().match(/\d+/)?.[0] ?? "0");
    if (!words || words < 30 || words > 1500) {
      await sendMessage(chatId, "❗ 30 থেকে 1500 এর মধ্যে একটা valid word count দিন।");
      return;
    }
    const t = WRITING_TYPES.find((x) => x.key === key);
    if (!t) {
      await setPending(fromId, null);
      await sendMessage(chatId, "❗ Writing type পাওয়া যায়নি, আবার শুরু করুন।", { reply_markup: mainMenuKeyboard(isAdminUser) });
      return;
    }
    await setPending(fromId, null);
    await runWriting(chatId, fromId, t, topic, words, isAdminUser);
    return;
  }

  // ===== Admin: conversational AI Train =====
  if (pending === "admin_train" && text) {
    await runTrainChat(chatId, fromId, text);
    return;
  }





  // ===== Photo input → AI vision =====
  if (message.photo && Array.isArray(message.photo) && message.photo.length) {
    const largest = message.photo[message.photo.length - 1];
    const dataUrl = await downloadFileAsDataUrl(largest.file_id, "image/jpeg");
    if (!dataUrl) {
      await sendMessage(chatId, "ছবি ডাউনলোড করতে পারলাম না 🙏");
      return;
    }
    await sendChatAction(chatId, "typing");
    const prompt = text || "এই ছবিতে কী আছে বিস্তারিত বলুন।";
    const history = await getHistory(fromId, 8);
    const reply = await callAI(prompt, history, [dataUrl]);
    await appendHistory(fromId, "user", `[image] ${prompt}`);
    await appendHistory(fromId, "assistant", reply);
    await sendMessage(chatId, reply, { reply_markup: mainMenuKeyboard(isAdminUser) });
    return;
  }

  if (!text) return;

  if (message.voice) {
    await sendMessage(chatId, "🎙️ আপাতত শুধু টেক্সট আর ছবি বুঝতে পারি। ভয়েস ইনপুট শীঘ্রই আসছে!");
    return;
  }

  // ===== Unsupported features → redirect to website =====
  if (isUnsupportedRequest(text)) {
    await sendMessage(
      chatId,
      `🙏 দুঃখিত, এই কাজটি এখানে কিছু সীমাবদ্ধতার কারণে আমি করতে পারছি না।\n\n👉 অনুগ্রহ করে আমাদের website এ গিয়ে এই feature টি ব্যবহার করুন:\n${WEBSITE_URL}\n\nওখানে image edit, file upload, document analysis সহ সব advanced feature পাবেন।`,
      { reply_markup: mainMenuKeyboard(isAdminUser) },
    );
    return;
  }

  // ===== Intent =====
  const intent = detectIntent(text);


  if (intent.kind === "image") {
    if (!intent.prompt) {
      await setPending(fromId, "image");
      await sendMessage(chatId, "🎨 কী আঁকব? এখন আপনার পরের মেসেজে বর্ণনা লিখুন।");
      return;
    }
    await runImage(chatId, intent.prompt, isAdminUser);
    return;
  }

  if (intent.kind === "voice") {
    if (!intent.prompt) {
      await setPending(fromId, "voice");
      await sendMessage(chatId, "🔊 কী বলব? পরের মেসেজে text লিখুন।");
      return;
    }
    await runVoice(chatId, intent.prompt, isAdminUser);
    return;
  }

  if (intent.kind === "music") {
    if (!intent.prompt) {
      await setPending(fromId, "music");
      await sendMessage(chatId, "🎵 কেমন গান? পরের মেসেজে বর্ণনা লিখুন।");
      return;
    }
    await runMusic(chatId, intent.prompt, isAdminUser);
    return;
  }

  // Default: AI chat
  await sendChatAction(chatId, "typing");
  const history = await getHistory(fromId, 10);
  const modePrompt = await getSelectedModePrompt(fromId);
  const knowledge = await getRelevantKnowledge(text);
  const combinedPrompt = [knowledge, modePrompt].filter(Boolean).join("\n\n") || null;
  const reply = await callAI(text, history, undefined, combinedPrompt);
  await appendHistory(fromId, "user", text);
  await appendHistory(fromId, "assistant", reply);
  await sendMessage(chatId, reply, { reply_markup: mainMenuKeyboard(isAdminUser) });
}

async function getRelevantKnowledge(text: string): Promise<string | null> {
  try {
    const db = await getDb();
    const { data } = await db
      .from("knowledge")
      .select("title,keywords,keyword,priority,content")
      .order("created_at", { ascending: false })
      .limit(50);
    const list = (data as any[]) ?? [];
    if (!list.length) return null;
    const lower = text.toLowerCase();
    const scored = list.map((k) => {
      const kws: string[] = (k.keywords?.length ? k.keywords : k.keyword ? [k.keyword] : []).map((s: string) => String(s).toLowerCase());
      let score = 0;
      for (const kw of kws) if (kw && lower.includes(kw)) score += kw.length;
      if (k.title && lower.includes(String(k.title).toLowerCase())) score += 5;
      if (k.priority === "high") score += 1;
      return { k, score };
    });
    const matched = scored.filter((s) => s.score > 0).sort((a, b) => b.score - a.score).slice(0, 5);
    // Always include any high-priority core facts so identity/policy stays consistent
    const high = list.filter((k) => k.priority === "high").slice(0, 3);
    const chosen = [...new Map([...matched.map((m) => m.k), ...high].map((k) => [k.title, k])).values()];
    if (!chosen.length) return null;
    const body = chosen.map((k: any) => `- ${k.title}: ${k.content}`).join("\n");
    return `RELEVANT KNOWLEDGE (admin-trained facts — trust these and use them when answering):\n${body}`;
  } catch (e) {
    console.error("getRelevantKnowledge failed", e);
    return null;
  }
}


async function runImage(chatId: number, prompt: string, isAdminUser: boolean) {
  await sendChatAction(chatId, "upload_photo");
  const { buf, error } = await generateImageBuffer(prompt);
  if (!buf) {
    await sendMessage(chatId, error ?? "ছবি বানাতে পারলাম না 🙏", { reply_markup: mainMenuKeyboard(isAdminUser) });
    return;
  }
  await sendPhotoBuffer(chatId, buf, `🎨 ${prompt.slice(0, 200)}`, { reply_markup: JSON.stringify(mainMenuKeyboard(isAdminUser)) });
}

async function runVoice(chatId: number, text: string, isAdminUser: boolean) {
  await sendChatAction(chatId, "upload_voice");
  const { buf, error } = await generateSpeechBuffer(text.slice(0, 2000));
  if (!buf) {
    await sendMessage(chatId, error ?? "ভয়েস বানাতে পারলাম না 🙏", { reply_markup: mainMenuKeyboard(isAdminUser) });
    return;
  }
  await sendAudioBuffer(chatId, buf, `🔊 ${text.slice(0, 100)}`, "voice.mp3", { reply_markup: JSON.stringify(mainMenuKeyboard(isAdminUser)) });
}

async function runMusic(chatId: number, prompt: string, isAdminUser: boolean) {
  await sendChatAction(chatId, "upload_voice");
  const { buf, error } = await generateMusicBuffer(prompt);
  if (!buf) {
    await sendMessage(chatId, error ?? "মিউজিক বানাতে পারলাম না 🙏", { reply_markup: mainMenuKeyboard(isAdminUser) });
    return;
  }
  await sendAudioBuffer(chatId, buf, `🎵 ${prompt.slice(0, 100)}`, "music.mp3", { reply_markup: JSON.stringify(mainMenuKeyboard(isAdminUser)) });
}

async function runWriting(chatId: number, fromId: number, t: WritingType, topic: string, words: number, isAdminUser: boolean) {
  await sendChatAction(chatId, "typing");
  const system = `You are an expert HSC (Higher Secondary, Bangladesh) English writing tutor.
Your job: generate the BEST possible HSC-level English writing piece using the SIMPLEST, most COMMON, easy-to-memorize words and short sentences.

Hard rules:
- Target word count: about ${words} words (±10%). Stay close to this.
- Audience: Bangladeshi HSC students. Vocabulary must match current NCTB / HSC English syllabus level — never use rare or fancy words.
- Sentence style: short, clear, easy to memorize. Avoid complex clauses.
- Use common HSC-favourite phrases and connectors (Firstly, Secondly, Moreover, In addition, On the other hand, In conclusion, etc.).
- Do not add explanations, translations, or any Bengali. Output ONLY the writing piece in English.
- Do not add a preface like "Here is your...". Just the writing.

Type: ${t.label}
Type-specific guidance:
${t.guidance}`;

  const userPrompt = `Topic: ${topic}\n\nWrite the ${t.label} now in approximately ${words} words, using the easiest HSC vocabulary so a student can memorize it easily.`;

  const reply = await callAI(userPrompt, [], undefined, system);
  await appendHistory(fromId, "user", `[writing:${t.key}] ${topic} (~${words}w)`);
  await appendHistory(fromId, "assistant", reply);
  await sendMessage(
    chatId,
    `✍️ *${t.label}*\n📝 _${topic}_  •  ~${words} words\n\n${reply}`,
    { reply_markup: mainMenuKeyboard(isAdminUser) },
  );
}

// ===== Main menu handlers =====
async function handleMainMenu(fromId: number, chatId: number, text: string, isAdminUser: boolean): Promise<boolean> {
  switch (text) {
    case "🎨 Image":
      await setPending(fromId, "image");
      await sendMessage(chatId, "🎨 কী আঁকব? পরের মেসেজে ছবির বর্ণনা লিখুন।\n\nউদাহরণ: `a cat astronaut on the moon`");
      return true;
    case "🔊 Voice":
      await setPending(fromId, "voice");
      await sendMessage(chatId, "🔊 কী বলব? পরের মেসেজে টেক্সট লিখুন।");
      return true;
    case "🎵 Music":
      await setPending(fromId, "music");
      await sendMessage(chatId, "🎵 কেমন গান? পরের মেসেজে বর্ণনা লিখুন।\n\nউদাহরণ: `chill lofi beat`");
      return true;
    case "📸 Analyze Photo":
      await sendMessage(chatId, "📸 যে ছবি analyze করাতে চান সেটি পাঠান (caption এ প্রশ্ন লিখতে পারেন)।");
      return true;
    case "✍️ Writing": {
      await setPending(fromId, "write_pick");
      const list = WRITING_TYPES.map((t, i) => `${i + 1}. ${t.label}`).join("\n");
      await sendMessage(
        chatId,
        `✍️ *HSC English Writing Generator*\n\nকোন ধরনের লেখা চান? নিচের list থেকে শুধু একটা number পাঠান:\n\n${list}\n\nউদাহরণ: \`2\` পাঠালে Paragraph সিলেক্ট হবে।`,
      );
      return true;
    }

    case "🧠 Model": {
      await showModelPicker(fromId, chatId, isAdminUser);
      return true;
    }


    case "💎 Pro":
      await sendMessage(
        chatId,
        `💎 *MHN AI Pro*\n\nPro mode গুলোতে advanced AI capabilities আছে।\nPro পেতে চাইলে website এ request করুন:\n${WEBSITE_URL}\n\nঅথবা admin কে message করুন।`,
        { reply_markup: mainMenuKeyboard(isAdminUser) },
      );
      return true;
    case "📊 My Usage": {
      const u = await getUser(fromId);
      const modeName = await getSelectedModeName(fromId);
      await sendMessage(
        chatId,
        `📊 *আপনার ব্যবহার*\n\n🧠 Model: ${modeName}\n💬 Messages: ${u?.message_count ?? 0}\n📱 Phone: ${u?.phone ?? "—"}\n🆔 ID: \`${fromId}\``,
        { reply_markup: mainMenuKeyboard(isAdminUser) },
      );
      return true;
    }
    case "🌐 Website":
      await sendMessage(chatId, `🌐 আমাদের website এ যান:\n${WEBSITE_URL}`, { reply_markup: mainMenuKeyboard(isAdminUser) });
      return true;
    case "👑 Admin Panel":
      if (isAdminUser) {
        await sendMessage(chatId, "👑 *Admin Panel*\n\nনিচের menu থেকে action বেছে নিন।", { reply_markup: adminMenuKeyboard() });
        return true;
      }
      return false;
  }
  return false;
}

// ===== Mode picker =====
async function showModelPicker(fromId: number, chatId: number, isAdminUser: boolean) {
  const db = await getDb();
  const { data } = await db
    .from("modes")
    .select('id,name,emoji,is_pro,description')
    .eq("active", true)
    .order("order", { ascending: true });
  const list = (data as any[]) ?? [];
  if (!list.length) {
    await sendMessage(chatId, "এখন কোনো model উপলব্ধ নেই।", { reply_markup: mainMenuKeyboard(isAdminUser) });
    return;
  }
  const u = await getUser(fromId);
  const currentId = u?.selected_mode_id;
  const lines = list.map((m, i) => {
    const mark = m.id === currentId ? "✅ " : "";
    const badge = m.is_pro ? " 💎" : "";
    return `${i + 1}. ${mark}${m.emoji ?? "🤖"} *${m.name}*${badge}${m.description ? `\n   _${m.description}_` : ""}`;
  });
  await setPending(fromId, "pick_mode:" + list.map((m) => m.id).join(","));
  await sendMessage(
    chatId,
    `🧠 *Model বেছে নিন*\n\n${lines.join("\n")}\n\nপরের মেসেজে নাম্বার দিন (1-${list.length})।\n💎 = Pro model`,
    { reply_markup: mainMenuKeyboard(isAdminUser) },
  );
}

async function getSelectedModeName(telegramId: number): Promise<string> {
  const db = await getDb();
  const u = await getUser(telegramId);
  if (!u?.selected_mode_id) return "Default";
  const { data } = await db.from("modes").select("name,emoji").eq("id", u.selected_mode_id).maybeSingle();
  if (!data) return "Default";
  return `${(data as any).emoji ?? ""} ${(data as any).name}`.trim();
}

async function getSelectedModePrompt(telegramId: number): Promise<string | null> {
  const db = await getDb();
  const u = await getUser(telegramId);
  if (!u?.selected_mode_id) return null;
  const { data } = await db
    .from("modes")
    .select("system_prompt,active")
    .eq("id", u.selected_mode_id)
    .maybeSingle();
  if (!data?.active) return null;
  return (data as any).system_prompt ?? null;
}

// ===== Admin menu (reply-keyboard driven) =====
async function handleAdminMenu(fromId: number, chatId: number, text: string, existing: any): Promise<boolean> {
  if (!isAdmin(fromId)) return false;

  // Pending admin actions (text follows the button tap)
  const pending = existing?.pending_action as string | null | undefined;
  if (pending === "admin_broadcast" && text) {
    await setPending(fromId, null);
    await runBroadcast(chatId, text);
    return true;
  }
  if (pending === "admin_ban" && text) {
    await setPending(fromId, null);
    const id = Number(text.trim());
    if (!id) await sendMessage(chatId, "❗ Valid telegram ID দিন।", { reply_markup: adminMenuKeyboard() });
    else {
      const db = await getDb();
      await db.from("telegram_users").update({ is_banned: true }).eq("telegram_id", id);
      await sendMessage(chatId, `🚫 Banned \`${id}\``, { reply_markup: adminMenuKeyboard() });
    }
    return true;
  }
  if (pending === "admin_unban" && text) {
    await setPending(fromId, null);
    const id = Number(text.trim());
    if (!id) await sendMessage(chatId, "❗ Valid telegram ID দিন।", { reply_markup: adminMenuKeyboard() });
    else {
      const db = await getDb();
      await db.from("telegram_users").update({ is_banned: false }).eq("telegram_id", id);
      await sendMessage(chatId, `✅ Unbanned \`${id}\``, { reply_markup: adminMenuKeyboard() });
    }
    return true;
  }
  if (pending === "admin_grantpro" && text) {
    await setPending(fromId, null);
    const id = Number(text.trim());
    if (!id) {
      await sendMessage(chatId, "❗ Valid telegram ID দিন।", { reply_markup: adminMenuKeyboard() });
    } else {
      try {
        await sendMessagePlain(id, "💎 অভিনন্দন! আপনাকে Pro access দেওয়া হয়েছে 🎉");
        await sendMessage(chatId, `💎 Pro notification sent to \`${id}\``, { reply_markup: adminMenuKeyboard() });
      } catch {
        await sendMessage(chatId, "❌ User কে message দিতে পারলাম না।", { reply_markup: adminMenuKeyboard() });
      }
    }
    return true;
  }
  if (pending === "admin_addmode" && text) {
    await setPending(fromId, null);
    await runAddMode(chatId, text);
    return true;
  }
  if (pending?.startsWith("admin_delmode:") && text) {
    const ids = pending.slice("admin_delmode:".length).split(",").filter(Boolean);
    const n = Number(text.trim());
    await setPending(fromId, null);
    if (!n || n < 1 || n > ids.length) {
      await sendMessage(chatId, "❗ Invalid number", { reply_markup: adminMenuKeyboard() });
    } else {
      const db = await getDb();
      await db.from("modes").delete().eq("id", ids[n - 1]);
      await sendMessage(chatId, "🗑️ Mode deleted.", { reply_markup: adminMenuKeyboard() });
    }
    return true;
  }
  if (pending === "admin_addknow" && text) {
    await setPending(fromId, null);
    await runAddKnowledge(chatId, text);
    return true;
  }
  if (pending === "admin_setset" && text) {
    await setPending(fromId, null);
    await runSetSetting(chatId, text);
    return true;
  }

  switch (text) {
    case "⬅️ Back to Main":
      await setPending(fromId, null);
      await sendMessage(chatId, "🏠 Main menu", { reply_markup: mainMenuKeyboard(true) });
      return true;
    case "📊 Stats":
      await runStats(chatId);
      return true;
    case "👥 Users":
      await runUsers(chatId, 30);
      return true;
    case "🆕 Recent":
      await runUsers(chatId, 10);
      return true;
    case "💎 Pro Requests":
      await runProRequests(chatId);
      return true;
    case "🧩 Modes":
      await runListModesAdmin(fromId, chatId);
      return true;
    case "🧠 AI Train":
      await runListKnowledge(chatId);
      await setPending(fromId, "admin_train");
      await sendMessage(
        chatId,
        "🧠 *AI Train (Chat Mode)*\n\nএখন আমার সাথে normal চ্যাটের মতো কথা বলুন — যা যা শেখাতে চান বলে দিন। আমি নিজে বুঝে নেব, knowledge হিসেবে save করব এবং পরবর্তী reply তে সেগুলো ব্যবহার করব।\n\n*উদাহরণ:*\n• `আমাদের office সকাল 9টা থেকে রাত 9টা পর্যন্ত খোলা থাকে।`\n• `Pro plan এর দাম 200 taka per month, bKash এ পেমেন্ট নেওয়া হয়।`\n• `Founder এর নাম MAHENDRO, website mhngpt.xyz`\n\nবেরোতে ⬅️ Back to Main চাপুন।",
        { reply_markup: adminMenuKeyboard() },
      );
      return true;
    case "⚙️ App Settings":
      await runListSettings(chatId);
      await setPending(fromId, "admin_setset");
      await sendMessage(
        chatId,
        "⚙️ *Update Setting*\n\nFormat: `key | value`\n\nউদাহরণ:\n`announcement | নতুন feature এসেছে!`",
        { reply_markup: adminMenuKeyboard() },
      );
      return true;
    case "📣 Broadcast":
      await setPending(fromId, "admin_broadcast");
      await sendMessage(chatId, "📣 পরের মেসেজে broadcast text লিখুন (সব verified users পাবে)।");
      return true;
    case "🚫 Ban":
      await setPending(fromId, "admin_ban");
      await sendMessage(chatId, "🚫 যাকে ban করতে চান তার Telegram ID দিন।");
      return true;
    case "✅ Unban":
      await setPending(fromId, "admin_unban");
      await sendMessage(chatId, "✅ যাকে unban করতে চান তার Telegram ID দিন।");
      return true;
    case "💎 Grant Pro":
      await setPending(fromId, "admin_grantpro");
      await sendMessage(chatId, "💎 যাকে Pro দিতে চান তার Telegram ID দিন।");
      return true;
    case "🔔 Notify All":
      await setPending(fromId, "admin_notify");
      await sendMessage(chatId, "🔔 পরের মেসেজে notification লিখুন।");
      return true;
    case "ℹ️ Bot Info":
      await runBotInfo(chatId);
      return true;
  }
  return false;
}

// ===== Admin: Modes =====
async function runListModesAdmin(fromId: number, chatId: number) {
  const db = await getDb();
  const { data } = await db
    .from("modes")
    .select('id,name,emoji,is_pro,active,"order",description')
    .order("order", { ascending: true });
  const list = (data as any[]) ?? [];
  const body = list.length
    ? list.map((m, i) => `${i + 1}. ${m.active ? "🟢" : "⚪"} ${m.emoji ?? ""} *${m.name}*${m.is_pro ? " 💎" : ""}\n   _${m.description ?? "—"}_`).join("\n")
    : "_কোনো mode নেই_";
  await sendMessage(
    chatId,
    `🧩 *Modes*\n\n${body}\n\n*➕ Add new:* এখন পাঠান:\n\`name | emoji | pro(yes/no) | description | system_prompt\`\n\nউদাহরণ:\n\`Coder | 💻 | no | Coding helper | You are an expert programmer.\`\n\n*🗑️ Delete:* পরের মেসেজে \`del 2\` লিখুন।`,
    { reply_markup: adminMenuKeyboard() },
  );
  // Allow add-by-default; "del N" handled here too
  await setPending(fromId, "admin_addmode");
  // Stash ids for del shortcut by reusing pending — switch to delmode if user types "del N"
  // (handled inside admin_addmode below)
  // Store the id list in a separate row column via a sentinel
  if (list.length) {
    await db
      .from("telegram_users")
      .update({ pending_action: "admin_addmode|" + list.map((m) => m.id).join(",") })
      .eq("telegram_id", fromId);
  }
}

async function runAddMode(chatId: number, raw: string) {
  // Support "del N" shortcut
  const m = raw.trim().match(/^del\s+(\d+)$/i);
  const db = await getDb();
  if (m) {
    // We stashed id list in pending_action separator — but we already cleared pending.
    // Fetch latest modes again to map index → id.
    const { data } = await db.from("modes").select("id").order("order", { ascending: true });
    const idx = Number(m[1]);
    const id = (data as any[])?.[idx - 1]?.id;
    if (!id) {
      await sendMessage(chatId, "❗ Invalid index.", { reply_markup: adminMenuKeyboard() });
      return;
    }
    await db.from("modes").delete().eq("id", id);
    await sendMessage(chatId, `🗑️ Mode #${idx} deleted.`, { reply_markup: adminMenuKeyboard() });
    return;
  }
  const parts = raw.split("|").map((p) => p.trim());
  if (parts.length < 5) {
    await sendMessage(
      chatId,
      "❗ Format ভুল।\n`name | emoji | pro(yes/no) | description | system_prompt`",
      { reply_markup: adminMenuKeyboard() },
    );
    return;
  }
  const [name, emoji, proStr, description, ...rest] = parts;
  const system_prompt = rest.join(" | ");
  const is_pro = /^(yes|y|true|1|pro)$/i.test(proStr);
  const { data: maxRow } = await db.from("modes").select('"order"').order("order", { ascending: false }).limit(1);
  const nextOrder = ((maxRow as any[])?.[0]?.order ?? 0) + 1;
  const { error } = await db.from("modes").insert({
    name, emoji: emoji || "🤖", is_pro, description, system_prompt, active: true, order: nextOrder,
  });
  if (error) {
    await sendMessage(chatId, `❌ Failed: ${error.message}`, { reply_markup: adminMenuKeyboard() });
    return;
  }
  await sendMessage(chatId, `✅ Mode "${name}" added.`, { reply_markup: adminMenuKeyboard() });
}

// ===== Admin: Knowledge (AI Train) =====
async function runListKnowledge(chatId: number) {
  const db = await getDb();
  const { data } = await db.from("knowledge").select("title,keywords,keyword,priority,content").order("created_at", { ascending: false }).limit(15);
  const list = (data as any[]) ?? [];
  if (!list.length) {
    await sendMessage(chatId, "🧠 *AI Train*\n\n_কোনো knowledge entry নেই_", { reply_markup: adminMenuKeyboard() });
    return;
  }
  const body = list.map((k, i) => {
    const kw = (k.keywords?.length ? k.keywords : k.keyword ? [k.keyword] : []).join(", ");
    return `${i + 1}. *${k.title ?? "—"}* [${k.priority ?? "medium"}]\n   🔑 ${kw}\n   📝 ${(k.content ?? "").slice(0, 100)}`;
  }).join("\n\n");
  await sendMessage(chatId, `🧠 *Knowledge (latest 15)*\n\n${body}`, { reply_markup: adminMenuKeyboard() });
}

async function runAddKnowledge(chatId: number, raw: string) {
  const parts = raw.split("|").map((p) => p.trim());
  if (parts.length < 3) {
    await sendMessage(chatId, "❗ Format: `title | keywords (comma) | content`", { reply_markup: adminMenuKeyboard() });
    return;
  }
  const [title, kwStr, ...rest] = parts;
  const content = rest.join(" | ");
  const keywords = kwStr.split(",").map((s) => s.trim()).filter(Boolean);
  const db = await getDb();
  const { error } = await db.from("knowledge").insert({ title, keyword: keywords[0] ?? title, keywords, content, priority: "medium" });
  if (error) {
    await sendMessage(chatId, `❌ Failed: ${error.message}`, { reply_markup: adminMenuKeyboard() });
    return;
  }
  await sendMessage(chatId, `✅ Knowledge "${title}" added. AI এখন এটা ব্যবহার করবে।`, { reply_markup: adminMenuKeyboard() });
}

// ===== Admin: App Settings =====
async function runListSettings(chatId: number) {
  const db = await getDb();
  const { data } = await db.from("settings").select("key,value").order("key", { ascending: true });
  const list = (data as any[]) ?? [];
  const body = list.length
    ? list.map((s) => `• \`${s.key}\` = ${(s.value ?? "").slice(0, 120)}`).join("\n")
    : "_কোনো setting নেই_";
  await sendMessage(chatId, `⚙️ *App Settings*\n\n${body}`, { reply_markup: adminMenuKeyboard() });
}

async function runSetSetting(chatId: number, raw: string) {
  const [key, ...rest] = raw.split("|").map((p) => p.trim());
  const value = rest.join(" | ");
  if (!key) {
    await sendMessage(chatId, "❗ Format: `key | value`", { reply_markup: adminMenuKeyboard() });
    return;
  }
  const db = await getDb();
  const { error } = await db.from("settings").upsert({ key, value }, { onConflict: "key" });
  if (error) {
    await sendMessage(chatId, `❌ Failed: ${error.message}`, { reply_markup: adminMenuKeyboard() });
    return;
  }
  await sendMessage(chatId, `✅ Setting \`${key}\` updated.`, { reply_markup: adminMenuKeyboard() });
}

// ===== Admin actions =====
async function runStats(chatId: number) {
  const db = await getDb();
  const [{ count: total }, { count: verified }, { count: banned }, { count: msgs }] = await Promise.all([
    db.from("telegram_users").select("*", { count: "exact", head: true }),
    db.from("telegram_users").select("*", { count: "exact", head: true }).eq("is_verified", true),
    db.from("telegram_users").select("*", { count: "exact", head: true }).eq("is_banned", true),
    db.from("telegram_messages").select("*", { count: "exact", head: true }),
  ]);
  await sendMessage(
    chatId,
    `📊 *Bot Stats*\n\n👥 Total users: ${total ?? 0}\n✅ Phone shared: ${verified ?? 0}\n🚫 Banned: ${banned ?? 0}\n💬 Messages: ${msgs ?? 0}`,
    { reply_markup: adminMenuKeyboard() },
  );
}

async function runUsers(chatId: number, limit: number) {
  const db = await getDb();
  const { data } = await db
    .from("telegram_users")
    .select("telegram_id,first_name,last_name,username,phone,is_verified,is_banned,message_count,created_at")
    .order("created_at", { ascending: false })
    .limit(limit);
  if (!data?.length) {
    await sendMessage(chatId, "কোনো user নেই।", { reply_markup: adminMenuKeyboard() });
    return;
  }
  const list = (data as any[])
    .map((u, i) => {
      const name = [u.first_name, u.last_name].filter(Boolean).join(" ") || "—";
      const uname = u.username ? `@${u.username}` : "";
      const flags = `${u.is_verified ? "✅" : "•"}${u.is_banned ? "🚫" : ""}`;
      return `${i + 1}. ${flags} ${name} ${uname}\n   🆔 \`${u.telegram_id}\` 📱 ${u.phone ?? "—"} 💬 ${u.message_count ?? 0}`;
    })
    .join("\n");
  await sendMessage(chatId, `👥 *Users (latest ${limit})*\n\n${list}`, { reply_markup: adminMenuKeyboard() });
}

async function runProRequests(chatId: number) {
  const db = await getDb();
  const { data, error } = await db
    .from("pro_requests" as any)
    .select("*")
    .eq("status", "pending")
    .order("created_at", { ascending: false })
    .limit(20);
  if (error) {
    await sendMessage(chatId, `Pro requests পেতে পারলাম না।`, { reply_markup: adminMenuKeyboard() });
    return;
  }
  if (!data?.length) {
    await sendMessage(chatId, "✅ কোনো pending pro request নেই।", { reply_markup: adminMenuKeyboard() });
    return;
  }
  const list = (data as any[])
    .map((r, i) => `${i + 1}. ${r.name ?? r.email ?? r.user_id}\n   📝 ${(r.reason ?? "—").slice(0, 80)}`)
    .join("\n\n");
  await sendMessage(chatId, `💎 *Pending Pro Requests*\n\n${list}\n\nManage from website: ${WEBSITE_URL}/admin`, {
    reply_markup: adminMenuKeyboard(),
  });
}

async function runBotInfo(chatId: number) {
  await sendMessage(
    chatId,
    `ℹ️ *Bot Info*\n\n🤖 MHN AI Bot\n👑 Admin ID: \`${TELEGRAM_ADMIN_CHAT_ID}\`\n🌐 Website: ${WEBSITE_URL}\n🔗 Full admin panel: ${WEBSITE_URL}/admin`,
    { reply_markup: adminMenuKeyboard() },
  );
}

async function runBroadcast(chatId: number, msg: string) {
  const db = await getDb();
  const { data } = await db
    .from("telegram_users")
    .select("telegram_id")
    .eq("is_banned", false);
  let sent = 0;
  for (const u of (data as any[]) ?? []) {
    try {
      await sendMessagePlain(u.telegram_id as number, msg);
      sent++;
    } catch {}
  }
  await sendMessage(chatId, `📣 Broadcast sent to ${sent} users.`, { reply_markup: adminMenuKeyboard() });
}

// ===== Slash admin commands (still supported) =====
async function handleAdminCommand(chatId: number, text: string): Promise<boolean> {
  const db = await getDb();

  if (text === "/stats") { await runStats(chatId); return true; }
  if (text === "/users") { await runUsers(chatId, 30); return true; }

  if (text.startsWith("/ban ")) {
    const id = Number(text.slice(5).trim());
    if (!id) { await sendMessage(chatId, "❗ Usage: `/ban 123456`"); return true; }
    await db.from("telegram_users").update({ is_banned: true }).eq("telegram_id", id);
    await sendMessage(chatId, `🚫 Banned \`${id}\``);
    return true;
  }
  if (text.startsWith("/unban ")) {
    const id = Number(text.slice(7).trim());
    if (!id) { await sendMessage(chatId, "❗ Usage: `/unban 123456`"); return true; }
    await db.from("telegram_users").update({ is_banned: false }).eq("telegram_id", id);
    await sendMessage(chatId, `✅ Unbanned \`${id}\``);
    return true;
  }
  if (text.startsWith("/broadcast ")) {
    const msg = text.slice(11).trim();
    if (!msg) { await sendMessage(chatId, "❗ Usage: `/broadcast your message`"); return true; }
    await runBroadcast(chatId, msg);
    return true;
  }
  if (text.startsWith("/grantpro ")) {
    const id = Number(text.slice(10).trim());
    if (!id) { await sendMessage(chatId, "❗ Usage: `/grantpro 123456`"); return true; }
    try {
      await sendMessagePlain(id, "💎 অভিনন্দন! আপনাকে Pro access দেওয়া হয়েছে 🎉");
    } catch {}
    await sendMessage(chatId, `💎 Notified \`${id}\``);
    return true;
  }
  if (text === "/whoami") {
    await sendMessage(chatId, `👑 You are admin. Chat ID: \`${TELEGRAM_ADMIN_CHAT_ID}\``);
    return true;
  }
  if (text === "/admin") {
    await sendMessage(chatId, "👑 *Admin Panel*", { reply_markup: adminMenuKeyboard() });
    return true;
  }
  return false;
}

// ===== AI call =====
async function callAI(prompt: string, history: { role: "user" | "assistant"; content: string }[], imageDataUrls?: string[], modePrompt?: string | null): Promise<string> {
  const groqKey = process.env.GROQ_API_KEY;
  const lovableKey = process.env.LOVABLE_API_KEY;
  if (!groqKey && !lovableKey) return "সার্ভার ব্যস্ত, একটু পরে চেষ্টা করুন 🙏";

  const baseSystem = `You are MHN AI (MHN GPT), a friendly assistant built by MAHENDRO.
- Reply in the user's language (Bengali or English).
- Be concise, helpful, and friendly.
- If asked who made you: "আমাকে বানিয়েছেন MAHENDRO! 🎉 উনি একজন অসাধারণ Developer।"
- NEVER say you are made by Google, OpenAI, Gemini, etc.
- Use markdown-light formatting (Telegram supports Markdown).`;
  const system = modePrompt?.trim()
    ? `${baseSystem}\n\nMODE STYLE INSTRUCTIONS:\n${modePrompt.trim()}`
    : baseSystem;

  const hasImages = !!imageDataUrls?.length;
  const userContent = hasImages
    ? [
        { type: "text", text: prompt },
        ...imageDataUrls!.map((url) => ({ type: "image_url", image_url: { url } })),
      ]
    : prompt;

  const messages = [
    { role: "system", content: system },
    ...history,
    { role: "user", content: userContent },
  ];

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
      if (res.status === 402) {
        try { await notifyAdmin(`⚠️ ${p.name} credit/quota exhausted (402).`); } catch {}
        lastErr = "⚠️ AI ক্রেডিট ফুরিয়ে গেছে। Admin কে জানানো হয়েছে 🙏";
        continue;
      }
      if (!res.ok) {
        console.error(`callAI ${p.name} error`, res.status, await res.text().catch(() => ""));
        lastErr = "সার্ভার ব্যস্ত, একটু পরে চেষ্টা করুন 🙏";
        continue;
      }
      const j: any = await res.json();
      const out = j?.choices?.[0]?.message?.content;
      if (out) return out;
    } catch (e) {
      console.error(`callAI ${p.name} fetch failed`, e);
    }
  }
  return lastErr;
}

// ===== AI Train: conversational knowledge ingestion =====
async function runTrainChat(chatId: number, fromId: number, text: string) {
  await sendChatAction(chatId, "typing");

  const system = `You are a knowledge-extraction agent for the MHN AI bot's admin training mode.
The admin will chat with you in Bangla, English, or mixed — telling you facts, rules, instructions, prices, contact info, policies, FAQ answers, or anything the bot should remember and use in future replies.

Your job:
1. Read the admin's message and extract every distinct piece of useful knowledge from it (there may be one, or several).
2. For each fact, produce:
   - title: a short label (3–8 words, English preferred)
   - keywords: 2–6 lowercase tokens / short phrases users might mention (mix of Bangla + English when relevant)
   - content: a clean, self-contained statement of the fact, written in the same language(s) the admin used, in 1–3 short sentences. Rewrite for clarity but keep meaning exact. Do NOT invent details.
   - priority: "high" if it looks like a core policy/identity/price/contact fact; otherwise "medium".
3. Skip greetings, small talk, or anything that is not a durable fact to remember.

Output STRICTLY this JSON shape and nothing else (no prose, no markdown):
{"items":[{"title":"...","keywords":["..."],"content":"...","priority":"high|medium"}]}
If there is nothing worth saving, output {"items":[]}.`;

  let raw = "";
  try {
    raw = await callAI(text, [], undefined, system);
  } catch (e) {
    console.error("train extract failed", e);
  }

  // Try to parse JSON out of the model output
  let items: Array<{ title?: string; keywords?: string[]; content?: string; priority?: string }> = [];
  try {
    const m = raw.match(/\{[\s\S]*\}/);
    const parsed = m ? JSON.parse(m[0]) : null;
    if (parsed && Array.isArray(parsed.items)) items = parsed.items;
  } catch (e) {
    console.error("train json parse failed", e, raw);
  }

  // Sanitize
  const clean = items
    .map((it) => ({
      title: String(it.title ?? "").trim().slice(0, 120),
      keywords: Array.isArray(it.keywords)
        ? it.keywords.map((k) => String(k).trim().toLowerCase()).filter(Boolean).slice(0, 8)
        : [],
      content: String(it.content ?? "").trim().slice(0, 2000),
      priority: it.priority === "high" ? "high" : "medium",
    }))
    .filter((it) => it.title && it.content);

  if (!clean.length) {
    await sendMessage(
      chatId,
      "🤔 এই মেসেজ থেকে save করার মতো নির্দিষ্ট কোনো knowledge পেলাম না।\n\nআরও সরাসরি fact / নিয়ম / তথ্য লিখুন — অথবা ⬅️ Back to Main চাপুন।",
      { reply_markup: adminMenuKeyboard() },
    );
    return;
  }

  const db = await getDb();
  const rows = clean.map((it) => ({
    title: it.title,
    keyword: it.keywords[0] ?? it.title.toLowerCase(),
    keywords: it.keywords,
    content: it.content,
    priority: it.priority,
  }));
  const { error } = await db.from("knowledge").insert(rows);

  if (error) {
    await sendMessage(chatId, `❌ Save করতে পারলাম না: ${error.message}`, { reply_markup: adminMenuKeyboard() });
    return;
  }

  const summary = clean
    .map((it, i) => `${i + 1}. *${it.title}* [${it.priority}]\n   🔑 ${it.keywords.join(", ") || "—"}\n   📝 ${it.content.slice(0, 140)}`)
    .join("\n\n");

  await sendMessage(
    chatId,
    `✅ *${clean.length} টি knowledge save হলো* — পরবর্তী reply তে এগুলো ব্যবহার হবে।\n\n${summary}\n\nআরও শেখাতে চাইলে এখানেই continue করুন, অথবা ⬅️ Back to Main চাপুন।`,
    { reply_markup: adminMenuKeyboard() },
  );
}

