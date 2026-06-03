## MHN GPT — Complete Build Plan

### Phase 1 — Logo & Visual Polish
- Upload your "TEAM MHN" image as a Lovable Asset, use it as the round logo everywhere (sidebar, loading, onboarding, AI avatar, favicon).
- Refine theme: deep navy + electric cyan/violet glow (matching the logo). Reduce excessive glow, add subtle motion polish (aurora background calmed, smooth fade transitions, sidebar slide animation, message stagger).
- Page title → "MHN GPT — Powered by MAHENDRO AI". Favicon → cropped logo.

### Phase 2 — Enable Lovable Cloud (backend)
Enable the integrated backend. Creates these tables:
- `profiles` (id→auth.users, email, name, avatar, is_pro, message_count, custom_ai_name, is_banned, created_at)
- `chats` (id, user_id, title, mode_id, created_at)
- `messages` (id, chat_id, role, content, created_at)
- `modes` (id, name, emoji, system_prompt, is_pro, order, active)
- `knowledge` (id, keyword, content)
- `settings` (key, value)
- `user_roles` + `app_role` enum + `has_role()` function for admin check
All with proper RLS + GRANTs. Seed 6 default modes.

### Phase 3 — Auth (Google + Email)
- Google OAuth via Lovable broker.
- `/auth` page (sign in / sign up).
- Root `onAuthStateChange` listener creates profile row on first sign-in (trigger).
- Login modal triggered when guest hits free-limit or clicks PRO mode.

### Phase 4 — Sidebar + Modes
- Sidebar: logo, "+ নতুন Chat" button, MODES section (loaded from DB), RECENTS (last 10 chats from DB for logged-in / localStorage for guests), bottom user card / Login button, theme toggle, logout.
- Active mode highlighted amber. PRO badge gold on PRO modes. Clicking PRO mode while guest → login modal.
- Mobile: hamburger toggle, sidebar slides in.

### Phase 5 — Chat Flow
- Server function `sendMessage(prompt, modeId, chatId)` — uses mode's system prompt, injects matching knowledge-base entries (keyword match), calls Groq, saves to DB (if logged in).
- Free guest: localStorage counter, 30 message hard limit + counter UI "X / 30 free messages used".
- Logged-in: unlimited, history persisted, accessible across devices.
- Markdown rendering (already present), typing dots, voice input via Web Speech API, mic button.
- Top bar: "Get Pro" (diamond) + voice toggle. Welcome screen tagline when no chat.
- Announcement banner from `settings` table shown at top.
- API errors → "সার্ভার ব্যস্ত, একটু পরে চেষ্টা করুন 🙏".

### Phase 6 — PRO Features
- "Get Pro" modal with feature list.
- For PRO users: chat export (PDF via jsPDF + TXT), custom AI name (settings page), PRO badge in chat header, "priority" label.
- PRO toggle currently manual via admin (no payment integration unless you ask).

### Phase 7 — Admin Panel `/admin`
- Password gate: must be logged in as `mahendrobiswas2009@gmail.com` AND enter password `You Will Die 999` (checked server-side, password stored as `ADMIN_PASSWORD` secret).
- Tabs:
  1. **Users** — list profiles, message counts, ban/unban, toggle PRO.
  2. **Modes** — CRUD on `modes` table.
  3. **Knowledge** — CRUD on `knowledge` table (keyword → content).
  4. **Announcement** — edit `settings.announcement`.
  5. **Stats** — total users, messages today, total chats.

### Phase 8 — QA
- Check responsive (mobile hamburger, desktop fixed sidebar).
- Verify auth flow, free limit, mode switching, admin gate, all CRUD.
- Bengali + English UI text throughout.

### Technical notes
- TanStack Start server functions for all DB/AI calls (no more `/api/ai` query-string route — replaced with proper `sendMessage` serverFn that takes mode + history).
- Groq stays as the provider (existing `GROQ_API_KEY` secret).
- Knowledge base injection: simple `ILIKE` keyword match, top 3 entries appended to system prompt.
- Admin password verified inside server function, never on client.

### Confirmations needed
1. **Payment integration for PRO?** Plan above sets PRO manually via admin. Want Stripe/Paddle wired in too? (adds time)
2. **Email/password auth alongside Google?** Plan includes both (Google primary).
3. **OK to drop the current `/api/ai` query-string route** in favor of the new auth-aware `sendMessage` server function?

If yes to all defaults, I'll start with Phase 1+2 (logo + Cloud enable).