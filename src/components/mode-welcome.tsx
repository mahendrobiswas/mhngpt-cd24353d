import { motion } from "framer-motion";
import { MhnLogo } from "./mhn-logo";
import type { Mode } from "@/lib/modes-store";

interface ModeWelcomeProps {
  mode: Mode | null;
  userName?: string | null;
  onPick: (prompt: string) => void;
}

const DEFAULTS: Record<string, { title: string; subtitle: string; prompts: string[] }> = {
  "Normal Chat": {
    title: "MHN GPT!",
    subtitle: "তোমার বন্ধুর মতো AI — যেকোনো প্রশ্ন করো।",
    prompts: ["আজকের জন্য একটা idea দাও", "কীভাবে productive থাকব?", "একটা মজার fact বলো"],
  },
  "Code Writer": {
    title: "Code Writer!",
    subtitle: "কোড লিখি, ডিবাগ করি, explain করি — সব ভাষায়।",
    prompts: ["React hook example দাও", "এই bug কেন হচ্ছে?", "Python এ binary search লিখে দাও"],
  },
  "Study Helper": {
    title: "Study Helper!",
    subtitle: "যেকোনো topic সহজভাবে বুঝিয়ে দেবো।",
    prompts: ["Photosynthesis বুঝিয়ে দাও", "HSC physics tips", "Quadratic equation কীভাবে solve করি?"],
  },
  "Friendly Mode": {
    title: "Friendly Mode!",
    subtitle: "মজা, আড্ডা, হালকা মুডে গল্প — চল শুরু করি!",
    prompts: ["আজকে মুড অফ 😞", "একটা জোক বলো", "কী গান শুনব আজ?"],
  },
  "Motivate Mode": {
    title: "Motivate Mode!",
    subtitle: "হতাশ লাগছে? চলো একসাথে এগিয়ে যাই।",
    prompts: ["আমি hopeless feel করছি", "Exam নিয়ে tension", "Motivation চাই কিছু"],
  },
  "Professional Mode": {
    title: "Professional Mode!",
    subtitle: "Formal, precise, business-ready answers.",
    prompts: ["Draft a polite follow-up email", "Summarize this meeting note", "Write a project proposal outline"],
  },
};

export function ModeWelcome({ mode, userName, onPick }: ModeWelcomeProps) {
  const key = mode?.name ?? "Normal Chat";
  const preset = DEFAULTS[key] ?? DEFAULTS["Normal Chat"];
  const title = preset.title;
  const subtitle = mode?.description?.trim() || preset.subtitle;

  return (
    <div className="flex min-h-full flex-col items-center justify-center px-6 py-12 text-center">
      <motion.div
        initial={{ scale: 0.8, opacity: 0 }}
        animate={{ scale: 1, opacity: 1, y: [0, -10, 0] }}
        transition={{
          scale: { duration: 0.6, ease: "easeOut" },
          opacity: { duration: 0.6, ease: "easeOut" },
          y: { duration: 3.5, repeat: Infinity, ease: "easeInOut", delay: 0.6 },
        }}
        className="rounded-full p-1 shadow-[0_0_60px_oklch(0.85_0.18_85/0.35)]"
        style={{ background: "linear-gradient(135deg, #c8a876, #8b7355)" }}
      >
        <div className="rounded-full bg-background p-1.5">
          <MhnLogo size={104} ring={false} />
        </div>
      </motion.div>

      <motion.h1
        initial={{ y: 12, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ delay: 0.15, duration: 0.5 }}
        className="mt-6 flex items-center gap-2 text-3xl font-bold tracking-tight text-foreground sm:text-4xl"
      >
        {mode?.emoji && <span>{mode.emoji}</span>}
        <span className="bg-gradient-to-r from-amber-300 via-amber-400 to-amber-600 bg-clip-text text-transparent">
          {title}
        </span>
      </motion.h1>

      <motion.p
        initial={{ y: 12, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ delay: 0.25, duration: 0.5 }}
        className="mt-3 max-w-md text-sm leading-relaxed text-muted-foreground sm:text-base"
      >
        {userName ? `${userName}, ` : ""}{subtitle}
      </motion.p>

      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.4, duration: 0.5 }}
        className="mt-8 flex flex-wrap justify-center gap-2"
      >
        {preset.prompts.map((p) => (
          <button
            key={p}
            onClick={() => onPick(p)}
            className="rounded-full border border-amber-400/30 bg-amber-400/5 px-4 py-2 text-xs text-foreground/90 transition hover:border-amber-400/60 hover:bg-amber-400/10 sm:text-sm"
          >
            {p}
          </button>
        ))}
      </motion.div>
    </div>
  );
}
