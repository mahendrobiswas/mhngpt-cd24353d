import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";

import { lovable } from "@/integrations/lovable";
import { supabase } from "@/integrations/supabase/client";
import { rememberAuthReturnPath, runOAuthWithTimeout, waitForRestoredSession } from "@/lib/auth-flow";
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
    if (!loading && user) navigate({ to: "/", replace: true });
  }, [loading, user, navigate]);

  const google = async () => {
    setBusy(true); setErr(null);
    try {
      rememberAuthReturnPath();
      const r = await runOAuthWithTimeout(lovable.auth.signInWithOAuth("google", {
        redirect_uri: window.location.origin,
        extraParams: { prompt: "select_account" },
      }));
      if (r.error) setErr(r.error.message || "Google sign-in failed");
      else if (!r.redirected) {
        const session = await waitForRestoredSession();
        if (session) navigate({ to: "/", replace: true });
        else setErr("Google sign-in did not complete. Please try again.");
      }
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Google sign-in failed");
    } finally {
      setBusy(false);
    }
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
          className="mt-7 flex w-full items-center justify-center gap-3 rounded-2xl bg-white px-4 py-3 text-sm font-semibold text-gray-800 shadow-sm transition hover:bg-gray-50 disabled:opacity-50">
          <svg className="h-5 w-5" viewBox="0 0 48 48" aria-hidden="true">
            <path fill="#FFC107" d="M43.611 20.083H42V20H24v8h11.303c-1.649 4.657-6.08 8-11.303 8-6.627 0-12-5.373-12-12s5.373-12 12-12c3.059 0 5.842 1.154 7.961 3.039l5.657-5.657C34.046 6.053 29.268 4 24 4 12.955 4 4 12.955 4 24s8.955 20 20 20 20-8.955 20-20c0-1.341-.138-2.65-.389-3.917z"/>
            <path fill="#FF3D00" d="M6.306 14.691l6.571 4.819C14.655 15.108 18.961 12 24 12c3.059 0 5.842 1.154 7.961 3.039l5.657-5.657C34.046 6.053 29.268 4 24 4 16.318 4 9.656 8.337 6.306 14.691z"/>
            <path fill="#4CAF50" d="M24 44c5.166 0 9.86-1.977 13.409-5.192l-6.19-5.238C29.211 35.091 26.715 36 24 36c-5.202 0-9.619-3.317-11.283-7.946l-6.522 5.025C9.505 39.556 16.227 44 24 44z"/>
            <path fill="#1976D2" d="M43.611 20.083H42V20H24v8h11.303c-.792 2.237-2.231 4.166-4.087 5.571.001-.001.002-.001.003-.002l6.19 5.238C36.971 39.205 44 34 44 24c0-1.341-.138-2.65-.389-3.917z"/>
          </svg>
          Continue with Google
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
