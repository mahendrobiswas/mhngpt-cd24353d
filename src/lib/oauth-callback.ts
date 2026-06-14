import type { Session } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";

export const AUTH_CALLBACK_PATH = "/auth/callback";
const OAUTH_HASH_KEYS = ["access_token", "refresh_token", "expires_in", "token_type", "error", "error_description"];

const withTimeout = async <T,>(promise: Promise<T>, ms: number, message: string): Promise<T> => {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error(message)), ms);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
};

export function getAuthCallbackUrl() {
  if (typeof window === "undefined") return AUTH_CALLBACK_PATH;
  return `${window.location.origin}${AUTH_CALLBACK_PATH}`;
}

export function hasOAuthHash(hash = typeof window !== "undefined" ? window.location.hash : "") {
  if (!hash.startsWith("#")) return false;
  const params = new URLSearchParams(hash.slice(1));
  return OAUTH_HASH_KEYS.some((key) => params.has(key));
}

export function hasOAuthCallbackParams(href = typeof window !== "undefined" ? window.location.href : "") {
  if (!href) return false;
  const url = new URL(href);
  return url.searchParams.has("code") || url.searchParams.has("error") || hasOAuthHash(url.hash);
}

export async function completeOAuthCallback(): Promise<Session | null> {
  if (typeof window === "undefined") return null;

  const url = new URL(window.location.href);
  const hashParams = new URLSearchParams(url.hash.startsWith("#") ? url.hash.slice(1) : "");
  const callbackError = url.searchParams.get("error") || hashParams.get("error");
  if (callbackError) {
    throw new Error(url.searchParams.get("error_description") || hashParams.get("error_description") || callbackError);
  }

  const code = url.searchParams.get("code");
  if (code) {
    const { data, error } = await withTimeout(
      supabase.auth.exchangeCodeForSession(code),
      10_000,
      "OAuth code exchange timed out",
    );
    if (error) throw error;
    return data.session;
  }

  const access_token = hashParams.get("access_token");
  const refresh_token = hashParams.get("refresh_token");
  if (access_token && refresh_token) {
    const { data, error } = await withTimeout(
      supabase.auth.setSession({ access_token, refresh_token }),
      10_000,
      "OAuth token session save timed out",
    );
    if (error) throw error;
    return data.session;
  }

  const { data, error } = await withTimeout(supabase.auth.getSession(), 6_000, "Auth session read timed out");
  if (error) throw error;
  return data.session;
}

export function cleanOAuthUrl(path = AUTH_CALLBACK_PATH) {
  if (typeof window === "undefined") return;
  window.history.replaceState(null, document.title, path);
}