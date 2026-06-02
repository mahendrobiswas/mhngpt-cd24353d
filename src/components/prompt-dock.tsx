import { motion } from "framer-motion";
import { ArrowUp, Mic, Paperclip, Square } from "lucide-react";
import { useEffect, useRef } from "react";

interface PromptDockProps {
  value: string;
  onChange: (v: string) => void;
  onSubmit: () => void;
  onStop?: () => void;
  isStreaming?: boolean;
  disabled?: boolean;
}

export function PromptDock({
  value,
  onChange,
  onSubmit,
  onStop,
  isStreaming,
  disabled,
}: PromptDockProps) {
  const ref = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 200)}px`;
  }, [value]);

  useEffect(() => {
    ref.current?.focus();
  }, []);

  const submit = () => {
    if (disabled || !value.trim()) return;
    onSubmit();
    requestAnimationFrame(() => ref.current?.focus());
  };

  const canSend = !!value.trim() && !disabled;

  return (
    <div className="pointer-events-none sticky bottom-0 z-20 px-4 pb-4 pt-2">
      <div className="pointer-events-auto mx-auto w-full max-w-3xl">
        <div className="ring-glow relative rounded-3xl glass-strong p-2 shadow-[0_18px_60px_oklch(0_0_0/0.45)] transition">
          <div className="absolute -inset-px rounded-3xl bg-neon-gradient opacity-20 blur-md -z-10" />
          <div className="flex items-end gap-2">
            <button
              type="button"
              className="flex h-10 w-10 items-center justify-center rounded-2xl text-muted-foreground transition hover:bg-white/5 hover:text-foreground"
              title="Attach"
            >
              <Paperclip className="h-4.5 w-4.5" />
            </button>
            <textarea
              ref={ref}
              value={value}
              onChange={(e) => onChange(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  submit();
                }
              }}
              rows={1}
              placeholder="Message MHN GPT…"
              className="max-h-[200px] flex-1 resize-none bg-transparent px-2 py-2.5 text-[0.95rem] text-foreground placeholder:text-muted-foreground/60 outline-none"
            />
            <button
              type="button"
              className="flex h-10 w-10 items-center justify-center rounded-2xl text-muted-foreground transition hover:bg-white/5 hover:text-foreground"
              title="Voice"
            >
              <Mic className="h-4.5 w-4.5" />
            </button>
            {isStreaming ? (
              <motion.button
                whileTap={{ scale: 0.94 }}
                onClick={onStop}
                className="flex h-10 w-10 items-center justify-center rounded-2xl bg-destructive text-destructive-foreground transition"
                title="Stop"
              >
                <Square className="h-4 w-4 fill-current" />
              </motion.button>
            ) : (
              <motion.button
                whileHover={canSend ? { scale: 1.06 } : {}}
                whileTap={canSend ? { scale: 0.94 } : {}}
                onClick={submit}
                disabled={!canSend}
                className={`flex h-10 w-10 items-center justify-center rounded-2xl transition ${
                  canSend
                    ? "bg-neon-gradient text-primary-foreground shadow-[0_8px_24px_oklch(0.78_0.18_200/0.45)]"
                    : "bg-white/5 text-muted-foreground/60"
                }`}
                title="Send"
              >
                <ArrowUp className="h-4.5 w-4.5" />
              </motion.button>
            )}
          </div>
        </div>
        <p className="mt-2 text-center text-[11px] text-muted-foreground/60">
          MHN GPT can make mistakes. Verify important info.
        </p>
      </div>
    </div>
  );
}
