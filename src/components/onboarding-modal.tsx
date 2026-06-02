import { motion } from "framer-motion";
import { ArrowRight } from "lucide-react";
import { useState } from "react";
import { MhnLogo } from "./mhn-logo";

interface OnboardingModalProps {
  onSubmit: (name: string) => void;
}

export function OnboardingModal({ onSubmit }: OnboardingModalProps) {
  const [name, setName] = useState("");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    onSubmit(trimmed);
  };

  return (
    <motion.div
      key="onboarding"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, filter: "blur(20px)" }}
      transition={{ duration: 0.5 }}
      className="fixed inset-0 z-40 flex items-center justify-center p-6"
    >
      <motion.div
        initial={{ y: 24, scale: 0.96, opacity: 0 }}
        animate={{ y: 0, scale: 1, opacity: 1 }}
        exit={{ y: -8, scale: 0.98, opacity: 0 }}
        transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
        className="glass-strong relative w-full max-w-md rounded-3xl p-8 shadow-[0_30px_120px_oklch(0_0_0/0.6)]"
      >
        <div className="absolute -inset-px rounded-3xl bg-neon-gradient opacity-30 blur-sm -z-10" />
        <div className="flex flex-col items-center text-center">
          <MhnLogo size={64} animated />
          <h2 className="font-display mt-5 text-2xl font-bold tracking-tight">
            Welcome to <span className="text-neon-gradient">MHN GPT</span>
          </h2>
          <p className="mt-2 text-sm text-muted-foreground">
            What's your name? We'll personalize your experience.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="mt-8 space-y-4">
          <div className="ring-glow group relative overflow-hidden rounded-2xl glass transition">
            <input
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Enter your name"
              className="w-full bg-transparent px-5 py-4 text-base text-foreground placeholder:text-muted-foreground/60 outline-none"
              maxLength={40}
            />
          </div>
          <motion.button
            type="submit"
            disabled={!name.trim()}
            whileHover={{ scale: name.trim() ? 1.02 : 1 }}
            whileTap={{ scale: name.trim() ? 0.98 : 1 }}
            className="group flex w-full items-center justify-center gap-2 rounded-2xl bg-neon-gradient px-5 py-3.5 text-sm font-semibold text-primary-foreground shadow-[0_8px_30px_oklch(0.78_0.18_200/0.35)] transition disabled:opacity-40"
          >
            Enter MHN GPT
            <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
          </motion.button>
        </form>
      </motion.div>
    </motion.div>
  );
}
