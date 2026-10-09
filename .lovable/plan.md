# Public AI Chat API Endpoint

## Status: Already implemented and tested

This feature was built in the previous step. This plan documents what exists and what remains (publishing).

## What exists

1. **Endpoint**: `POST /api/public/ai-chat` (`src/routes/api/public/ai-chat.ts`)
   - Accepts JSON body: `message` (required), `history` (optional, max 40 messages), `secret_key` (optional), `modeId` (optional)
   - Auth: `CHAT_API_SECRET` checked from `Authorization: Bearer <key>` header, `X-API-Key` header, or body `secret_key` — timing-safe comparison, 401 on mismatch
   - CORS enabled (`OPTIONS` handler + headers) so any bot/server can call it
   - Returns `{ "success": true, "reply": "..." }` or `{ "success": false, "error": "..." }`

2. **Shared AI engine**: `src/lib/ai-core.server.ts`
   - Full project AI logic extracted from `src/lib/ai.functions.ts` (which now delegates to it)
   - Uses Groq API key (no Lovable credits), Lovable as fallback
   - Includes admin-trained knowledge injection, modes system prompts, web search, identity rules, Bengali date/time handling

3. **Secret**: `CHAT_API_SECRET` generated and stored (48-char random)

## Verified

- TypeScript compiles clean
- No key → 401; wrong key → 401 `{"success":false,"error":"Unauthorized"}`
- Correct key → 200 `{"success":true,"reply":"আমি MHN AI!"}`

## Remaining step

- Publish the site so the endpoint is live on `https://mhngpt.xyz/api/public/ai-chat`

## Usage for the Telegram bot

```text
POST https://mhngpt.xyz/api/public/ai-chat
Authorization: Bearer <CHAT_API_SECRET>
Content-Type: application/json

{ "message": "user question", "history": [] }
```

Secret value: copy from Project Settings → Secrets → CHAT_API_SECRET.
