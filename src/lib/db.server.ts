import { createClient, type SupabaseClient } from "@supabase/supabase-js";

let _ext: SupabaseClient | undefined;
let _extReady = false;

/**
 * Returns the database client for API keys.
 * Uses the user's own external database when EXTERNAL_SUPABASE_URL and
 * EXTERNAL_SUPABASE_SECRET_KEY are set and its api_keys table exists;
 * otherwise falls back to the built-in backend so the API never breaks.
 */
export async function getDb(): Promise<SupabaseClient> {
  const url = process.env.EXTERNAL_SUPABASE_URL?.trim().replace(/\/+$/, "");
  const secret = process.env.EXTERNAL_SUPABASE_SECRET_KEY?.trim();
  if (url && secret) {
    if (!_ext) {
      _ext = createClient(url, secret, {
        auth: { persistSession: false, autoRefreshToken: false },
      });
    }
    if (_extReady) return _ext;
    const { error } = await _ext.from("api_keys").select("id").limit(1);
    if (!error) {
      _extReady = true;
      return _ext;
    }
    console.error("external db not ready, using built-in backend");
  }
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin as unknown as SupabaseClient;
}
