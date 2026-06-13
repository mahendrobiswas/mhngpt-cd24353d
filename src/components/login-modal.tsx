import { motion } from "framer-motion";
import { X, ArrowLeft, Check, AlertCircle, Eye, EyeOff } from "lucide-react";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { lovable } from "@/integrations/lovable";
import { supabase } from "@/integrations/supabase/client";
import { rememberAuthReturnPath, runOAuthWithTimeout, waitForRestoredSession } from "@/lib/auth-flow";
import { checkUsername, finalizeSignup } from "@/lib/account.functions";

interface LoginModalProps {
  open: boolean;
  onClose: () => void;
  reason?: string;
}

type Step = "signin" | "signup-form" | "signup-otp";

function GoogleIcon({ className = "h-5 w-5" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3c-1.6 4.6-6 8-11.3 8-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.1 7.9 3l5.7-5.7C34 6.1 29.3 4 24 4 13 4 4 13 4 24s9 20 20 20 20-9 20-20c0-1.2-.1-2.4-.4-3.5z"/>
      <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.6 16 18.9 13 24 13c3.1 0 5.8 1.1 7.9 3l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/>
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.6 39.6 16.2 44 24 44z"/>
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.3-2.3 4.2-4.1 5.6l6.2 5.2c-.4.4 6.6-4.8 6.6-14.8 0-1.2-.1-2.4-.4-3.5z"/>
    </svg>
  );
}

export function LoginModal({ open, onClose, reason }: LoginModalProps) {
  const [step, setStep] = useState<Step>("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [mobile, setMobile] = useState("");
  const [otp, setOtp] = useState("");
  const [agree, setAgree] = useState(true);
  const [unameState, setUnameState] = useState<"idle" | "checking" | "ok" | "taken" | "format">("idle");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [resending, setResending] = useState(false);

  const checkU = useServerFn(checkUsername);
  const finalize = useServerFn(finalizeSignup);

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

  const reset = () => { setErr(null); setBusy(false); setOtp(""); setResending(false); };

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
    if (!agree) return setErr("Please accept the Terms and Conditions");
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
    if (!agree) return setErr("Terms & Conditions মেনে নিন");
    setBusy(true);
    try {
      const { error } = await supabase.auth.signUp({
        email, password,
        options: {
          emailRedirectTo: window.location.origin,
          data: {
            full_name: name.trim(),
            username: username.toLowerCase().trim(),
            phone: mobile.trim() || null,
          },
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
      try {
        await finalize({ data: { username: username.toLowerCase().trim(), name: name.trim() } });
      } catch (e) { console.warn("finalize signup failed", e); }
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

  const heroTitle =
    step === "signin" ? "Welcome Back" :
    step === "signup-form" ? "Let's Start" :
    "Verify Email";
  const heroSub =
    step === "signin" ? "Sign in to your account" :
    step === "signup-form" ? "Create an account" :
    `Code sent to ${email}`;

  const inputCls = "w-full rounded-xl border border-neutral-200 bg-white px-4 py-3.5 text-[15px] text-neutral-900 placeholder:text-neutral-400 outline-none transition focus:border-neutral-900 focus:ring-2 focus:ring-neutral-900/10";

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/70 backdrop-blur-md p-3 overflow-y-auto sm:items-center">
      <motion.div
        initial={{ y: 16, scale: 0.97, opacity: 0 }}
        animate={{ y: 0, scale: 1, opacity: 1 }}
        className="relative w-full max-w-md overflow-hidden rounded-3xl bg-white shadow-2xl my-auto"
      >
        {/* Close + back */}
        <button onClick={onClose}
          className="absolute right-3 top-3 z-10 rounded-full p-2 text-white/80 hover:bg-white/10">
          <X className="h-4 w-4" />
        </button>
        {step !== "signin" && (
          <button onClick={step === "signup-otp" ? backToForm : backToSignin}
            className="absolute left-3 top-3 z-10 rounded-full p-2 text-white/80 hover:bg-white/10">
            <ArrowLeft className="h-4 w-4" />
          </button>
        )}

        {/* Black hero */}
        <div className="relative bg-neutral-950 px-6 pt-14 pb-20 text-center">
          <h1 className="font-display text-3xl font-extrabold tracking-tight text-white">{heroTitle}</h1>
          <p className="mt-2 text-sm text-neutral-400">{heroSub}</p>
          {step === "signin" && reason && (
            <p className="mt-1 text-xs text-neutral-500">{reason}</p>
          )}
        </div>

        {/* White card overlay */}
        <div className="relative -mt-10 rounded-t-[28px] bg-white px-6 pt-7 pb-8">
          <h2 className="text-center text-2xl font-bold text-neutral-900">
            {step === "signin" ? "Sign In" : step === "signup-form" ? "Sign Up" : "Enter OTP"}
          </h2>

          {/* Google button (top) for signin/signup */}
          {step !== "signup-otp" && (
            <>
              <button onClick={google} disabled={busy}
                className="mt-5 flex w-full items-center justify-center gap-3 rounded-xl border border-neutral-200 bg-white px-4 py-3 text-[15px] font-semibold text-neutral-800 shadow-sm transition hover:bg-neutral-50 disabled:opacity-50">
                <GoogleIcon className="h-5 w-5" />
                Sign in with Google
              </button>
              <div className="my-5 flex items-center gap-3 text-[11px] uppercase tracking-widest text-neutral-400">
                <div className="h-px flex-1 bg-neutral-200" /> or <div className="h-px flex-1 bg-neutral-200" />
              </div>
            </>
          )}

          {step === "signin" && (
            <form onSubmit={signIn} className="space-y-3">
              <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)}
                placeholder="Email Address" className={inputCls} />
              <div className="relative">
                <input type={showPw ? "text" : "password"} required minLength={6}
                  value={password} onChange={(e) => setPassword(e.target.value)}
                  placeholder="Password" className={inputCls + " pr-12"} />
                <button type="button" onClick={() => setShowPw(s => !s)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 p-1.5 text-neutral-400 hover:text-neutral-700">
                  {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>

              <label className="flex items-start gap-2 pt-1 text-[13px] text-neutral-600">
                <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)}
                  className="mt-0.5 h-4 w-4 accent-neutral-900" />
                <span>I agree to the Terms and Conditions and Privacy Policy</span>
              </label>

              {err && <p className="text-xs text-rose-600">{err}</p>}

              <button type="submit" disabled={busy}
                className="mt-2 w-full rounded-full bg-neutral-950 px-4 py-4 text-[15px] font-bold uppercase tracking-wider text-white shadow-lg shadow-neutral-900/20 transition hover:bg-neutral-800 disabled:opacity-50">
                {busy ? "Signing in…" : "Sign In"}
              </button>

              <p className="pt-1 text-center text-sm text-neutral-600">
                I'm a new user{" "}
                <button type="button" onClick={() => { reset(); setStep("signup-form"); }}
                  className="font-semibold text-sky-600 hover:underline">Register Now</button>
              </p>
            </form>
          )}

          {step === "signup-form" && (
            <form onSubmit={startSignup} className="space-y-3">
              <input type="text" required maxLength={80} value={name} onChange={(e) => setName(e.target.value)}
                placeholder="Full Name" className={inputCls} />
              <div className="relative">
                <span className="absolute left-4 top-1/2 -translate-y-1/2 text-[15px] text-neutral-400">@</span>
                <input type="text" required minLength={3} maxLength={20} value={username}
                  onChange={(e) => setUsername(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ""))}
                  placeholder="username" className={inputCls + " pl-8 pr-10"} />
                <span className="absolute right-3 top-1/2 -translate-y-1/2">
                  {unameState === "checking" && <span className="text-xs text-neutral-400">…</span>}
                  {unameState === "ok" && <Check className="h-4 w-4 text-emerald-600" />}
                  {(unameState === "taken" || unameState === "format") && <AlertCircle className="h-4 w-4 text-rose-500" />}
                </span>
              </div>
              {unameState === "taken" && <p className="-mt-1 text-[11px] text-rose-600">এই username নেওয়া হয়েছে</p>}
              {unameState === "format" && <p className="-mt-1 text-[11px] text-rose-600">3-20 অক্ষর, শুধু a-z, 0-9, _</p>}

              <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)}
                placeholder="Email Address" className={inputCls} />
              <input type="tel" value={mobile} onChange={(e) => setMobile(e.target.value)}
                placeholder="Mobile Number (Optional)" className={inputCls} />
              <div className="relative">
                <input type={showPw ? "text" : "password"} required minLength={6}
                  value={password} onChange={(e) => setPassword(e.target.value)}
                  placeholder="Password" className={inputCls + " pr-12"} />
                <button type="button" onClick={() => setShowPw(s => !s)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 p-1.5 text-neutral-400 hover:text-neutral-700">
                  {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>

              <label className="flex items-start gap-2 pt-1 text-[13px] text-neutral-600">
                <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)}
                  className="mt-0.5 h-4 w-4 accent-neutral-900" />
                <span>I agree to the Terms and Conditions and Privacy Policy</span>
              </label>

              {err && <p className="text-xs text-rose-600">{err}</p>}

              <button type="submit" disabled={busy || unameState !== "ok"}
                className="mt-2 w-full rounded-full bg-neutral-950 px-4 py-4 text-[15px] font-bold uppercase tracking-wider text-white shadow-lg shadow-neutral-900/20 transition hover:bg-neutral-800 disabled:opacity-50">
                {busy ? "Sending OTP…" : "Sign Up"}
              </button>

              <p className="pt-1 text-center text-sm text-neutral-600">
                Already have an account?{" "}
                <button type="button" onClick={backToSignin} className="font-semibold text-sky-600 hover:underline">
                  Sign in here
                </button>
              </p>
            </form>
          )}

          {step === "signup-otp" && (
            <form onSubmit={verifyOtp} className="mt-2 space-y-4">
              <p className="text-center text-sm text-neutral-600">
                ৬-ডিজিট কোড পাঠানো হয়েছে <span className="font-semibold text-neutral-900">{email}</span>-এ
              </p>
              <input type="text" inputMode="numeric" pattern="\d{6}" required maxLength={6}
                value={otp} onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))}
                placeholder="• • • • • •" autoFocus
                className="w-full rounded-xl border border-neutral-200 bg-white px-4 py-4 text-center text-2xl font-bold tracking-[0.5em] text-neutral-900 outline-none focus:border-neutral-900 focus:ring-2 focus:ring-neutral-900/10" />
              {err && <p className="text-center text-xs text-rose-600">{err}</p>}
              <button type="submit" disabled={busy || otp.length < 6}
                className="w-full rounded-full bg-neutral-950 px-4 py-4 text-[15px] font-bold uppercase tracking-wider text-white shadow-lg shadow-neutral-900/20 transition hover:bg-neutral-800 disabled:opacity-50">
                {busy ? "Verifying…" : "Verify & Create Account"}
              </button>
              <div className="text-center">
                <button type="button" onClick={resendOtp} disabled={resending}
                  className="text-sm font-semibold text-sky-600 hover:underline disabled:opacity-50">
                  {resending ? "Sending…" : "Didn't get code? Resend"}
                </button>
              </div>
            </form>
          )}
        </div>
      </motion.div>
    </div>
  );
}
