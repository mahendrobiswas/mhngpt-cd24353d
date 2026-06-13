import { motion } from "framer-motion";
import { Chrome, X, ArrowLeft, Check, AlertCircle } from "lucide-react";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { lovable } from "@/integrations/lovable";
import { supabase } from "@/integrations/supabase/client";
import { rememberAuthReturnPath, runOAuthWithTimeout, waitForRestoredSession } from "@/lib/auth-flow";
import { checkUsername, finalizeSignup } from "@/lib/account.functions";
import { MhnLogo } from "./mhn-logo";

interface LoginModalProps {
  open: boolean;
  onClose: () => void;
  reason?: string;
}

type Step = "signin" | "signup-form" | "signup-otp";

export function LoginModal({ open, onClose, reason }: LoginModalProps) {
  const [step, setStep] = useState<Step>("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [otp, setOtp] = useState("");
  const [unameState, setUnameState] = useState<"idle" | "checking" | "ok" | "taken" | "format">("idle");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [resending, setResending] = useState(false);

  const checkU = useServerFn(checkUsername);
  const finalize = useServerFn(finalizeSignup);

  // Debounced username check
  useEffect(() => {
    if (step !== "signup-form") return;
    const u = username.trim().toLowerCase();
    if (!u) { setUnameState("idle"); return; }
    if (!/^[a-z0-9_]{3,20}$/.test(u)) { setUnameState("format"); return; }
    setUnameState("checking");
    const t = setTimeout(async () => {
      try {
        const r = await checkU({ data: { username: u } });
        setUnameState(r.available ? "ok" : (r.reason === "format" ? "format" : "taken"));
      } catch { setUnameState("idle"); }
    }, 400);
    return () => clearTimeout(t);
  }, [username, step]);

  if (!open) return null;

  const reset = () => {
    setErr(null); setBusy(false); setOtp(""); setResending(false);
  };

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
        if (session) onClose();
        else setErr("Google sign-in did not complete. Please try again.");
      }
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Google sign-in failed");
    } finally { setBusy(false); }
  };

  const signIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setErr(null);
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) setErr(error.message);
    else onClose();
    setBusy(false);
  };

  const startSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
    if (!name.trim()) return setErr("নাম দিন");
    if (unameState !== "ok") return setErr("একটি ভ্যালিড ইউনিক ইউজারনেম দিন");
    if (password.length < 6) return setErr("পাসওয়ার্ড অন্তত ৬ অক্ষর");
    setBusy(true);
    try {
      const { error } = await supabase.auth.signUp({
        email, password,
        options: {
          emailRedirectTo: window.location.origin,
          data: { full_name: name.trim(), username: username.toLowerCase().trim() },
        },
      });
      if (error) throw error;
      setStep("signup-otp");
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Signup failed");
    } finally { setBusy(false); }
  };

  const verifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (otp.length < 6) return setErr("৬ ডিজিটের OTP দিন");
    setBusy(true); setErr(null);
    try {
      const { error } = await supabase.auth.verifyOtp({ email, token: otp, type: "signup" });
      if (error) throw error;
      // Set username + name + welcome email
      try {
        await finalize({ data: { username: username.toLowerCase().trim(), name: name.trim() } });
      } catch (e) {
        console.warn("finalize signup failed", e);
      }
      onClose();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "OTP যাচাই ব্যর্থ। আবার চেষ্টা করুন।");
    } finally { setBusy(false); }
  };

  const resendOtp = async () => {
    setResending(true); setErr(null);
    try {
      const { error } = await supabase.auth.resend({ type: "signup", email });
      if (error) throw error;
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Resend failed");
    } finally { setResending(false); }
  };

  const backToSignin = () => { reset(); setStep("signin"); };
  const backToForm = () => { reset(); setStep("signup-form"); };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-md p-4 overflow-y-auto">
      <motion.div
        initial={{ y: 16, scale: 0.96, opacity: 0 }}
        animate={{ y: 0, scale: 1, opacity: 1 }}
        className="glass-strong relative w-full max-w-md rounded-3xl p-7 my-auto"
      >
        <button onClick={onClose} className="absolute right-4 top-4 rounded-lg p-1.5 text-muted-foreground hover:bg-white/5">
          <X className="h-4 w-4" />
        </button>
        {step !== "signin" && (
          <button onClick={step === "signup-otp" ? backToForm : backToSignin}
            className="absolute left-4 top-4 rounded-lg p-1.5 text-muted-foreground hover:bg-white/5">
            <ArrowLeft className="h-4 w-4" />
          </button>
        )}

        <div className="flex flex-col items-center text-center">
          <MhnLogo size={56} />
          <h2 className="font-display mt-4 text-2xl font-bold">
            {step === "signin" && <>Sign in to <span className="text-neon-gradient">MHN GPT</span></>}
            {step === "signup-form" && <>Create your <span className="text-neon-gradient">MHN GPT</span></>}
            {step === "signup-otp" && <>Verify your <span className="text-neon-gradient">email</span></>}
          </h2>
          {step === "signin" && reason && <p className="mt-1.5 text-sm text-muted-foreground">{reason}</p>}
          {step === "signup-otp" && (
            <p className="mt-1.5 text-sm text-muted-foreground">
              ৬-ডিজিট কোড পাঠানো হয়েছে <span className="text-foreground font-semibold">{email}</span>-এ
            </p>
          )}
        </div>

        {step === "signin" && (
          <>
            <button onClick={google} disabled={busy}
              className="mt-6 flex w-full items-center justify-center gap-2 rounded-2xl glass px-4 py-3 text-sm font-semibold transition hover:border-primary/40 disabled:opacity-50">
              <Chrome className="h-4 w-4" /> Continue with Google
            </button>
            <div className="my-5 flex items-center gap-3 text-[11px] uppercase tracking-wider text-muted-foreground/60">
              <div className="h-px flex-1 bg-border" /> or email <div className="h-px flex-1 bg-border" />
            </div>
            <form onSubmit={signIn} className="space-y-3">
              <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)}
                placeholder="you@email.com"
                className="w-full rounded-2xl glass px-4 py-3 text-sm outline-none focus:ring-2 ring-primary/40" />
              <input type="password" required minLength={6} value={password} onChange={(e) => setPassword(e.target.value)}
                placeholder="Password"
                className="w-full rounded-2xl glass px-4 py-3 text-sm outline-none focus:ring-2 ring-primary/40" />
              {err && <p className="text-xs text-destructive">{err}</p>}
              <button type="submit" disabled={busy}
                className="w-full rounded-2xl bg-neon-gradient px-4 py-3 text-sm font-semibold text-primary-foreground disabled:opacity-50">
                Sign in
              </button>
            </form>
            <p className="mt-4 text-center text-xs text-muted-foreground">
              New here?{" "}
              <button onClick={() => { reset(); setStep("signup-form"); }} className="text-primary underline">Create an account</button>
            </p>
          </>
        )}

        {step === "signup-form" && (
          <>
            <button onClick={google} disabled={busy}
              className="mt-6 flex w-full items-center justify-center gap-2 rounded-2xl glass px-4 py-3 text-sm font-semibold transition hover:border-primary/40 disabled:opacity-50">
              <Chrome className="h-4 w-4" /> Continue with Google
            </button>
            <div className="my-5 flex items-center gap-3 text-[11px] uppercase tracking-wider text-muted-foreground/60">
              <div className="h-px flex-1 bg-border" /> or sign up with email <div className="h-px flex-1 bg-border" />
            </div>
            <form onSubmit={startSignup} className="space-y-3">
              <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)}
                placeholder="Gmail address"
                className="w-full rounded-2xl glass px-4 py-3 text-sm outline-none focus:ring-2 ring-primary/40" />
              <input type="text" required maxLength={80} value={name} onChange={(e) => setName(e.target.value)}
                placeholder="পুরো নাম"
                className="w-full rounded-2xl glass px-4 py-3 text-sm outline-none focus:ring-2 ring-primary/40" />
              <div className="relative">
                <span className="absolute left-4 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">@</span>
                <input type="text" required minLength={3} maxLength={20} value={username}
                  onChange={(e) => setUsername(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ""))}
                  placeholder="username"
                  className="w-full rounded-2xl glass pl-8 pr-10 py-3 text-sm outline-none focus:ring-2 ring-primary/40" />
                <span className="absolute right-3 top-1/2 -translate-y-1/2">
                  {unameState === "checking" && <span className="text-[10px] text-muted-foreground">…</span>}
                  {unameState === "ok" && <Check className="h-4 w-4 text-emerald-400" />}
                  {(unameState === "taken" || unameState === "format") && <AlertCircle className="h-4 w-4 text-rose-400" />}
                </span>
              </div>
              {unameState === "taken" && <p className="text-[11px] text-rose-400 -mt-1">এই username নেওয়া হয়েছে</p>}
              {unameState === "format" && <p className="text-[11px] text-rose-400 -mt-1">3-20 অক্ষর, শুধু a-z, 0-9, _</p>}
              <input type="password" required minLength={6} value={password} onChange={(e) => setPassword(e.target.value)}
                placeholder="Password (min 6)"
                className="w-full rounded-2xl glass px-4 py-3 text-sm outline-none focus:ring-2 ring-primary/40" />
              {err && <p className="text-xs text-destructive">{err}</p>}
              <button type="submit" disabled={busy || unameState !== "ok"}
                className="w-full rounded-2xl bg-neon-gradient px-4 py-3 text-sm font-semibold text-primary-foreground disabled:opacity-50">
                {busy ? "OTP পাঠানো হচ্ছে…" : "Create Account"}
              </button>
              <p className="text-[11px] text-center text-muted-foreground">
                আপনার email-এ ৬-ডিজিট ভেরিফিকেশন কোড পাঠানো হবে।
              </p>
            </form>
          </>
        )}

        {step === "signup-otp" && (
          <form onSubmit={verifyOtp} className="mt-6 space-y-3">
            <input type="text" inputMode="numeric" pattern="\d{6}" required maxLength={6}
              value={otp} onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))}
              placeholder="6-digit code"
              autoFocus
              className="w-full rounded-2xl glass px-4 py-4 text-center text-2xl tracking-[0.5em] font-bold outline-none focus:ring-2 ring-primary/40" />
            {err && <p className="text-xs text-destructive text-center">{err}</p>}
            <button type="submit" disabled={busy || otp.length < 6}
              className="w-full rounded-2xl bg-neon-gradient px-4 py-3 text-sm font-semibold text-primary-foreground disabled:opacity-50">
              {busy ? "যাচাই হচ্ছে…" : "অ্যাকাউন্ট তৈরি করুন"}
            </button>
            <div className="text-center">
              <button type="button" onClick={resendOtp} disabled={resending}
                className="text-xs text-primary hover:underline disabled:opacity-50">
                {resending ? "পাঠানো হচ্ছে…" : "কোড আসেনি? আবার পাঠান"}
              </button>
            </div>
          </form>
        )}
      </motion.div>
    </div>
  );
}
