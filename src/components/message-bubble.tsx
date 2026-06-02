import { motion } from "framer-motion";
import { Sparkles, User } from "lucide-react";
import type { ChatMessage } from "@/lib/chat-storage";
import { MarkdownMessage } from "./markdown-message";

interface MessageBubbleProps {
  message: ChatMessage;
  userName: string | null;
}

export function MessageBubble({ message, userName }: MessageBubbleProps) {
  const isUser = message.role === "user";

  return (
    <motion.div
      initial={{ opacity: 0, x: isUser ? 30 : -30, y: 8 }}
      animate={{ opacity: 1, x: 0, y: 0 }}
      transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
      className={`flex gap-3 ${isUser ? "flex-row-reverse" : "flex-row"}`}
    >
      <div
        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${
          isUser
            ? "bg-white/5 text-foreground"
            : "bg-neon-gradient text-primary-foreground glow-cyan"
        }`}
      >
        {isUser ? <User className="h-4 w-4" /> : <Sparkles className="h-4 w-4" />}
      </div>

      <div
        className={`flex max-w-[85%] flex-col gap-1 ${
          isUser ? "items-end" : "items-start"
        }`}
      >
        <span className="text-[11px] uppercase tracking-wider text-muted-foreground/70 px-1">
          {isUser ? (userName ?? "You") : "MHN GPT"}
        </span>
        {isUser ? (
          <div className="rounded-2xl rounded-tr-sm bg-neon-gradient px-4 py-2.5 text-sm text-primary-foreground shadow-[0_8px_30px_oklch(0.78_0.18_200/0.25)]">
            <p className="whitespace-pre-wrap leading-relaxed">{message.content}</p>
          </div>
        ) : (
          <div className="text-[0.95rem] text-foreground/95 leading-relaxed">
            <MarkdownMessage content={message.content} />
          </div>
        )}
      </div>
    </motion.div>
  );
}
