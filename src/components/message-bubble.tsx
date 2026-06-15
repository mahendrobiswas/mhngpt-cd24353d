import { motion } from "framer-motion";
import { Check, Copy, Download, Volume2, VolumeX } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { ChatMessage } from "@/lib/chat-storage";
import { downloadUrl } from "@/lib/image-utils";
import { MarkdownMessage } from "./markdown-message";
import { MhnLogo } from "./mhn-logo";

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

  // ─── USER MESSAGE ─── right-aligned, compact bubble, no avatar
  if (isUser) {
    return (
      <motion.div
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
        className="flex justify-end group"
      >
        <div className="flex max-w-[80%] flex-col items-end gap-1.5">
          {message.imageUrl && (
            <img
              src={message.imageUrl}
              alt="attachment"
              className="max-h-72 rounded-2xl border border-border/60 object-cover shadow-soft"
            />
          )}
          {message.content && (
            <div className="rounded-3xl rounded-tr-md bg-secondary/80 border border-border/40 px-4 py-2.5 text-[0.95rem] text-foreground shadow-sm">
              <p className="whitespace-pre-wrap leading-relaxed">{message.content}</p>
            </div>
          )}
        </div>
      </motion.div>
    );
  }

  // ─── ASSISTANT MESSAGE ─── no bubble, refined typography, hover actions
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
      className="group flex gap-3 md:gap-4"
    >
      <div className="shrink-0 pt-0.5">
        <MhnLogo size={28} ring={false} />
      </div>

      <div className="flex-1 min-w-0 space-y-2">
        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold text-foreground/90">MHN GPT</span>
          <span className="text-[10px] uppercase tracking-[0.15em] text-muted-foreground/50">AI</span>
        </div>

        {message.imageUrl && (
          <img
            src={message.imageUrl}
            alt="generated"
            className={`max-w-full md:max-w-md rounded-2xl border border-border/60 shadow-soft transition-[filter] duration-500 ${message.imageFinal === false ? "blur-2xl" : "blur-0"}`}
          />
        )}
        {message.audioUrl && (
          <audio
            src={message.audioUrl}
            controls
            className="w-full max-w-md rounded-xl"
          />
        )}
        {message.content && (
          <div className="text-[0.95rem] text-foreground/95 leading-[1.7]">
            <MarkdownMessage content={message.content} />
          </div>
        )}

        <div className="flex items-center gap-0.5 opacity-100 md:opacity-0 md:group-hover:opacity-100 transition-opacity duration-200 -ml-1.5">
          <button
            onClick={copy}
            className="flex items-center gap-1.5 rounded-lg px-2 py-1 text-[11px] text-muted-foreground hover:bg-muted hover:text-foreground transition"
            title="Copy"
          >
            {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
            <span className="font-medium">{copied ? "Copied" : "Copy"}</span>
          </button>
          <button
            onClick={speak}
            className="flex items-center gap-1.5 rounded-lg px-2 py-1 text-[11px] text-muted-foreground hover:bg-muted hover:text-foreground transition"
            title={speaking ? "Stop reading" : "Read aloud"}
          >
            {speaking ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
            <span className="font-medium">{speaking ? "Stop" : "Listen"}</span>
          </button>
        </div>
      </div>
    </motion.div>
  );
}
