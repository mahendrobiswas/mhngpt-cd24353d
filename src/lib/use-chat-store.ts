import { useCallback, useEffect, useMemo, useState } from "react";
import {
  type ChatMessage,
  type ChatThread,
  deriveTitle,
  loadThreads,
  loadUserName,
  newId,
  saveThreads,
  saveUserName,
} from "./chat-storage";

let memoryThreads: ChatThread[] | null = null;
let memoryName: string | null = null;
const listeners = new Set<() => void>();

const notify = () => listeners.forEach((l) => l());

const ensureLoaded = () => {
  if (memoryThreads === null) memoryThreads = loadThreads();
  if (memoryName === null) memoryName = loadUserName();
};

export const useChatStore = () => {
  const [, force] = useState(0);

  useEffect(() => {
    ensureLoaded();
    const l = () => force((n) => n + 1);
    listeners.add(l);
    return () => {
      listeners.delete(l);
    };
  }, []);

  ensureLoaded();

  const threads = memoryThreads ?? [];
  const userName = memoryName;

  const setName = useCallback((name: string) => {
    memoryName = name;
    saveUserName(name);
    notify();
  }, []);

  const updateThreads = useCallback((updater: (t: ChatThread[]) => ChatThread[]) => {
    const next = updater(memoryThreads ?? []);
    memoryThreads = next;
    saveThreads(next);
    notify();
  }, []);

  const createThread = useCallback((): string => {
    const id = newId();
    const thread: ChatThread = {
      id,
      title: "New chat",
      updatedAt: Date.now(),
      messages: [],
    };
    updateThreads((t) => [thread, ...t]);
    return id;
  }, [updateThreads]);

  const deleteThread = useCallback(
    (id: string) => {
      updateThreads((t) => t.filter((x) => x.id !== id));
    },
    [updateThreads],
  );

  const appendMessage = useCallback(
    (threadId: string, msg: ChatMessage) => {
      updateThreads((t) =>
        t.map((thread) => {
          if (thread.id !== threadId) return thread;
          const messages = [...thread.messages, msg];
          const title =
            thread.title === "New chat" && msg.role === "user"
              ? deriveTitle(msg.content)
              : thread.title;
          return { ...thread, messages, title, updatedAt: Date.now() };
        }),
      );
    },
    [updateThreads],
  );

  const updateMessage = useCallback(
    (threadId: string, messageId: string, patch: Partial<ChatMessage>) => {
      updateThreads((t) =>
        t.map((thread) => {
          if (thread.id !== threadId) return thread;
          return {
            ...thread,
            messages: thread.messages.map((m) =>
              m.id === messageId ? { ...m, ...patch } : m,
            ),
            updatedAt: Date.now(),
          };
        }),
      );
    },
    [updateThreads],
  );

  const sortedThreads = useMemo(
    () => [...threads].sort((a, b) => b.updatedAt - a.updatedAt),
    [threads],
  );

  return {
    threads: sortedThreads,
    userName,
    setName,
    createThread,
    deleteThread,
    appendMessage,
    updateMessage,
    getThread: (id: string) => threads.find((t) => t.id === id) ?? null,
  };
};
