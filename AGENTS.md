
- API keys DB: always access via `getDb()` in `src/lib/db.server.ts` — uses the user's own external database (EXTERNAL_SUPABASE_URL / EXTERNAL_SUPABASE_SECRET_KEY) when its `api_keys` table exists, else the built-in backend, so the API never breaks during migration.
