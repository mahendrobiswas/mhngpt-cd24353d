# প্রফেশনাল Auth + Email Broadcast সিস্টেম

## ১. Username সাপোর্ট (Database)

`profiles` টেবিলে নতুন কলাম:
- `username` (text, unique, lowercase, 3-20 chars, `[a-z0-9_]` only)

ভ্যালিডেশন trigger যোগ করব যাতে duplicate বা invalid username না বসে। সাইনআপ ফর্মে real-time "available / taken" চেক হবে।

## ২. সাইনআপ ফ্লো (OTP-based)

বর্তমান email/password signup-কে দুই-ধাপ OTP ফ্লোতে পরিবর্তন:

```text
ধাপ ১ (ফর্ম):  Email + Name + Username + Password
              ↓ "Create Account"
ধাপ ২ (OTP):  Email-এ ৬-ডিজিট কোড পাঠানো হবে
              ↓ কোড দিন
        Account তৈরি + অটো-লগইন + Welcome email
```

টেকনিক্যাল: Supabase Auth-এর built-in OTP (`signInWithOtp` + `verifyOtp`) ব্যবহার করব। প্রথম ধাপে username/name/password সাময়িকভাবে hold রেখে, OTP verify হওয়ার পর `updateUser` দিয়ে password সেট ও profile-এ name/username সেভ হবে। ১০ মিনিটের মধ্যে OTP expire হবে, resend বাটন থাকবে।

**Google Sign-in** বাটনও পাশে থাকবে (managed Google OAuth — কোনো অতিরিক্ত setup লাগবে না)। Google দিয়ে এলে username auto-generate হবে (email prefix থেকে), পরে user প্রোফাইল থেকে পরিবর্তন করতে পারবে।

## ৩. Welcome Email

OTP verify হওয়ার সাথে সাথে welcome email queue-এ যাবে — branded React Email template (notify.www.mhngpt.xyz domain থেকে)। Template-এ user-এর name, dashboard link, কয়েকটা শুরু করার tip থাকবে।

## ৪. Admin Notification Broadcast

`notifications` টেবিলে নতুন কলাম:
- `send_email` (boolean, default false)
- `email_sent_at` (timestamp, nullable)
- `email_sent_count` (int, default 0)

**Admin Panel UI** (Notifications create form-এ):
- নতুন checkbox: "📧 সব ইউজারের ইমেইলে পাঠান"
- চেক করে Create দিলে — সব non-suppressed user-এর email-এ notification template পাঠাবে

**Backend**: একটি authenticated server function `broadcastNotificationEmail` থাকবে যা admin role verify করে, সব profile থেকে email নেয়, suppression list বাদ দেয়, তারপর প্রতিটাকে আলাদা message হিসেবে `transactional_emails` queue-এ enqueue করে। বড় user-base-এর জন্য batch-wise enqueue হবে যাতে timeout না হয়।

**Email template**: "notification-broadcast" — admin-এর notification title + body সুন্দরভাবে formatted, unsubscribe footer auto-append হবে।

## ৫. Email Templates যা তৈরি হবে

- `welcome.tsx` — signup-এর পর
- `notification-broadcast.tsx` — admin broadcast

দুটোই app-এর dark theme branding-এ (Body white রেখে inner accent dark)।

## টেকনিক্যাল details

- **OTP storage**: temp data (name/username/password) `sessionStorage`-এ — OTP page reload হলে বা trip-up হলে login form-এ ফিরে যাবে (আগের auth-flow safety রক্ষা)।
- **Username uniqueness**: case-insensitive unique index + trigger validation।
- **Broadcast safety**: rate-limited via existing queue (~120/min throughput, auto-retry, DLQ)। Admin UI-তে "Sent to N users" feedback।
- **Files তৈরি/edit হবে**:
  - migration: profile.username + notifications.send_email columns
  - `src/lib/email-templates/welcome.tsx` (new)
  - `src/lib/email-templates/notification-broadcast.tsx` (new)
  - `src/lib/email-templates/registry.ts` (update)
  - `src/lib/notifications.functions.ts` (broadcast server fn)
  - `src/components/signup-form.tsx` ও OTP step component (new/refactor)
  - `src/components/login-modal.tsx` (Google button + new signup flow integration)
  - Admin notification create page (checkbox যোগ)

## যা পরিবর্তন হবে না

- বর্তমান login (email+password) ঠিক যেমন আছে তেমনই কাজ করবে — শুধু signup ফ্লো নতুন।
- পুরনো user-দের username NULL থাকবে, প্রথমবার login করলে set করতে prompt আসবে।