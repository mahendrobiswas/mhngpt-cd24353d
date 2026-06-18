// Server-only Telegram helpers. Never import from client code.
import { createHash } from "crypto";

export const TELEGRAM_ADMIN_CHAT_ID = 8793212326;

const API = (token: string) => `https://api.telegram.org/bot${token}`;

export function getBotToken(): string {
  const t = process.env.TELEGRAM_BOT_TOKEN;
  if (!t) throw new Error("TELEGRAM_BOT_TOKEN not configured");
  return t;
}

/** Stable secret_token used in setWebhook + verified on each webhook hit. */
export function deriveWebhookSecret(token: string = getBotToken()): string {
  return createHash("sha256").update(`tg-webhook:${token}`).digest("base64url");
}

async function tgCall(method: string, body: unknown): Promise<any> {
  const token = getBotToken();
  const res = await fetch(`${API(token)}/${method}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || json.ok === false) {
    console.error(`Telegram ${method} failed`, res.status, json);
  }
  return json;
}

const MAX_LEN = 4000;
function chunk(text: string): string[] {
  if (text.length <= MAX_LEN) return [text];
  const out: string[] = [];
  let s = text;
  while (s.length > MAX_LEN) {
    let cut = s.lastIndexOf("\n", MAX_LEN);
    if (cut < 1000) cut = MAX_LEN;
    out.push(s.slice(0, cut));
    s = s.slice(cut);
  }
  if (s) out.push(s);
  return out;
}

export async function sendMessage(
  chat_id: number,
  text: string,
  extra: Record<string, unknown> = {},
) {
  const parts = chunk(text);
  for (let i = 0; i < parts.length; i++) {
    // Try markdown first; fall back to plain on failure
    const res = await tgCall("sendMessage", {
      chat_id,
      text: parts[i],
      parse_mode: "Markdown",
      ...(i === parts.length - 1 ? extra : {}),
    });
    if (res?.ok === false) {
      await tgCall("sendMessage", {
        chat_id,
        text: parts[i],
        ...(i === parts.length - 1 ? extra : {}),
      });
    }
  }
}

export async function sendMessagePlain(chat_id: number, text: string, extra: Record<string, unknown> = {}) {
  for (const part of chunk(text)) {
    await tgCall("sendMessage", { chat_id, text: part, ...extra });
  }
}

export async function sendChatAction(chat_id: number, action: "typing" | "upload_photo" | "upload_voice" | "record_voice" | "upload_document") {
  await tgCall("sendChatAction", { chat_id, action });
}

export async function sendPhotoBuffer(chat_id: number, photo: Uint8Array, caption?: string, extra: Record<string, unknown> = {}) {
  const token = getBotToken();
  const fd = new FormData();
  fd.append("chat_id", String(chat_id));
  if (caption) fd.append("caption", caption);
  fd.append("photo", new Blob([photo as BlobPart], { type: "image/png" }), "image.png");
  for (const [k, v] of Object.entries(extra)) fd.append(k, typeof v === "string" ? v : JSON.stringify(v));
  const res = await fetch(`${API(token)}/sendPhoto`, { method: "POST", body: fd });
  if (!res.ok) console.error("sendPhoto failed", res.status, await res.text().catch(() => ""));
}

export async function sendAudioBuffer(chat_id: number, audio: Uint8Array, caption?: string, filename = "audio.mp3", extra: Record<string, unknown> = {}) {
  const token = getBotToken();
  const fd = new FormData();
  fd.append("chat_id", String(chat_id));
  if (caption) fd.append("caption", caption);
  fd.append("audio", new Blob([audio as BlobPart], { type: "audio/mpeg" }), filename);
  for (const [k, v] of Object.entries(extra)) fd.append(k, typeof v === "string" ? v : JSON.stringify(v));
  const res = await fetch(`${API(token)}/sendAudio`, { method: "POST", body: fd });
  if (!res.ok) console.error("sendAudio failed", res.status, await res.text().catch(() => ""));
}

export async function getFileUrl(file_id: string): Promise<string | null> {
  const token = getBotToken();
  const res = await tgCall("getFile", { file_id });
  const path = res?.result?.file_path;
  if (!path) return null;
  return `https://api.telegram.org/file/bot${token}/${path}`;
}

export async function downloadFileAsDataUrl(file_id: string, mime = "image/jpeg"): Promise<string | null> {
  const url = await getFileUrl(file_id);
  if (!url) return null;
  const r = await fetch(url);
  if (!r.ok) return null;
  const buf = Buffer.from(await r.arrayBuffer());
  return `data:${mime};base64,${buf.toString("base64")}`;
}

// ============ Reply keyboards ============

export const CONTACT_KEYBOARD = {
  keyboard: [[{ text: "📱 Share my contact", request_contact: true }]],
  resize_keyboard: true,
  one_time_keyboard: true,
};

export const REMOVE_KEYBOARD = { remove_keyboard: true };

export function mainMenuKeyboard(isAdminUser: boolean) {
  const rows: Array<Array<{ text: string }>> = [
    [{ text: "💬 New Chat" }, { text: "🧠 Model" }],
    [{ text: "✍️ Writing" }, { text: "📸 Analyze Photo" }],
    [{ text: "🎨 Image" }, { text: "🔊 Voice" }],
    [{ text: "🎵 Music" }, { text: "💎 Pro" }],
    [{ text: "📊 My Usage" }, { text: "❓ Help" }],
    [{ text: "🌐 Website" }],
  ];
  if (isAdminUser) rows.push([{ text: "👑 Admin Panel" }]);
  return { keyboard: rows, resize_keyboard: true, is_persistent: true };
}

export function adminMenuKeyboard() {
  return {
    keyboard: [
      [{ text: "📊 Stats" }, { text: "👥 Users" }],
      [{ text: "🆕 Recent" }, { text: "💎 Pro Requests" }],
      [{ text: "🧩 Modes" }, { text: "🧠 AI Train" }],
      [{ text: "⚙️ App Settings" }, { text: "📣 Broadcast" }],
      [{ text: "🚫 Ban" }, { text: "✅ Unban" }],
      [{ text: "💎 Grant Pro" }, { text: "🔔 Notify All" }],
      [{ text: "ℹ️ Bot Info" }, { text: "⬅️ Back to Main" }],
    ],
    resize_keyboard: true,
    is_persistent: true,
  };
}

export async function notifyAdmin(text: string) {
  try {
    await sendMessage(TELEGRAM_ADMIN_CHAT_ID, text);
  } catch (e) {
    console.error("notifyAdmin failed", e);
  }
}

export function isAdmin(telegram_id: number): boolean {
  return telegram_id === TELEGRAM_ADMIN_CHAT_ID;
}
