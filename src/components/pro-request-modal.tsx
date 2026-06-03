import { useState } from "react";
import { motion } from "framer-motion";
import { Diamond, Loader2, X } from "lucide-react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { submitProRequest } from "@/lib/pro.functions";
import { useAuth } from "@/lib/auth";

interface Props { open: boolean; onClose: () => void; }

export function ProRequestModal({ open, onClose }: Props) {
  const { profile, user } = useAuth();
  const submit = useServerFn(submitProRequest);
  const [name, setName] = useState(profile?.name ?? "");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState(profile?.email ?? user?.email ?? "");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !phone.trim() || !email.trim()) {
      toast.error("নাম, ফোন এবং ইমেইল লাগবে");
      return;
    }
    setBusy(true);
    try {
      const fullPhone = phone.startsWith("+") ? phone : `+880${phone.replace(/^0+/, "")}`;
      await submit({ data: { name: name.trim(), phone: fullPhone, email: email.trim(), message: message.trim() || undefined } });
      setDone(true);
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/70 backdrop-blur-md p-4">
      <motion.div
        initial={{ y: 16, scale: 0.96, opacity: 0 }}
        animate={{ y: 0, scale: 1, opacity: 1 }}
        className="glass-strong relative w-full max-w-md rounded-3xl p-7"
      >
        <button onClick={onClose} className="absolute right-4 top-4 rounded-lg p-1.5 text-muted-foreground hover:bg-white/5">
          <X className="h-4 w-4" />
        </button>

        {done ? (
          <div className="text-center py-4">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-400 to-emerald-600 text-black">
              <Diamond className="h-7 w-7" />
            </div>
            <h2 className="font-display mt-4 text-xl font-bold">Request পাঠানো হয়েছে! ✅</h2>
            <p className="mt-3 text-sm text-muted-foreground leading-relaxed">
              আপনার request পাঠানো হয়েছে! Admin approve করলে আপনি automatically PRO access পাবেন। সাধারণত ২৪ ঘণ্টার মধ্যে।
            </p>
            <button onClick={onClose} className="mt-5 w-full rounded-2xl bg-neon-gradient px-4 py-2.5 text-sm font-bold text-primary-foreground">
              ঠিক আছে
            </button>
          </div>
        ) : (
          <>
            <div className="flex flex-col items-center text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-400 to-amber-600 text-black">
                <Diamond className="h-6 w-6" />
              </div>
              <h2 className="font-display mt-3 text-xl font-bold">Request PRO Access</h2>
              <p className="mt-1 text-xs text-muted-foreground">নিচের তথ্য দিন — Admin যোগাযোগ করবেন</p>
            </div>
            <form onSubmit={handleSubmit} className="mt-5 space-y-3">
              <div>
                <label className="text-[11px] uppercase tracking-wider text-muted-foreground">Full Name *</label>
                <input value={name} onChange={(e) => setName(e.target.value)} required maxLength={120}
                  className="mt-1 w-full glass rounded-xl px-3 py-2.5 text-sm outline-none" placeholder="আপনার পুরো নাম" />
              </div>
              <div>
                <label className="text-[11px] uppercase tracking-wider text-muted-foreground">Phone Number *</label>
                <div className="mt-1 flex gap-2">
                  <span className="flex items-center glass rounded-xl px-3 text-sm text-muted-foreground">+880</span>
                  <input value={phone} onChange={(e) => setPhone(e.target.value)} required maxLength={20}
                    inputMode="tel" className="flex-1 glass rounded-xl px-3 py-2.5 text-sm outline-none" placeholder="1XXXXXXXXX" />
                </div>
              </div>
              <div>
                <label className="text-[11px] uppercase tracking-wider text-muted-foreground">Email *</label>
                <input value={email} onChange={(e) => setEmail(e.target.value)} required type="email" maxLength={255}
                  className="mt-1 w-full glass rounded-xl px-3 py-2.5 text-sm outline-none" placeholder="you@example.com" />
              </div>
              <div>
                <label className="text-[11px] uppercase tracking-wider text-muted-foreground">Message (optional)</label>
                <textarea value={message} onChange={(e) => setMessage(e.target.value)} maxLength={1000} rows={3}
                  className="mt-1 w-full glass rounded-xl px-3 py-2 text-sm outline-none resize-none"
                  placeholder="কেন PRO নিতে চান?" />
              </div>
              <button type="submit" disabled={busy}
                className="w-full flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-amber-400 to-amber-600 px-4 py-3 text-sm font-bold text-black disabled:opacity-60">
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Diamond className="h-4 w-4" />}
                Request PRO Access
              </button>
            </form>
          </>
        )}
      </motion.div>
    </div>
  );
}
