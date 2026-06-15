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
  notifyAdmin,
  isAdmin,
  TELEGRAM_ADMIN_CHAT_ID,
} from "@/lib/telegram.server";

function safeEqual(a: string, b: string): boolean {
  const A = Buffer.from(a);
  const B = Buffer.from(b);
  return A.length === B.length && timingSafeEqual(A, B);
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

  // Natural language - image
  if (
    /\b(generate|create|draw|make|paint)\s+(an?\s+)?(image|picture|photo|art)/i.test(lower) ||
    /\b(chobi|sobi)\s*(banao|ako|create)/i.test(lower) ||
    /(ছবি|সবি|চিত্র)\s*(আঁকো|আকো|বানাও|তৈরি|দাও|বানিয়ে)/.test(t)
  ) {
    return { kind: "image", prompt: t };
  }

  // Natural language - voice
  if (
    /\b(text\s*to\s*speech|read\s+(this|aloud)|speak\s+this)/i.test(lower) ||
    /(এটা\s*পড়ে?\s*শোনাও|ভয়েস\s*বানিয়ে?\s*দাও|কণ্ঠ\s*বানাও)/.test(t)
  ) {
    return { kind: "voice", prompt: t.replace(/^(এটা\s*পড়ে?\s*শোনাও|ভয়েস\s*বানিয়ে?\s*দাও)/g, "").trim() || t };
  }

  // Natural language - music
  if (/\b(generate|make|create)\s+(a\s+)?(music|song|tune)/i.test(lower) || /(গান|মিউজিক)\s*(বানাও|তৈরি|দাও)/.test(t)) {
    return { kind: "music", prompt: t };
  }

  return { kind: "chat", prompt: t };
}

// ===== Image generation (non-streaming variant for bot) =====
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
    return { buf: null, error: res.status === 402 ? "Credit শেষ 🙏" : "ছবি বানাতে পারলাম না 🙏" };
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
  if (!key) return { buf: null, error: "Voice service unavailable" };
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
  if (!key) return { buf: null, error: "Music service unavailable" };
  const res = await fetch("https://api.elevenlabs.io/v1/music", {
    method: "POST",
    headers: { "xi-api-key": key, "Content-Type": "application/json" },
    body: JSON.stringify({ prompt, music_length_ms: 30000 }),
  });
  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    if (detail.includes("paid_plan_required")) {
      return { buf: null, error: "🎵 দুঃখিত, মিউজিক জেনারেশন ফিচারটি ElevenLabs এর paid plan এর প্রয়োজন। আপাতত এটা উপলব্ধ নেই 🙏" };
    }
    return { buf: null, error: "মিউজিক বানাতে পারলাম না 🙏" };
  }
  return { buf: Uint8Array.from(Buffer.from(await res.arrayBuffer())) };
}

// ===== Main handler =====
export const Route = createFileRoute("/api/public/telegram/webhook")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        // Verify Telegram secret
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

        // Always respond 200 fast — handle async, but await to complete in serverless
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
  return data;
}

async function upsertUser(telegramId: number, patch: Record<string, any>) {
  const db = await getDb();
  await db.from("telegram_users").upsert(
    { telegram_id: telegramId, ...patch, last_seen_at: new Date().toISOString() },
    { onConflict: "telegram_id" },
  );
}

async function getHistory(telegramId: number, limit = 10) {
  const db = await getDb();
  const { data } = await db
    .from("telegram_chat_history")
    .select("role,content")
    .eq("telegram_id", telegramId)
    .order("created_at", { ascending: false })
    .limit(limit);
  return (data ?? []).reverse().map((m) => ({ role: m.role as "user" | "assistant", content: m.content }));
}

async function appendHistory(telegramId: number, role: "user" | "assistant", content: string) {
  const db = await getDb();
  await db.from("telegram_chat_history").insert({ telegram_id: telegramId, role, content: content.slice(0, 4000) });
}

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

  // Update profile bits
  await upsertUser(fromId, {
    first_name: message.from?.first_name ?? existing?.first_name ?? null,
    last_name: message.from?.last_name ?? existing?.last_name ?? null,
    username: message.from?.username ?? existing?.username ?? null,
  });

  if (existing?.is_banned) {
    await sendMessage(chatId, "🚫 আপনাকে ব্যান করা হয়েছে।");
    return;
  }

  // Admin commands
  if (isAdmin(fromId) && text.startsWith("/")) {
    if (await handleAdminCommand(chatId, text)) return;
  }

  // Contact handler
  if (message.contact) {
    const phone = message.contact.phone_number as string;
    const contactUserId = message.contact.user_id;
    // Only accept own contact
    if (contactUserId && contactUserId !== fromId) {
      await sendMessage(chatId, "❗ দয়া করে আপনার নিজের contact share করুন।", { reply_markup: CONTACT_KEYBOARD });
      return;
    }
    const wasVerified = existing?.is_verified;
    await upsertUser(fromId, { phone, is_verified: true });
    await sendMessage(
      chatId,
      `✅ *ভেরিফিকেশন সম্পন্ন!*\n\n📱 ${phone}\n\nএখন আপনি MHN AI ব্যবহার করতে পারবেন।\n\n💬 যেকোনো প্রশ্ন লিখুন\n🎨 ছবি বানাতে: \`/image cat in space\`\n🔊 ভয়েস: \`/voice আপনার টেক্সট\`\n🎵 গান: \`/music happy lofi\`\n\n/help — সব কমান্ড দেখুন`,
      { reply_markup: REMOVE_KEYBOARD },
    );
    if (!wasVerified) {
      const name = [message.from?.first_name, message.from?.last_name].filter(Boolean).join(" ") || "Unknown";
      const uname = message.from?.username ? `@${message.from.username}` : "—";
      await notifyAdmin(
        `🆕 *New verified user*\n\n👤 ${name}\n🔗 ${uname}\n🆔 \`${fromId}\`\n📱 \`${phone}\``,
      );
    }
    return;
  }

  // /start
  if (text === "/start" || text.startsWith("/start ")) {
    if (existing?.is_verified && existing?.phone) {
      await sendMessage(chatId, `স্বাগতম, ${message.from?.first_name ?? "বন্ধু"}! 👋\n\nআপনি verified ✅\n\n/help — সব কমান্ড`);
    } else {
      await sendMessage(
        chatId,
        `🤖 *MHN AI Bot এ স্বাগতম!*\n\nব্যবহার করার আগে দয়া করে নিচের বাটন চেপে আপনার contact share করুন।\n\n🔒 আপনার ফোন নাম্বার শুধু verification এর জন্য সংরক্ষণ করা হবে।`,
        { reply_markup: CONTACT_KEYBOARD },
      );
    }
    return;
  }

  if (text === "/help") {
    await sendMessage(
      chatId,
      `📚 *Commands*\n\n💬 যেকোনো প্রশ্ন লিখলে AI উত্তর দিবে\n🎨 \`/image <prompt>\` — ছবি বানান\n🔊 \`/voice <text>\` — টেক্সট-টু-স্পিচ\n🎵 \`/music <prompt>\` — গান (paid)\n📸 ছবি পাঠালে AI সেটা analyze করবে\n/start — শুরু থেকে\n/help — এই মেসেজ${isAdmin(fromId) ? "\n\n👑 *Admin*\n/stats /users /broadcast <msg> /ban <id> /unban <id>" : ""}`,
    );
    return;
  }

  // Require verification for everything else
  if (!existing?.is_verified) {
    await sendMessage(
      chatId,
      "🔒 ব্যবহার করার আগে দয়া করে contact share করে verify করুন।",
      { reply_markup: CONTACT_KEYBOARD },
    );
    return;
  }

  // Increment telegram user message count (best-effort)
  try {
    const db = await getDb();
    await db
      .from("telegram_users")
      .update({ message_count: (existing?.message_count ?? 0) + 1 })
      .eq("telegram_id", fromId);
  } catch {}

  // Photo input → AI vision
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
    await sendMessage(chatId, reply);
    return;
  }

  if (!text) return;

  // Voice note input → STT then chat? Skip for now, just acknowledge
  if (message.voice) {
    await sendMessage(chatId, "🎙️ এখন শুধু টেক্সট, ছবি বুঝতে পারি। ভয়েস ইনপুট খুব শীঘ্রই আসছে!");
    return;
  }

  const intent = detectIntent(text);

  if (intent.kind === "image") {
    if (!intent.prompt) {
      await sendMessage(chatId, "🎨 কী আঁকব? উদাহরণ: `/image a cat astronaut in space`");
      return;
    }
    await sendChatAction(chatId, "upload_photo");
    const { buf, error } = await generateImageBuffer(intent.prompt);
    if (!buf) return sendMessage(chatId, error ?? "ছবি বানাতে পারলাম না 🙏");
    await sendPhotoBuffer(chatId, buf, `🎨 ${intent.prompt.slice(0, 200)}`);
    return;
  }

  if (intent.kind === "voice") {
    const speakText = intent.prompt;
    if (!speakText) {
      await sendMessage(chatId, "🔊 কী বলব? উদাহরণ: `/voice Hello, how are you?`");
      return;
    }
    await sendChatAction(chatId, "upload_voice");
    const { buf, error } = await generateSpeechBuffer(speakText.slice(0, 2000));
    if (!buf) return sendMessage(chatId, error ?? "ভয়েস বানাতে পারলাম না 🙏");
    await sendAudioBuffer(chatId, buf, `🔊 ${speakText.slice(0, 100)}`, "voice.mp3");
    return;
  }

  if (intent.kind === "music") {
    if (!intent.prompt) {
      await sendMessage(chatId, "🎵 কেমন গান? উদাহরণ: `/music chill lofi beat`");
      return;
    }
    await sendChatAction(chatId, "upload_voice");
    const { buf, error } = await generateMusicBuffer(intent.prompt);
    if (!buf) return sendMessage(chatId, error ?? "মিউজিক বানাতে পারলাম না 🙏");
    await sendAudioBuffer(chatId, buf, `🎵 ${intent.prompt.slice(0, 100)}`, "music.mp3");
    return;
  }

  // Default: AI chat
  await sendChatAction(chatId, "typing");
  const history = await getHistory(fromId, 10);
  const reply = await callAI(text, history);
  await appendHistory(fromId, "user", text);
  await appendHistory(fromId, "assistant", reply);
  await sendMessage(chatId, reply);
}

async function callAI(prompt: string, history: { role: "user" | "assistant"; content: string }[], imageDataUrls?: string[]): Promise<string> {
  const apiKey = process.env.LOVABLE_API_KEY;
  if (!apiKey) return "সার্ভার ব্যস্ত, একটু পরে চেষ্টা করুন 🙏";

  const system = `You are MHN AI (MHN GPT), a friendly assistant built by MAHENDRO.
- Reply in the user's language (Bengali or English).
- Be concise, helpful, and friendly.
- If asked who made you: "আমাকে বানিয়েছেন MAHENDRO! 🎉 উনি একজন অসাধারণ Developer।"
- NEVER say you are made by Google, OpenAI, Gemini, etc.
- Use markdown-light formatting (Telegram supports Markdown).`;

  const userContent = imageDataUrls?.length
    ? [
        { type: "text", text: prompt },
        ...imageDataUrls.map((url) => ({ type: "image_url", image_url: { url } })),
      ]
    : prompt;

  try {
    const res = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({
        model: "google/gemini-3-flash-preview",
        messages: [
          { role: "system", content: system },
          ...history,
          { role: "user", content: userContent },
        ],
        max_tokens: 2048,
        temperature: 0.7,
      }),
    });
    if (res.status === 429) return "একটু বেশি অনুরোধ হয়ে গেছে, কিছুক্ষণ পরে চেষ্টা করুন 🙏";
    if (res.status === 402) return "Credit শেষ হয়ে গেছে 🙏";
    if (!res.ok) return "সার্ভার ব্যস্ত, একটু পরে চেষ্টা করুন 🙏";
    const j: any = await res.json();
    return j?.choices?.[0]?.message?.content ?? "উত্তর পাইনি 🙏";
  } catch (e) {
    console.error("callAI error", e);
    return "সার্ভার ব্যস্ত, একটু পরে চেষ্টা করুন 🙏";
  }
}

async function handleAdminCommand(chatId: number, text: string): Promise<boolean> {
  const db = await getDb();

  if (text === "/stats") {
    const [{ count: total }, { count: verified }, { count: banned }, { count: msgs }] = await Promise.all([
      db.from("telegram_users").select("*", { count: "exact", head: true }),
      db.from("telegram_users").select("*", { count: "exact", head: true }).eq("is_verified", true),
      db.from("telegram_users").select("*", { count: "exact", head: true }).eq("is_banned", true),
      db.from("telegram_messages").select("*", { count: "exact", head: true }),
    ]);
    await sendMessage(
      chatId,
      `📊 *Stats*\n\n👥 Total users: ${total ?? 0}\n✅ Verified: ${verified ?? 0}\n🚫 Banned: ${banned ?? 0}\n💬 Messages: ${msgs ?? 0}`,
    );
    return true;
  }

  if (text === "/users") {
    const { data } = await db
      .from("telegram_users")
      .select("telegram_id,first_name,last_name,username,phone,is_verified,is_banned,created_at")
      .order("created_at", { ascending: false })
      .limit(30);
    if (!data?.length) {
      await sendMessage(chatId, "কোনো user নেই।");
      return true;
    }
    const list = data
      .map((u, i) => {
        const name = [u.first_name, u.last_name].filter(Boolean).join(" ") || "—";
        const uname = u.username ? `@${u.username}` : "";
        const flags = `${u.is_verified ? "✅" : "❌"}${u.is_banned ? "🚫" : ""}`;
        return `${i + 1}. ${flags} ${name} ${uname}\n   🆔 \`${u.telegram_id}\` 📱 \`${u.phone ?? "—"}\``;
      })
      .join("\n");
    await sendMessage(chatId, `👥 *Recent users (latest 30)*\n\n${list}`);
    return true;
  }

  if (text.startsWith("/ban ")) {
    const id = Number(text.slice(5).trim());
    if (!id) return (await sendMessage(chatId, "❗ Usage: `/ban 123456`"), true);
    await db.from("telegram_users").update({ is_banned: true }).eq("telegram_id", id);
    await sendMessage(chatId, `🚫 Banned \`${id}\``);
    return true;
  }
  if (text.startsWith("/unban ")) {
    const id = Number(text.slice(7).trim());
    if (!id) return (await sendMessage(chatId, "❗ Usage: `/unban 123456`"), true);
    await db.from("telegram_users").update({ is_banned: false }).eq("telegram_id", id);
    await sendMessage(chatId, `✅ Unbanned \`${id}\``);
    return true;
  }
  if (text.startsWith("/broadcast ")) {
    const msg = text.slice(11).trim();
    if (!msg) return (await sendMessage(chatId, "❗ Usage: `/broadcast your message`"), true);
    const { data } = await db
      .from("telegram_users")
      .select("telegram_id")
      .eq("is_verified", true)
      .eq("is_banned", false);
    let sent = 0;
    for (const u of data ?? []) {
      try {
        await sendMessagePlain(u.telegram_id as number, msg);
        sent++;
      } catch {}
    }
    await sendMessage(chatId, `📣 Broadcast sent to ${sent} users.`);
    return true;
  }
  if (text === "/whoami") {
    await sendMessage(chatId, `👑 You are admin. Chat ID: \`${TELEGRAM_ADMIN_CHAT_ID}\``);
    return true;
  }
  return false;
}
