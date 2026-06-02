import { Link, useNavigate, useParams } from "@tanstack/react-router";
import { AnimatePresence, motion } from "framer-motion";
import { MessageSquare, Plus, Trash2, User } from "lucide-react";
import type { ChatThread } from "@/lib/chat-storage";
import { MhnLogo } from "./mhn-logo";

interface SidebarProps {
  threads: ChatThread[];
  userName: string | null;
  onNewChat: () => void;
  onDeleteThread: (id: string) => void;
  onEditName: () => void;
}

export function Sidebar({
  threads,
  userName,
  onNewChat,
  onDeleteThread,
  onEditName,
}: SidebarProps) {
  const params = useParams({ strict: false }) as { threadId?: string };
  const activeId = params.threadId;
  const navigate = useNavigate();

  const handleDelete = (e: React.MouseEvent, id: string) => {
    e.preventDefault();
    e.stopPropagation();
    onDeleteThread(id);
    if (id === activeId) navigate({ to: "/" });
  };

  return (
    <aside className="hidden md:flex h-full w-72 shrink-0 flex-col glass-strong border-r border-border/60">
      <div className="flex items-center gap-3 px-5 py-5 border-b border-border/40">
        <MhnLogo size={32} />
        <span className="font-display text-lg font-bold tracking-tight text-neon-gradient">
          MHN GPT
        </span>
      </div>

      <div className="px-3 py-3">
        <motion.button
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.98 }}
          onClick={onNewChat}
          className="flex w-full items-center justify-center gap-2 rounded-2xl bg-neon-gradient px-4 py-2.5 text-sm font-semibold text-primary-foreground shadow-[0_6px_24px_oklch(0.78_0.18_200/0.35)] transition"
        >
          <Plus className="h-4 w-4" />
          New chat
        </motion.button>
      </div>

      <div className="px-3 pb-2">
        <p className="px-2 text-[11px] uppercase tracking-wider text-muted-foreground/60">
          History
        </p>
      </div>

      <nav className="flex-1 overflow-y-auto px-2 pb-3">
        <AnimatePresence initial={false}>
          {threads.length === 0 && (
            <p className="px-3 py-6 text-center text-xs text-muted-foreground/60">
              No conversations yet
            </p>
          )}
          {threads.map((t) => {
            const isActive = t.id === activeId;
            return (
              <motion.div
                key={t.id}
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, x: -10 }}
                transition={{ duration: 0.25 }}
                className="relative group"
              >
                <Link
                  to="/$threadId"
                  params={{ threadId: t.id }}
                  className={`flex items-center gap-2 rounded-xl px-3 py-2.5 text-sm transition ${
                    isActive
                      ? "bg-white/8 text-foreground shadow-[inset_0_0_0_1px_oklch(0.78_0.18_200/0.35)]"
                      : "text-muted-foreground hover:bg-white/5 hover:text-foreground"
                  }`}
                >
                  <MessageSquare className="h-3.5 w-3.5 shrink-0 opacity-70" />
                  <span className="truncate flex-1">{t.title}</span>
                </Link>
                <button
                  onClick={(e) => handleDelete(e, t.id)}
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1.5 text-muted-foreground/60 opacity-0 transition hover:bg-destructive/20 hover:text-destructive group-hover:opacity-100"
                  title="Delete"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </nav>

      <div className="border-t border-border/40 p-3">
        <button
          onClick={onEditName}
          className="flex w-full items-center gap-3 rounded-2xl glass px-3 py-2.5 text-left transition hover:border-primary/40"
        >
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-neon-gradient text-primary-foreground">
            <User className="h-4 w-4" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="truncate text-sm font-semibold">{userName ?? "Guest"}</p>
            <p className="text-[11px] text-muted-foreground">Edit profile</p>
          </div>
        </button>
      </div>
    </aside>
  );
}
