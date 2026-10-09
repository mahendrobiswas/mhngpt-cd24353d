import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Eye, EyeOff, Loader2, Mail, Lock, ShieldCheck, Sparkles, Zap } from "lucide-react";

import { AuroraBackground } from "@/components/aurora-background";
import { MhnLogo } from "@/components/mhn-logo";
import { lovable } from "@/integrations/lovable";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { getAuthCallbackUrl } from "@/lib/oauth-callback";

export const Route = createFileRoute("/auth/")({
  head: () => ({
    meta: [
      { title: "Sign in — MHN GPT" },
      { name: "description", content: "Sign in or create your free MHN GPT account with Google or email to save chats and use every AI feature." },
      { property: "og:title", content: "Sign in — MHN GPT" },
      { property: "og:description", content: "Sign in or create your free MHN GPT account with Google or email to save chats and use every AI feature." },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "https://mhngpt.lovable.app/auth" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AuthPage,
});

function AuthPage() {
  const navigate = useNavigate();
  const { user, loading } = useAuth();
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [busy, setBusy] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  useEffect(() => {
    if (!loading && user) navigate({ to: "/", replace: true });
  }, [loading, user, navigate]);

  const google = async () => {
    setGoogleBusy(true);
    setErr(null);
    setInfo(null);
    try {
      const r = await lovable.auth.signInWithOAuth("google", {
        redirect_uri: getAuthCallbackUrl(),
        extraParams: { prompt: "select_account" },
      });
      if (r.error) {
        console.error("[auth] Google sign-in failed", r.error);
        setErr(r.error.message || "Google sign-in failed");
      } else if (!r.redirected) {
        navigate({ to: "/", replace: true });
      }
    } catch (e) {
      console.error("[auth] Google sign-in failed", e);
      setErr(e instanceof Error ? e.message : "Google sign-in failed");
    } finally {
      setGoogleBusy(false);
    }
  };

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    setInfo(null);
    try {
      if (mode === "signin") {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
      } else {
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: { emailRedirectTo: window.location.origin },
        });
        if (error) throw error;
        if (!data.session) {
          setInfo("Check your email to confirm your account, then sign in.");
          setMode("signin");
        }
      }
    } catch (e) {
      console.error("[auth] Email auth failed", e);
      setErr(e instanceof Error ? e.message : "Authentication failed");
    } finally {
      setBusy(false);
    }
  };

  const forgot = async () => {
    if (!email) {
      setErr("Enter your email above first, then tap Forgot password.");
      return;
    }
    setBusy(true);
    setErr(null);
    setInfo(null);
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/reset-password`,
      });
      if (error) throw error;
      setInfo("Password reset link sent. Check your inbox.");
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Could not send reset email");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="relative flex min-h-screen w-full items-center justify-center overflow-hidden p-4">
      <AuroraBackground />

      <div className="relative z-10 grid w-full max-w-5xl gap-8 lg:grid-cols-[1.05fr_1fr] lg:gap-12">
        {/* Brand panel — desktop only */}
        <aside className="hidden flex-col justify-between rounded-3xl glass-strong p-10 lg:flex">
          <div>
            <div className="flex items-center gap-3">
              <MhnLogo size={44} animated />
              <span className="font-display text-xl font-semibold tracking-tight">MHN GPT</span>
            </div>
            <h2 className="font-display mt-10 text-4xl font-bold leading-tight tracking-tight">
              Welcome back to <span className="text-neon-gradient">the future</span> of conversation.
            </h2>
            <p className="mt-4 max-w-md text-sm leading-relaxed text-muted-foreground">
              Chat, create images, generate voices and music — all in one elegant assistant powered by MAHENDRO AI.
            </p>
          </div>

          <ul className="mt-10 space-y-4 text-sm">
            <li className="flex items-start gap-3">
              <span className="mt-0.5 grid h-8 w-8 place-items-center rounded-xl bg-primary/10 text-primary">
                <Sparkles className="h-4 w-4" />
              </span>
              <div>
                <p className="font-medium">Multi-modal AI</p>
                <p className="text-xs text-muted-foreground">Text, image, voice & music in one place</p>
              </div>
            </li>
            <li className="flex items-start gap-3">
              <span className="mt-0.5 grid h-8 w-8 place-items-center rounded-xl bg-primary/10 text-primary">
                <Zap className="h-4 w-4" />
              </span>
              <div>
                <p className="font-medium">Lightning fast</p>
                <p className="text-xs text-muted-foreground">Streamed responses with zero waiting</p>
              </div>
            </li>
            <li className="flex items-start gap-3">
              <span className="mt-0.5 grid h-8 w-8 place-items-center rounded-xl bg-primary/10 text-primary">
                <ShieldCheck className="h-4 w-4" />
              </span>
              <div>
                <p className="font-medium">Private & secure</p>
                <p className="text-xs text-muted-foreground">Bank-grade encryption, your data stays yours</p>
              </div>
            </li>
          </ul>

          <p className="mt-10 text-xs text-muted-foreground/60">
            © {new Date().getFullYear()} MHN GPT · Powered by MAHENDRO AI
          </p>
        </aside>

        {/* Auth card */}
        <div className="glass-strong w-full rounded-3xl p-7 sm:p-9">
          {/* Mobile brand */}
          <div className="flex flex-col items-center text-center lg:hidden">
            <MhnLogo size={64} animated />
            <h1 className="font-display mt-4 text-2xl font-bold tracking-tight">
              <span className="text-neon-gradient">MHN GPT</span>
            </h1>
            <p className="mt-1 text-xs text-muted-foreground">Powered by MAHENDRO AI</p>
          </div>

          <div className="mt-6 lg:mt-0">
            <h2 className="font-display text-2xl font-bold tracking-tight">
              {mode === "signin" ? "Sign in to your account" : "Create your account"}
            </h2>
            <p className="mt-1.5 text-sm text-muted-foreground">
              {mode === "signin"
                ? "Welcome back — let's pick up where you left off."
                : "Start chatting, creating, and exploring in seconds."}
            </p>
          </div>

          {/* Mode tabs */}
          <div className="mt-6 grid grid-cols-2 gap-1 rounded-2xl bg-muted/40 p-1">
            {(["signin", "signup"] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => { setMode(m); setErr(null); setInfo(null); }}
                className={`rounded-xl py-2 text-xs font-semibold transition ${
                  mode === m
                    ? "bg-background text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {m === "signin" ? "Sign in" : "Sign up"}
              </button>
            ))}
          </div>

          {/* Google */}
          <button
            onClick={google}
            disabled={googleBusy || busy}
            className="mt-5 flex w-full items-center justify-center gap-3 rounded-2xl border border-border bg-background px-4 py-3 text-sm font-semibold transition hover:bg-muted/50 disabled:opacity-50"
          >
            {googleBusy ? (
              <Loader2 className="h-5 w-5 animate-spin" />
            ) : (
              <svg className="h-5 w-5" viewBox="0 0 48 48" aria-hidden="true">
                <path fill="#FFC107" d="M43.611 20.083H42V20H24v8h11.303c-1.649 4.657-6.08 8-11.303 8-6.627 0-12-5.373-12-12s5.373-12 12-12c3.059 0 5.842 1.154 7.961 3.039l5.657-5.657C34.046 6.053 29.268 4 24 4 12.955 4 4 12.955 4 24s8.955 20 20 20 20-8.955 20-20c0-1.341-.138-2.65-.389-3.917z" />
                <path fill="#FF3D00" d="M6.306 14.691l6.571 4.819C14.655 15.108 18.961 12 24 12c3.059 0 5.842 1.154 7.961 3.039l5.657-5.657C34.046 6.053 29.268 4 24 4 16.318 4 9.656 8.337 6.306 14.691z" />
                <path fill="#4CAF50" d="M24 44c5.166 0 9.86-1.977 13.409-5.192l-6.19-5.238C29.211 35.091 26.715 36 24 36c-5.202 0-9.619-3.317-11.283-7.946l-6.522 5.025C9.505 39.556 16.227 44 24 44z" />
                <path fill="#1976D2" d="M43.611 20.083H42V20H24v8h11.303c-.792 2.237-2.231 4.166-4.087 5.571.001-.001.002-.001.003-.002l6.19 5.238C36.971 39.205 44 34 44 24c0-1.341-.138-2.65-.389-3.917z" />
              </svg>
            )}
            Continue with Google
          </button>

          <div className="my-5 flex items-center gap-3 text-[10px] uppercase tracking-[0.18em] text-muted-foreground/60">
            <div className="h-px flex-1 bg-border" />
            or with email
            <div className="h-px flex-1 bg-border" />
          </div>

          <form onSubmit={onSubmit} className="space-y-3">
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <input
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@email.com"
                className="w-full rounded-2xl border border-border bg-background/50 py-3 pl-10 pr-4 text-sm outline-none transition focus:border-primary/40 focus:ring-2 focus:ring-primary/20"
              />
            </div>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <input
                type={showPw ? "text" : "password"}
                required
                minLength={6}
                autoComplete={mode === "signin" ? "current-password" : "new-password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={mode === "signin" ? "Your password" : "Create a password (min 6)"}
                className="w-full rounded-2xl border border-border bg-background/50 py-3 pl-10 pr-11 text-sm outline-none transition focus:border-primary/40 focus:ring-2 focus:ring-primary/20"
              />
              <button
                type="button"
                onClick={() => setShowPw((v) => !v)}
                className="absolute right-3 top-1/2 grid h-7 w-7 -translate-y-1/2 place-items-center rounded-lg text-muted-foreground hover:bg-muted/60 hover:text-foreground"
                aria-label={showPw ? "Hide password" : "Show password"}
              >
                {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>

            {mode === "signin" && (
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={forgot}
                  className="text-xs font-medium text-primary hover:underline"
                >
                  Forgot password?
                </button>
              </div>
            )}

            {err && (
              <p className="rounded-xl border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">
                {err}
              </p>
            )}
            {info && (
              <p className="rounded-xl border border-primary/30 bg-primary/10 px-3 py-2 text-xs text-primary">
                {info}
              </p>
            )}

            <button
              type="submit"
              disabled={busy || googleBusy}
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-neon-gradient px-4 py-3 text-sm font-semibold text-primary-foreground shadow-lg shadow-primary/20 transition hover:opacity-95 disabled:opacity-50"
            >
              {busy && <Loader2 className="h-4 w-4 animate-spin" />}
              {mode === "signin" ? "Sign in" : "Create account"}
            </button>
          </form>

          <p className="mt-6 text-center text-[11px] leading-relaxed text-muted-foreground/70">
            By continuing you agree to our{" "}
            <a href="#" className="underline hover:text-foreground">Terms</a> &{" "}
            <a href="#" className="underline hover:text-foreground">Privacy Policy</a>.
          </p>
          <p className="mt-3 text-center text-xs text-muted-foreground/60">
            <Link to="/" className="hover:text-foreground">← Back to chat</Link>
          </p>
        </div>
      </div>
    </div>
  );
}
