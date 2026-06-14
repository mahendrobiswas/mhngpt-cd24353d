import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import type { Session, User } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { AUTH_CALLBACK_PATH, cleanOAuthUrl, completeOAuthCallback, hasOAuthCallbackParams } from "@/lib/oauth-callback";

export interface Profile {
  id: string;
  email: string | null;
  name: string | null;
  avatar: string | null;
  is_pro: boolean;
  is_banned: boolean;
  message_count: number;
  custom_ai_name: string | null;
  pro_expires_at?: string | null;
}

interface AuthState {
  user: User | null;
  session: Session | null;
  profile: Profile | null;
  isAdmin: boolean;
  loading: boolean;
  proSystemEnabled: boolean;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthState | null>(null);

const sessionProfile = (u: User): Profile => ({
  id: u.id,
  email: u.email ?? null,
  name:
    (typeof u.user_metadata?.full_name === "string" && u.user_metadata.full_name) ||
    (typeof u.user_metadata?.name === "string" && u.user_metadata.name) ||
    u.email?.split("@")[0] ||
    "User",
  avatar: typeof u.user_metadata?.avatar_url === "string" ? u.user_metadata.avatar_url : null,
  is_pro: false,
  is_banned: false,
  message_count: 0,
  custom_ai_name: null,
  pro_expires_at: null,
});

const withTimeout = async <T,>(promise: Promise<T>, ms: number): Promise<T> => {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error("Auth session restore timed out")), ms);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
};

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [rawProfile, setRawProfile] = useState<Profile | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [loading, setLoading] = useState(true);
  const [proSystemEnabled, setProSystemEnabled] = useState(true);

  const loadSettings = useCallback(async () => {
    try {
      const { data } = await supabase.from("settings").select("key,value").eq("key", "pro_system_enabled").maybeSingle();
      setProSystemEnabled((data?.value ?? "true") !== "false");
    } catch (e) { console.warn("settings load failed", e); }
  }, []);

  const loadProfile = useCallback(async (u: User) => {
    try {
      const [{ data: prof }, { data: roles }] = await Promise.all([
        supabase.from("profiles").select("*").eq("id", u.id).maybeSingle(),
        supabase.from("user_roles").select("role").eq("user_id", u.id),
      ]);
      setRawProfile((prof as Profile) ?? sessionProfile(u));
      setIsAdmin(!!roles?.some((r) => r.role === "admin"));
    } catch (e) {
      console.warn("profile load failed", e);
      setRawProfile(sessionProfile(u));
      setIsAdmin(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    let subscription: { unsubscribe: () => void } | undefined;
    const failSafe = setTimeout(() => {
      if (!active) return;
      console.error("[auth] Session restoration timed out");
      setLoading(false);
    }, 7_000);

    const applySession = (s: Session | null) => {
      if (!active) return;
      setSession(s);
      setUser(s?.user ?? null);
      if (s?.user) {
        setRawProfile(sessionProfile(s.user));
        setTimeout(() => {
          if (active) loadProfile(s.user).catch(() => undefined);
        }, 0);
      } else {
        setRawProfile(null);
        setIsAdmin(false);
      }
    };

    loadSettings().catch(() => undefined);
    const restoreSession = async () => {
      if (typeof window !== "undefined" && window.location.pathname !== AUTH_CALLBACK_PATH && hasOAuthCallbackParams()) {
        console.info("[auth] Repairing OAuth session from callback URL");
        const repairedSession = await completeOAuthCallback();
        cleanOAuthUrl(window.location.pathname || "/");
        return { data: { session: repairedSession }, error: null };
      }
      return withTimeout(supabase.auth.getSession(), 5000);
    };
    const subscribe = () => {
      if (!active || subscription) return;
      const { data } = supabase.auth.onAuthStateChange((event, s) => {
        console.info("[auth] State changed", event, { hasSession: !!s, userId: s?.user?.id });
        applySession(s);
      });
      subscription = data.subscription;
    };

    restoreSession().then(({ data: { session: s } }) => {
      applySession(s);
      clearTimeout(failSafe);
      setLoading(false);
      subscribe();
    }).catch((e) => {
      console.error("[auth] Session restoration failed", e);
      clearTimeout(failSafe);
      setLoading(false);
      subscribe();
    });
    return () => {
      active = false;
      clearTimeout(failSafe);
      subscription?.unsubscribe();
    };
  }, [loadProfile, loadSettings]);

  const signOut = async () => { await supabase.auth.signOut(); };
  const refreshProfile = async () => {
    await loadSettings();
    if (user) await loadProfile(user);
  };

  // Compute effective profile: pro_system OFF → everyone PRO; expired → not PRO
  let profile: Profile | null = rawProfile ?? (user ? sessionProfile(user) : null);
  if (profile) {
    let effectivePro = profile.is_pro;
    if (profile.pro_expires_at) {
      effectivePro = effectivePro && new Date(profile.pro_expires_at).getTime() > Date.now();
    }
    if (!proSystemEnabled) effectivePro = true;
    profile = { ...profile, is_pro: effectivePro };
  }

  return (
    <AuthContext.Provider value={{ user, session, profile, isAdmin, loading, proSystemEnabled, signOut, refreshProfile }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be inside AuthProvider");
  return ctx;
}
