import { supabase } from "@/integrations/supabase/client";

const OAUTH_HASH_KEYS = ["access_token", "refresh_token", "expires_in", "token_type"];

export function hasOAuthHash(hash = typeof window !== "undefined" ? window.location.hash : "") {
  if (!hash.startsWith("#")) return false;
  const params = new URLSearchParams(hash.slice(1));
  return OAUTH_HASH_KEYS.some((key) => params.has(key));
}

export async function completeOAuthHashLogin() {
  if (typeof window === "undefined" || !hasOAuthHash()) return false;

  const params = new URLSearchParams(window.location.hash.slice(1));
  const access_token = params.get("access_token");
  const refresh_token = params.get("refresh_token");
  if (!access_token || !refresh_token) return false;

  try {
    const { error } = await Promise.race([
      supabase.auth.setSession({ access_token, refresh_token }),
      new Promise<never>((_, reject) => setTimeout(() => reject(new Error("OAuth session timed out")), 8000)),
    ]);
    if (error) throw error;
    return true;
  } finally {
    window.history.replaceState(null, document.title, window.location.pathname + window.location.search);
  }
}