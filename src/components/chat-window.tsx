import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useRef, useState } from "react";
import { buildAiUrl } from "@/config/api";
import { type ChatMessage, newId } from "@/lib/chat-storage";
import { useChatStore } from "@/lib/use-chat-store";
import { MessageBubble } from "./message-bubble";
import { PromptDock } from "./prompt-dock";
import { SuggestedPrompts } from "./suggested-prompts";
import { TypingIndicator } from "./typing-indicator";

interface ChatWindowProps {
  threadId: string | null;
  onCreateThread: () => string;
}

export function ChatWindow({ threadId, onCreateThread }: ChatWindowProps) {
  const { userName, getThread, appendMessage } = useChatStore();
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  const thread = threadId ? getThread(threadId) : null;
  const messages = thread?.messages ?? [];

  // Greet user on first thread visit (empty thread)
  useEffect(() => {
    if (thread && thread.messages.length === 0 && userName) {
      const greeting: ChatMessage = {
        id: newId(),
        role: "assistant",
        content: `Hey **${userName}** 👋 — I'm MHN GPT. What would you like to explore today?`,
        createdAt: Date.now(),
      };
      const t = setTimeout(() => appendMessage(thread.id, greeting), 350);
      return () => clearTimeout(t);
    }
  }, [thread?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    scrollRef.current?.scrollTo({
      top: scrollRef.current.scrollHeight,
      behavior: "smooth",
    });
  }, [messages.length, isLoading]);

  const send = async (text?: string) => {
    const prompt = (text ?? input).trim();
    if (!prompt || isLoading) return;

    let activeId = threadId;
    if (!activeId) {
      activeId = onCreateThread();
    }

    const userMsg: ChatMessage = {
      id: newId(),
      role: "user",
      content: prompt,
      createdAt: Date.now(),
    };
    appendMessage(activeId, userMsg);
    setInput("");
    setError(null);
    setIsLoading(true);

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const res = await fetch(buildAiUrl(prompt), {
        method: "GET",
        signal: controller.signal,
      });
      if (!res.ok) throw new Error(`Request failed: ${res.status}`);
      const contentType = res.headers.get("content-type") ?? "";
      let answer: string;
      if (contentType.includes("application/json")) {
        const data = await res.json();
        answer =
          typeof data === "string"
            ? data
            : (data.response ?? data.answer ?? data.result ?? data.text ?? JSON.stringify(data));
      } else {
        answer = await res.text();
      }

      const assistant: ChatMessage = {
        id: newId(),
        role: "assistant",
        content: answer.trim() || "*(empty response)*",
        createdAt: Date.now(),
      };
      appendMessage(activeId, assistant);
    } catch (err) {
      if ((err as Error).name === "AbortError") return;
      const message = (err as Error).message ?? "Unknown error";
      setError(message);
      const assistant: ChatMessage = {
        id: newId(),
        role: "assistant",
        content: `⚠️ I couldn't reach the AI service.\n\n\`\`\`\n${message}\n\`\`\`\n\nCheck that your endpoint is reachable. You can swap the base URL in \`src/config/api.ts\`.`,
        createdAt: Date.now(),
      };
      appendMessage(activeId, assistant);
    } finally {
      setIsLoading(false);
      abortRef.current = null;
    }
  };

  const stop = () => abortRef.current?.abort();

  const isEmpty = !thread || thread.messages.length === 0;

  return (
    <div className="relative flex h-full flex-1 flex-col">
      <div ref={scrollRef} className="flex-1 overflow-y-auto">
        {isEmpty && !isLoading ? (
          <div className="flex min-h-full items-center justify-center">
            <SuggestedPrompts userName={userName} onPick={(p) => send(p)} />
          </div>
        ) : (
          <div className="mx-auto w-full max-w-3xl space-y-6 px-4 py-8">
            <AnimatePresence initial={false}>
              {messages.map((m) => (
                <MessageBubble key={m.id} message={m} userName={userName} />
              ))}
            </AnimatePresence>
            {isLoading && (
              <motion.div
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                className="flex gap-3"
              >
                <div className="h-8 w-8 rounded-xl bg-neon-gradient glow-cyan" />
                <div className="flex items-center rounded-2xl glass px-4 py-3">
                  <TypingIndicator />
                </div>
              </motion.div>
            )}
          </div>
        )}
      </div>

      <PromptDock
        value={input}
        onChange={setInput}
        onSubmit={() => send()}
        onStop={stop}
        isStreaming={isLoading}
      />

      {error && (
        <div className="sr-only" role="alert">
          {error}
        </div>
      )}
    </div>
  );
}
