export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  imageUrl?: string;
  imageUrls?: string[];
  imageFinal?: boolean;
  audioUrl?: string;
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
const isPersistableImage = (url: string | undefined) =>
  !url || !url.startsWith("data:") || url.length < 250_000;

const isChatMessage = (value: unknown): value is ChatMessage => {
  if (!value || typeof value !== "object") return false;
  const msg = value as Partial<ChatMessage>;
  return (
    typeof msg.id === "string" &&
    (msg.role === "user" || msg.role === "assistant") &&
    typeof msg.content === "string" &&
    typeof msg.createdAt === "number"
  );
};

const sanitizeThreads = (value: unknown): ChatThread[] => {
  if (!Array.isArray(value)) return [];
  return value
    .filter((thread): thread is Partial<ChatThread> => !!thread && typeof thread === "object")
    .map((thread) => ({
      id: typeof thread.id === "string" ? thread.id : "",
      title: typeof thread.title === "string" && thread.title.trim() ? thread.title : "New chat",
      updatedAt: typeof thread.updatedAt === "number" ? thread.updatedAt : Date.now(),
      messages: Array.isArray(thread.messages)
        ? thread.messages.filter(isChatMessage).map((msg) => ({
            ...msg,
            imageUrl: isPersistableImage(msg.imageUrl) ? msg.imageUrl : undefined,
            imageUrls: Array.isArray(msg.imageUrls)
              ? msg.imageUrls.filter((u) => typeof u === "string" && isPersistableImage(u))
              : undefined,
            audioUrl: msg.audioUrl && msg.audioUrl.startsWith("data:") ? undefined : msg.audioUrl,
          }))
        : [],
    }))
    .filter((thread) => thread.id);
};

export const loadThreads = (): ChatThread[] => {
  if (!isBrowser()) return [];
  try {
    const raw = localStorage.getItem(THREADS_KEY);
    if (!raw) return [];
    return sanitizeThreads(JSON.parse(raw));
  } catch {
    localStorage.removeItem(THREADS_KEY);
    return [];
  }
};

export const saveThreads = (threads: ChatThread[]) => {
  if (!isBrowser()) return;
  const safeThreads = sanitizeThreads(threads);
  try {
    localStorage.setItem(THREADS_KEY, JSON.stringify(safeThreads));
  } catch {
    try {
      localStorage.setItem(THREADS_KEY, JSON.stringify(safeThreads.slice(0, 10)));
    } catch {
      localStorage.removeItem(THREADS_KEY);
    }
  }
};

export const loadUserName = (): string | null => {
  if (!isBrowser()) return null;
  try {
    return localStorage.getItem(USER_KEY);
  } catch {
    return null;
  }
};

export const saveUserName = (name: string) => {
  if (!isBrowser()) return;
  try {
    localStorage.setItem(USER_KEY, name);
  } catch {
    // Ignore storage failures so the app never crashes because of browser storage.
  }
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
