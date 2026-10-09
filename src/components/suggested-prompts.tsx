import { motion } from "framer-motion";
import { Code2, Lightbulb, PenLine, Sparkles } from "lucide-react";

const suggestions = [
  {
    icon: Lightbulb,
    title: "Brainstorm ideas",
    prompt: "Give me 5 unique startup ideas at the intersection of AI and education.",
  },
  {
    icon: Code2,
    title: "Explain code",
    prompt: "Explain how async/await works in JavaScript with a real-world example.",
  },
  {
    icon: PenLine,
    title: "Draft a message",
    prompt: "Help me write a polite email to reschedule a meeting to next week.",
  },
  {
    icon: Sparkles,
    title: "Surprise me",
    prompt: "Tell me a fascinating fact about the universe most people don't know.",
  },
];

interface SuggestedPromptsProps {
  userName: string | null;
  onPick: (prompt: string) => void;
}

export function SuggestedPrompts({ userName, onPick }: SuggestedPromptsProps) {
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col items-center px-6 py-12">
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6 }}
        className="text-center"
      >
        <h1 className="font-display text-5xl font-bold tracking-tight md:text-6xl">
          <span className="text-neon-gradient">MHN GPT</span>
          <span className="sr-only"> — Your Premium AI Chat Companion</span>
        </h1>
        <p className="mt-3 text-base text-muted-foreground">
          {userName ? `Hey ${userName}, what's on your mind?` : "What can I help you with today?"}
        </p>
      </motion.div>

      <div className="mt-10 grid w-full grid-cols-1 gap-3 sm:grid-cols-2">
        {suggestions.map((s, i) => (
          <motion.button
            key={s.title}
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, delay: 0.1 + i * 0.08 }}
            whileHover={{ y: -3 }}
            onClick={() => onPick(s.prompt)}
            className="group relative overflow-hidden rounded-2xl glass p-4 text-left transition hover:border-primary/40"
          >
            <div className="absolute inset-0 bg-neon-gradient opacity-0 transition group-hover:opacity-10" />
            <div className="relative flex items-start gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/5 text-primary group-hover:bg-neon-gradient group-hover:text-primary-foreground transition">
                <s.icon className="h-4 w-4" />
              </div>
              <div className="flex-1">
                <h2 className="font-display text-sm font-semibold">{s.title}</h2>
                <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">
                  {s.prompt}
                </p>
              </div>
            </div>
          </motion.button>
        ))}
      </div>
    </div>
  );
}
