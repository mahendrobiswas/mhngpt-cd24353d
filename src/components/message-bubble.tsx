import { motion } from "framer-motion";
import { Copy, Sparkles, User, Volume2, VolumeX } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { ChatMessage } from "@/lib/chat-storage";
import { MarkdownMessage } from "./markdown-message";

interface MessageBubbleProps {
  message: ChatMessage;
  userName: string | null;
}

export function MessageBubble({ message, userName }: MessageBubbleProps) {
  const isUser = message.role === "user";
  const [speaking, setSpeaking] = useState(false);
  const [copied, setCopied] = useState(false);
  const uttRef = useRef<SpeechSynthesisUtterance | null>(null);

  useEffect(() => () => {
    if (typeof window !== "undefined" && uttRef.current) {
      window.speechSynthesis.cancel();
    }
  }, []);

  const speak = () => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    if (speaking) {
      window.speechSynthesis.cancel();
      setSpeaking(false);
      return;
    }
    // strip markdown for natural speech
    const clean = message.content
      .replace(/```[\s\S]*?```/g, " ")
      .replace(/`([^`]+)`/g, "$1")
      .replace(/[*_#>~]/g, "")
      .replace(/\[([^\]]+)]\([^)]+\)/g, "$1")
      .trim();
    if (!clean) return;
    const u = new SpeechSynthesisUtterance(clean);
    u.lang = /[\u0980-\u09FF]/.test(clean) ? "bn-BD" : "en-US";
    u.rate = 1;
    u.pitch = 1;
    u.onend = () => setSpeaking(false);
    u.onerror = () => setSpeaking(false);
    uttRef.current = u;
    setSpeaking(true);
    window.speechSynthesis.speak(u);
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(message.content);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {}
  };

  return (
    <motion.div
      initial={{ opacity: 0, x: isUser ? 30 : -30, y: 8 }}
      animate={{ opacity: 1, x: 0, y: 0 }}
      transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
      className={`flex gap-3 ${isUser ? "flex-row-reverse" : "flex-row"}`}
    >
      <div
        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${
          isUser ? "bg-white/5 text-foreground" : "bg-neon-gradient text-primary-foreground"
        }`}
      >
        {isUser ? <User className="h-4 w-4" /> : <Sparkles className="h-4 w-4" />}
      </div>

      <div className={`flex max-w-[85%] flex-col gap-1 ${isUser ? "items-end" : "items-start"}`}>
        <span className="text-[11px] uppercase tracking-wider text-muted-foreground/70 px-1">
          {isUser ? (userName ?? "You") : "MHN GPT"}
        </span>

        {message.imageUrl && (
          <img
            src={message.imageUrl}
            alt="attachment"
            className="max-h-64 rounded-2xl border border-border/60 object-cover"
          />
        )}

        {isUser ? (
          message.content && (
            <div className="rounded-2xl rounded-tr-sm bg-primary/90 px-4 py-2.5 text-sm text-primary-foreground">
              <p className="whitespace-pre-wrap leading-relaxed">{message.content}</p>
            </div>
          )
        ) : (
          <>
            <div className="text-[0.95rem] text-foreground/95 leading-relaxed">
              <MarkdownMessage content={message.content} />
            </div>
            <div className="mt-1 flex items-center gap-1 px-1">
              <button
                onClick={speak}
                className="flex items-center gap-1 rounded-md px-2 py-1 text-[11px] text-muted-foreground hover:bg-white/5 hover:text-foreground"
                title={speaking ? "Stop reading" : "Read aloud"}
              >
                {speaking ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
                {speaking ? "Stop" : "Listen"}
              </button>
              <button
                onClick={copy}
                className="flex items-center gap-1 rounded-md px-2 py-1 text-[11px] text-muted-foreground hover:bg-white/5 hover:text-foreground"
                title="Copy"
              >
                <Copy className="h-3.5 w-3.5" />
                {copied ? "Copied" : "Copy"}
              </button>
            </div>
          </>
        )}
      </div>
    </motion.div>
  );
}
