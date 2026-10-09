import { Link, useNavigate, useParams } from "@tanstack/react-router";
import { AnimatePresence, motion } from "framer-motion";
import { Diamond, LogOut, MessageSquare, Plus, Shield, Trash2, User } from "lucide-react";
import type { ChatThread } from "@/lib/chat-storage";
import type { Profile } from "@/lib/auth";
import type { Mode } from "@/lib/modes-store";
import { useAuth } from "@/lib/auth";
import { MhnLogo } from "./mhn-logo";
import { ThemeToggle } from "./theme-toggle";
import { NotificationBell } from "./notification-bell";

interface SidebarProps {
  threads: ChatThread[];
  modes: Mode[];
  activeModeId: string | null;
  onPickMode: (m: Mode) => void;
  profile: Profile | null;
  userName: string | null;
  onNewChat: () => void;
  onDeleteThread: (id: string) => void;
  onLogin: () => void;
  onSignOut: () => void;
  onOpenPro: () => void;
  forceVisible?: boolean;
}

export function Sidebar({
  threads, modes, activeModeId, onPickMode,
  profile, userName, onNewChat, onDeleteThread,
  onLogin, onSignOut, onOpenPro, forceVisible = false,
}: SidebarProps) {
  const params = useParams({ strict: false }) as { threadId?: string };
  const activeId = params.threadId;
  const navigate = useNavigate();
  const { isAdmin, proSystemEnabled } = useAuth();

  const handleDelete = (e: React.MouseEvent, id: string) => {
    e.preventDefault();
    e.stopPropagation();
    onDeleteThread(id);
    if (id === activeId) navigate({ to: "/" });
  };

  const displayName = profile?.name ?? userName ?? "Guest";
  const displayEmail = profile?.email ?? "Not signed in";

  return (
    <aside className={`${forceVisible ? "flex" : "hidden md:flex"} h-full w-72 shrink-0 flex-col glass-strong border-r border-border/60`}>
      <div className="flex items-center gap-3 px-5 py-5 border-b border-border/40">
        <MhnLogo size={36} />
        <div className="min-w-0">
          <p className="font-display text-lg font-bold tracking-tight text-neon-gradient leading-none">MHN GPT</p>
          <p className="text-[10px] uppercase tracking-wider text-muted-foreground/70 mt-1">by Team MHN</p>
        </div>
      </div>

      <div className="px-3 py-3">
        <motion.button
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.98 }}
          onClick={onNewChat}
          className="flex w-full items-center justify-center gap-2 rounded-2xl bg-neon-gradient px-4 py-2.5 text-sm font-semibold text-primary-foreground shadow-[0_6px_24px_oklch(0.78_0.18_200/0.35)]"
        >
          <Plus className="h-4 w-4" />
          নতুন Chat
        </motion.button>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto px-3 pb-3">
        <p className="px-2 text-[11px] uppercase tracking-wider text-muted-foreground/60">Modes</p>
        <div className="mt-2 space-y-1">
          {modes.map((m) => {
            const isActive = m.id === activeModeId;
            const proShown = m.is_pro && proSystemEnabled;
            const locked = proShown && !profile?.is_pro;
            return (
              <button
                key={m.id}
                onClick={() => onPickMode(m)}
                className={`group flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-sm transition ${
                  isActive
                    ? "bg-amber-400/15 text-amber-200 shadow-[inset_0_0_0_1px_oklch(0.85_0.18_85/0.4)]"
                    : "text-muted-foreground hover:bg-white/5 hover:text-foreground"
                }`}
              >
                <span className="text-base">{m.emoji}</span>
                <span className={`flex-1 text-left truncate ${m.is_pro ? "premium-text" : ""}`}>{m.name}</span>
                {proShown && (
                  <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded ${locked ? "bg-amber-400/20 text-amber-300" : "bg-amber-400 text-black"}`}>PRO</span>
                )}
              </button>
            );
          })}
        </div>

        <p className="px-2 mt-5 text-[11px] uppercase tracking-wider text-muted-foreground/60">Recents</p>
        <nav className="mt-2 space-y-0.5">
          <AnimatePresence initial={false}>
            {threads.length === 0 && (
              <p className="px-3 py-4 text-center text-xs text-muted-foreground/60">কোনো chat নেই</p>
            )}
            {threads.slice(0, 30).map((t) => {
              const isActive = t.id === activeId;
              return (
                <motion.div
                  key={t.id}
                  initial={{ opacity: 0, y: -4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, x: -10 }}
                  transition={{ duration: 0.2 }}
                  className="relative group"
                >
                  <Link
                    to="/$threadId" params={{ threadId: t.id }}
                    className={`flex items-center gap-2 rounded-xl px-3 py-2 text-sm transition ${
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
                    aria-label="Delete chat"
                    className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1.5 text-muted-foreground/60 opacity-100 md:opacity-0 transition hover:bg-destructive/20 hover:text-destructive group-hover:opacity-100"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </motion.div>
              );
            })}
          </AnimatePresence>
        </nav>
      </div>

      <div className="border-t border-border/40 p-3 space-y-2">
        <div className="flex items-center gap-2">
          <div className="flex-1"><ThemeToggle /></div>
          <NotificationBell />
        </div>
        {isAdmin && (
          <Link to="/admin" className="flex w-full items-center gap-2 rounded-xl bg-gradient-to-r from-amber-500/15 to-amber-700/15 border border-amber-400/30 px-3 py-2 text-xs font-bold text-amber-200 hover:from-amber-500/25 hover:to-amber-700/25">
            <Shield className="h-3.5 w-3.5" /> Admin Panel
          </Link>
        )}
        {profile?.is_pro && proSystemEnabled && (
          <div className="flex items-center gap-1.5 rounded-lg bg-amber-400/15 px-2.5 py-1 text-[11px] font-bold text-amber-300">
            <Diamond className="h-3 w-3" /> PRO ACTIVE
          </div>
        )}
        {profile ? (
          <>
            <div className="flex items-center gap-3 rounded-2xl glass px-3 py-2.5">
              {profile.avatar ? (
                <img src={profile.avatar} alt="" className="h-9 w-9 rounded-xl object-cover" />
              ) : (
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-neon-gradient text-primary-foreground">
                  <User className="h-4 w-4" />
                </div>
              )}
              <div className="flex-1 min-w-0">
                <p className="truncate text-sm font-semibold">{displayName}</p>
                <p className="truncate text-[11px] text-muted-foreground">{displayEmail}</p>
              </div>
              <button onClick={onSignOut} className="rounded-lg p-1.5 text-muted-foreground hover:bg-white/5 hover:text-foreground" title="Sign out" aria-label="Sign out">
                <LogOut className="h-4 w-4" />
              </button>
            </div>
            {!profile.is_pro && proSystemEnabled && (
              <button onClick={onOpenPro} className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-amber-400/20 to-amber-600/20 border border-amber-400/30 px-3 py-2 text-xs font-bold text-amber-300 hover:from-amber-400/30 hover:to-amber-600/30">
                <Diamond className="h-3.5 w-3.5" /> Get PRO
              </button>
            )}
          </>
        ) : (
          <button
            onClick={onLogin}
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-neon-gradient px-4 py-2.5 text-sm font-semibold text-primary-foreground"
          >
            <User className="h-4 w-4" /> Login with Google
          </button>
        )}
      </div>
    </aside>
  );
}
