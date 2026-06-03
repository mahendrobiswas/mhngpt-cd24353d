export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  imageUrl?: string;
  createdAt: number;
}

export interface ChatThread {
  id: string;
  title: string;
  updatedAt: number;
  messages: ChatMessage[];
}

const THREADS_KEY = "mhn-gpt::threads";
const USER_KEY = "mhn-gpt::user-name";

const isBrowser = () => typeof window !== "undefined";

export const loadThreads = (): ChatThread[] => {
  if (!isBrowser()) return [];
  try {
    const raw = localStorage.getItem(THREADS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as ChatThread[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

export const saveThreads = (threads: ChatThread[]) => {
  if (!isBrowser()) return;
  localStorage.setItem(THREADS_KEY, JSON.stringify(threads));
};

export const loadUserName = (): string | null => {
  if (!isBrowser()) return null;
  return localStorage.getItem(USER_KEY);
};

export const saveUserName = (name: string) => {
  if (!isBrowser()) return;
  localStorage.setItem(USER_KEY, name);
};

export const clearUserName = () => {
  if (!isBrowser()) return;
  localStorage.removeItem(USER_KEY);
};

export const newId = () =>
  `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`;

export const deriveTitle = (text: string) => {
  const trimmed = text.trim().replace(/\s+/g, " ");
  if (!trimmed) return "New chat";
  return trimmed.length > 42 ? `${trimmed.slice(0, 42)}…` : trimmed;
};
