import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Chrome } from "lucide-react";
import { lovable } from "@/integrations/lovable";
import { supabase } from "@/integrations/supabase/client";
import { MhnLogo } from "@/components/mhn-logo";
import { AuroraBackground } from "@/components/aurora-background";
import { useAuth } from "@/lib/auth";

export const Route = createFileRoute("/auth")({
  head: () => ({ meta: [{ title: "Sign in — MHN GPT" }] }),
  component: AuthPage,
});

function AuthPage() {
  const navigate = useNavigate();
  const { user, loading } = useAuth();
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    if (!loading && user) navigate({ to: "/" });
  }, [loading, user, navigate]);

  const google = async () => {
    setBusy(true); setErr(null);
    const r = await lovable.auth.signInWithOAuth("google", { redirect_uri: window.location.origin });
    if (r.error) setErr(r.error.message);
    setBusy(false);
  };

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setErr(null);
    const { error } = mode === "signin"
      ? await supabase.auth.signInWithPassword({ email, password })
      : await supabase.auth.signUp({ email, password, options: { emailRedirectTo: window.location.origin } });
    if (error) setErr(error.message);
    setBusy(false);
  };

  return (
    <div className="relative flex min-h-screen items-center justify-center p-4">
      <AuroraBackground />
      <div className="glass-strong w-full max-w-md rounded-3xl p-8 relative z-10">
        <div className="flex flex-col items-center text-center">
          <MhnLogo size={72} animated />
          <h1 className="font-display mt-5 text-3xl font-bold tracking-tight">
            <span className="text-neon-gradient">MHN GPT</span>
          </h1>
          <p className="mt-1.5 text-sm text-muted-foreground">Powered by MAHENDRO AI</p>
        </div>

        <button onClick={google} disabled={busy}
          className="mt-7 flex w-full items-center justify-center gap-2 rounded-2xl glass px-4 py-3 text-sm font-semibold transition hover:border-primary/40 disabled:opacity-50">
          <Chrome className="h-4 w-4" /> Continue with Google
        </button>

        <div className="my-5 flex items-center gap-3 text-[11px] uppercase tracking-wider text-muted-foreground/60">
          <div className="h-px flex-1 bg-border" /> or email <div className="h-px flex-1 bg-border" />
        </div>

        <form onSubmit={onSubmit} className="space-y-3">
          <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)}
            placeholder="you@email.com" className="w-full rounded-2xl glass px-4 py-3 text-sm outline-none focus:ring-2 ring-primary/40" />
          <input type="password" required minLength={6} value={password} onChange={(e) => setPassword(e.target.value)}
            placeholder="Password (min 6)" className="w-full rounded-2xl glass px-4 py-3 text-sm outline-none focus:ring-2 ring-primary/40" />
          {err && <p className="text-xs text-destructive">{err}</p>}
          <button type="submit" disabled={busy}
            className="w-full rounded-2xl bg-neon-gradient px-4 py-3 text-sm font-semibold text-primary-foreground disabled:opacity-50">
            {mode === "signin" ? "Sign in" : "Create account"}
          </button>
        </form>

        <p className="mt-4 text-center text-xs text-muted-foreground">
          {mode === "signin" ? "New here?" : "Have an account?"}{" "}
          <button onClick={() => setMode(mode === "signin" ? "signup" : "signin")} className="text-primary underline">
            {mode === "signin" ? "Create one" : "Sign in"}
          </button>
        </p>
        <p className="mt-3 text-center text-xs text-muted-foreground/60">
          <a href="/" className="hover:text-foreground">← Back to chat</a>
        </p>
      </div>
    </div>
  );
}
