import { motion } from "framer-motion";
import { Chrome, X } from "lucide-react";
import { useState } from "react";
import { lovable } from "@/integrations/lovable";
import { supabase } from "@/integrations/supabase/client";
import { rememberAuthReturnPath, runOAuthWithTimeout, waitForRestoredSession } from "@/lib/auth-flow";
import { MhnLogo } from "./mhn-logo";

interface LoginModalProps {
  open: boolean;
  onClose: () => void;
  reason?: string;
}

export function LoginModal({ open, onClose, reason }: LoginModalProps) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  if (!open) return null;

  const google = async () => {
    setBusy(true);
    setErr(null);
    try {
      rememberAuthReturnPath();
      const r = await runOAuthWithTimeout(lovable.auth.signInWithOAuth("google", {
        redirect_uri: window.location.origin,
        extraParams: { prompt: "select_account" },
      }));
      if (r.error) setErr(r.error.message || "Google sign-in failed");
      else if (!r.redirected) {
        const session = await waitForRestoredSession();
        if (session) onClose();
        else setErr("Google sign-in did not complete. Please try again.");
      }
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Google sign-in failed");
    } finally {
      setBusy(false);
    }
  };

  const emailAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    const fn = mode === "signin"
      ? supabase.auth.signInWithPassword({ email, password })
      : supabase.auth.signUp({ email, password, options: { emailRedirectTo: window.location.origin } });
    const { error } = await fn;
    if (error) setErr(error.message);
    else onClose();
    setBusy(false);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-md p-4">
      <motion.div
        initial={{ y: 16, scale: 0.96, opacity: 0 }}
        animate={{ y: 0, scale: 1, opacity: 1 }}
        className="glass-strong relative w-full max-w-md rounded-3xl p-7"
      >
        <button onClick={onClose} className="absolute right-4 top-4 rounded-lg p-1.5 text-muted-foreground hover:bg-white/5">
          <X className="h-4 w-4" />
        </button>
        <div className="flex flex-col items-center text-center">
          <MhnLogo size={56} />
          <h2 className="font-display mt-4 text-2xl font-bold">Sign in to <span className="text-neon-gradient">MHN GPT</span></h2>
          {reason && <p className="mt-1.5 text-sm text-muted-foreground">{reason}</p>}
        </div>

        <button
          onClick={google}
          disabled={busy}
          className="mt-6 flex w-full items-center justify-center gap-2 rounded-2xl glass px-4 py-3 text-sm font-semibold transition hover:border-primary/40 disabled:opacity-50"
        >
          <Chrome className="h-4 w-4" /> Continue with Google
        </button>

        <div className="my-5 flex items-center gap-3 text-[11px] uppercase tracking-wider text-muted-foreground/60">
          <div className="h-px flex-1 bg-border" /> or email <div className="h-px flex-1 bg-border" />
        </div>

        <form onSubmit={emailAuth} className="space-y-3">
          <input
            type="email" required value={email} onChange={(e) => setEmail(e.target.value)}
            placeholder="you@email.com"
            className="w-full rounded-2xl glass px-4 py-3 text-sm outline-none focus:ring-2 ring-primary/40"
          />
          <input
            type="password" required minLength={6} value={password} onChange={(e) => setPassword(e.target.value)}
            placeholder="Password (min 6)"
            className="w-full rounded-2xl glass px-4 py-3 text-sm outline-none focus:ring-2 ring-primary/40"
          />
          {err && <p className="text-xs text-destructive">{err}</p>}
          <button
            type="submit" disabled={busy}
            className="w-full rounded-2xl bg-neon-gradient px-4 py-3 text-sm font-semibold text-primary-foreground disabled:opacity-50"
          >
            {mode === "signin" ? "Sign in" : "Create account"}
          </button>
        </form>

        <p className="mt-4 text-center text-xs text-muted-foreground">
          {mode === "signin" ? "New here?" : "Have an account?"}{" "}
          <button onClick={() => setMode(mode === "signin" ? "signup" : "signin")} className="text-primary underline">
            {mode === "signin" ? "Create one" : "Sign in"}
          </button>
        </p>
      </motion.div>
    </div>
  );
}
