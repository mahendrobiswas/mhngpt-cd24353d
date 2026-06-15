# Telegram Bot Integration Plan

আমি আপনার MHN GPT কে একটা Telegram bot হিসেবেও চালু করব। নিচে কী হবে এবং কীভাবে হবে তা ব্যাখ্যা করছি।

## ইউজার ফ্লো

1. **নতুন ইউজার `/start` চাপলে** → bot তাকে "Share your contact" বাটন দেখাবে (Telegram-এর built-in contact share)।
2. ইউজার contact share করলে → তার **phone number, Telegram ID, নাম** ডাটাবেসে সেভ হবে এবং সে verified হয়ে যাবে।
3. এরপর সে স্বাভাবিক চ্যাট করতে পারবে — টেক্সট, ছবি জেনারেট, ভয়েস, মিউজিক ইত্যাদি (যা website-এ আছে)।
4. প্রতিটা নতুন verified user-এর তথ্য (নাম + ফোন + Telegram ID) **admin chat ID `8793212326`**-এ একটা নোটিফিকেশন আকারে পাঠানো হবে।
5. Admin চাইলে `/users`, `/broadcast <message>`, `/ban <id>`, `/stats` ইত্যাদি কমান্ড দিয়ে কন্ট্রোল করতে পারবে।

## ফিচার ম্যাপিং (website → bot)

| Website | Telegram bot |
|---|---|
| টেক্সট চ্যাট (Gemini) | সাধারণ মেসেজ পাঠালে রিপ্লাই |
| ছবি জেনারেট | `/image <prompt>` বা "ছবি আঁকো ..." |
| ভয়েস (TTS) | `/voice <text>` |
| মিউজিক | `/music <prompt>` (paid plan error হলে friendly মেসেজ) |
| ছবি পাঠালে edit/analyze | photo + caption |

## টেকনিক্যাল সেটআপ

1. **Database migration** — নতুন টেবিল:
   - `telegram_users` (telegram_id PK, phone, first_name, last_name, username, is_verified, is_banned, created_at)
   - `telegram_messages` (update_id PK, telegram_id, text, raw_update, created_at) — idempotency
2. **Bot token storage** — `TELEGRAM_BOT_TOKEN` ও `TELEGRAM_ADMIN_CHAT_ID` সিক্রেট হিসেবে যোগ করা হবে (আপনি token শেয়ার করেছেন, আমি সরাসরি secret-এ সেট করে দেবো; admin id কোডে env দিয়ে রাখব)।
3. **Webhook endpoint** — `src/routes/api/public/telegram/webhook.ts`:
   - `X-Telegram-Bot-Api-Secret-Token` verify
   - `/start`, contact handler, `/image`, `/voice`, `/music`, plain text → existing `ai.functions`, `generate-image`, `generate-speech`, `generate-music` reuse
   - admin commands gate by `telegram_id === ADMIN_CHAT_ID`
4. **Helper** — `src/lib/telegram.server.ts`: `sendMessage`, `sendPhoto`, `sendAudio`, `sendChatAction`, `notifyAdmin`, `downloadFile`.
5. **Webhook registration** — deploy হওয়ার পর আমি sandbox থেকে `setWebhook` কল করব stable URL `https://project--a1218706-223f-44a4-8222-e3c59b919ea4-dev.lovable.app/api/public/telegram/webhook`-এ।
6. **Admin panel (website)** — existing `/admin` route-এ একটা নতুন "Telegram Users" ট্যাব যোগ করা হবে — list, ban/unban, broadcast।

## সিকিউরিটি

- Bot token শুধু server-side এ থাকবে (secret), কোথাও frontend-এ আসবে না।
- Webhook signature verify (Telegram-এর secret_token derive করা bot token থেকে)।
- শুধু verified (contact shared) user-রা AI ফিচার ইউজ করতে পারবে।
- `pro_requests` / free-limit logic Telegram side-এ reuse করা হবে (per telegram_id)।

## আপনার থেকে কী লাগবে

- Bot token দিয়েছেন ✅
- Admin chat ID দিয়েছেন ✅
- শুধু **confirm করলেই** আমি secret-এ টোকেন সেট করে কাজ শুরু করব।

---

**Approve করলে আমি শুরু করব।** কোনো অংশ বদলাতে চাইলে বলুন (যেমন: contact share বাধ্যতামূলক না করে optional রাখা, বা admin commands বাড়ানো)।