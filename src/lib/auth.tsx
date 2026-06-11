import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import type { Session, User } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";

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

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [rawProfile, setRawProfile] = useState<Profile | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [loading, setLoading] = useState(true);
  const [proSystemEnabled, setProSystemEnabled] = useState(true);

  const loadSettings = async () => {
    try {
      const { data } = await supabase.from("settings").select("key,value").eq("key", "pro_system_enabled").maybeSingle();
      setProSystemEnabled((data?.value ?? "true") !== "false");
    } catch (e) { console.warn("settings load failed", e); }
  };

  const loadProfile = async (uid: string) => {
    try {
      const [{ data: prof }, { data: roles }] = await Promise.all([
        supabase.from("profiles").select("*").eq("id", uid).maybeSingle(),
        supabase.from("user_roles").select("role").eq("user_id", uid),
      ]);
      setRawProfile((prof as Profile) ?? null);
      setIsAdmin(!!roles?.some((r) => r.role === "admin"));
    } catch (e) { console.warn("profile load failed", e); }
  };

  useEffect(() => {
    loadSettings().catch(() => undefined);
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_e, s) => {
      setSession(s);
      setUser(s?.user ?? null);
      if (s?.user) {
        setTimeout(() => { loadProfile(s.user.id).catch(() => undefined); }, 0);
      } else {
        setRawProfile(null);
        setIsAdmin(false);
      }
    });
    supabase.auth.getSession().then(({ data: { session: s } }) => {
      setSession(s);
      setUser(s?.user ?? null);
      if (s?.user) loadProfile(s.user.id).catch(() => undefined);
      setLoading(false);
    }).catch(() => setLoading(false));
    return () => subscription.unsubscribe();
  }, []);

  const signOut = async () => { await supabase.auth.signOut(); };
  const refreshProfile = async () => {
    await loadSettings();
    if (user) await loadProfile(user.id);
  };

  // Compute effective profile: pro_system OFF → everyone PRO; expired → not PRO
  let profile: Profile | null = rawProfile;
  if (rawProfile) {
    let effectivePro = rawProfile.is_pro;
    if (rawProfile.pro_expires_at) {
      effectivePro = effectivePro && new Date(rawProfile.pro_expires_at).getTime() > Date.now();
    }
    if (!proSystemEnabled) effectivePro = true;
    profile = { ...rawProfile, is_pro: effectivePro };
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
