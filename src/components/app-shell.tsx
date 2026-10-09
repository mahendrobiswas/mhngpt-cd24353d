import { useNavigate } from "@tanstack/react-router";
import { AnimatePresence } from "framer-motion";
import { Menu } from "lucide-react";
import { useEffect, useState } from "react";
import { useChatStore } from "@/lib/use-chat-store";
import { useAuth } from "@/lib/auth";
import { useModes, type Mode } from "@/lib/modes-store";
import { AuroraBackground } from "./aurora-background";
import { ChatWindow } from "./chat-window";
import { LoadingScreen } from "./loading-screen";
import { MhnLogo } from "./mhn-logo";
import { Sidebar } from "./sidebar";
import { LoginModal } from "./login-modal";
import { ThemeToggle } from "./theme-toggle";
import { GetProModal } from "./get-pro-modal";
import { NotificationBell } from "./notification-bell";

interface AppShellProps {
  threadId: string | null;
}

export function AppShell({ threadId }: AppShellProps) {
  const navigate = useNavigate();
  const { threads, userName, createThread, deleteThread } = useChatStore();
  const { profile, signOut, loading } = useAuth();
  const { modes, active: activeMode, setActive } = useModes();
  const [booting, setBooting] = useState(true);
  const [showLogin, setShowLogin] = useState<string | null>(null);
  const [showPro, setShowPro] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [authWaitExpired, setAuthWaitExpired] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setBooting(false), 500);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    if (!loading) {
      setAuthWaitExpired(false);
      return;
    }
    const t = setTimeout(() => {
      console.error("[auth] App shell auth wait expired; rendering without blocking.");
      setAuthWaitExpired(true);
    }, 3000);
    return () => clearTimeout(t);
  }, [loading]);

  if (booting || (loading && !authWaitExpired)) {
    return (
      <div className="relative flex h-screen w-full overflow-hidden">
        <AuroraBackground />
        <LoadingScreen />
      </div>
    );
  }

  const handleNewChat = () => {
    const id = createThread();
    navigate({ to: "/$threadId", params: { threadId: id } });
    setMobileOpen(false);
  };

  const handleCreateInline = () => {
    const id = createThread();
    navigate({ to: "/$threadId", params: { threadId: id } });
    return id;
  };

  const handlePickMode = (m: Mode) => {
    if (m.is_pro && !profile) {
      setShowLogin("This is a PRO mode. Sign in to unlock.");
      return;
    }
    if (m.is_pro && profile && !profile.is_pro) {
      setShowPro(true);
      return;
    }
    setActive(m.id);
  };

  return (
    <div className="relative flex h-screen w-full overflow-hidden">
      <AuroraBackground />

      <AnimatePresence>{booting && <LoadingScreen />}</AnimatePresence>

      <Sidebar
        threads={threads}
        modes={modes}
        activeModeId={activeMode?.id ?? null}
        onPickMode={handlePickMode}
        profile={profile}
        userName={userName}
        onNewChat={handleNewChat}
        onDeleteThread={deleteThread}
        onLogin={() => setShowLogin("Welcome! Sign in to unlock everything.")}
        onSignOut={signOut}
        onOpenPro={() => setShowPro(true)}
      />

      {/* Mobile sidebar drawer */}
      {mobileOpen && (
        <div className="md:hidden fixed inset-0 z-40">
          <div className="absolute inset-0 bg-black/60" onClick={() => setMobileOpen(false)} />
          <div className="absolute inset-y-0 left-0 w-72">
            <Sidebar
              forceVisible
              threads={threads}
              modes={modes}
              activeModeId={activeMode?.id ?? null}
              onPickMode={(m) => { handlePickMode(m); setMobileOpen(false); }}
              profile={profile}
              userName={userName}
              onNewChat={handleNewChat}
              onDeleteThread={deleteThread}
              onLogin={() => { setShowLogin("Welcome! Sign in to unlock everything."); setMobileOpen(false); }}
              onSignOut={signOut}
              onOpenPro={() => { setShowPro(true); setMobileOpen(false); }}
            />
          </div>
        </div>
      )}

      <main className="relative flex h-full min-w-0 flex-1 flex-col">
        <header className="md:hidden flex items-center justify-between border-b border-border/40 px-4 py-3 glass-strong">
          <button onClick={() => setMobileOpen(true)} aria-label="Open menu" className="rounded-lg p-2 text-muted-foreground hover:bg-white/5">
            <Menu className="h-4 w-4" />
          </button>
          <div className="flex items-center gap-2">
            <MhnLogo size={26} />
            <span className="font-display font-bold text-neon-gradient">MHN GPT</span>
          </div>
          <div className="flex items-center gap-1">
            <NotificationBell />
            <ThemeToggle compact />
          </div>
        </header>
        <ChatWindow threadId={threadId} onCreateThread={handleCreateInline} />
      </main>

      <LoginModal open={!!showLogin} onClose={() => setShowLogin(null)} reason={showLogin ?? undefined} />
      <GetProModal open={showPro} onClose={() => setShowPro(false)} />
    </div>
  );
}
