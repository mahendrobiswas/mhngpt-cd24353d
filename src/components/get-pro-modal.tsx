import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Check, Diamond, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { ProRequestModal } from "./pro-request-modal";

interface GetProModalProps {
  open: boolean;
  onClose: () => void;
}

const FEATURES = [
  "Unlimited messages",
  "Access to Code Writer & Study Helper modes",
  "Chat export (PDF / TXT)",
  "Custom AI name",
  "Priority response speed",
  "Cross-device chat history",
];

export function GetProModal({ open, onClose }: GetProModalProps) {
  const [price, setPrice] = useState<string>("199");
  const [showForm, setShowForm] = useState(false);

  useEffect(() => {
    if (!open) return;
    supabase.from("settings").select("value").eq("key", "pro_price").maybeSingle()
      .then(({ data }) => { if (data?.value) setPrice(String(data.value)); });
  }, [open]);

  if (!open) return null;
  return (
    <>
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
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-400 to-amber-600 text-black shadow-[0_0_30px_oklch(0.85_0.18_85/0.5)]">
              <Diamond className="h-7 w-7" />
            </div>
            <h2 className="font-display mt-4 text-2xl font-bold">Upgrade to <span className="text-amber-400">MHN GPT PRO</span></h2>
            <p className="mt-1.5 text-sm text-muted-foreground">Unlock everything. Faster. Smarter. Yours.</p>
            <div className="mt-4 rounded-2xl bg-gradient-to-r from-amber-400/15 to-amber-600/15 border border-amber-400/30 px-5 py-2">
              <p className="font-display text-2xl font-bold text-amber-300">মাত্র ৳{price}<span className="text-sm font-normal text-amber-200/70">/মাস</span></p>
            </div>
          </div>
          <ul className="mt-5 space-y-2">
            {FEATURES.map((f) => (
              <li key={f} className="flex items-center gap-3 rounded-xl glass px-3 py-2.5 text-sm">
                <Check className="h-4 w-4 text-amber-400" /> {f}
              </li>
            ))}
          </ul>
          <button
            onClick={() => setShowForm(true)}
            className="mt-6 w-full rounded-2xl bg-gradient-to-r from-amber-400 to-amber-600 px-4 py-3 text-sm font-bold text-black shadow-[0_8px_30px_oklch(0.85_0.18_85/0.35)]"
          >
            Contact admin to upgrade
          </button>
          <p className="mt-3 text-center text-[11px] text-muted-foreground/70">PRO is currently invite-only.</p>
        </motion.div>
      </div>
      <ProRequestModal open={showForm} onClose={() => { setShowForm(false); onClose(); }} />
    </>
  );
}
