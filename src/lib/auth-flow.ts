import { supabase } from "@/integrations/supabase/client";

const AUTH_RETURN_TO_KEY = "mhn-auth-return-to";

export type OAuthResult = {
  error?: Error | { message?: string } | null;
  redirected?: boolean;
};

export const getAuthReturnPath = () => {
  if (typeof window === "undefined") return "/";
  const path = `${window.location.pathname}${window.location.search}${window.location.hash}`;
  if (!path || path === "/auth" || path.startsWith("/auth?") || path.startsWith("/~oauth")) return "/";
  if (path === "/index" || path.startsWith("/index?") || path.startsWith("/index#")) return "/";
  return path;
};

export const rememberAuthReturnPath = () => {
  if (typeof window === "undefined") return;
  sessionStorage.setItem(AUTH_RETURN_TO_KEY, getAuthReturnPath());
};

export const consumeAuthReturnPath = () => {
  if (typeof window === "undefined") return "/";
  const value = sessionStorage.getItem(AUTH_RETURN_TO_KEY) || "/";
  sessionStorage.removeItem(AUTH_RETURN_TO_KEY);
  return value.startsWith("/") && !value.startsWith("//") ? value : "/";
};

export const runOAuthWithTimeout = async <T extends OAuthResult>(promise: Promise<T>, ms = 20000): Promise<T> => {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<T>((resolve) => {
        timer = setTimeout(
          () => resolve({ error: new Error("Google sign-in timed out. Please try again."), redirected: false } as T),
          ms,
        );
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
};

export const waitForRestoredSession = async (ms = 8000) => {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const result = await Promise.race([
      supabase.auth.getSession(),
      new Promise<null>((resolve) => {
        timer = setTimeout(() => resolve(null), ms);
      }),
    ]);
    return result && "data" in result ? result.data.session : null;
  } finally {
    if (timer) clearTimeout(timer);
  }
};