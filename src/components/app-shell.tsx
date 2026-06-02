import { useNavigate } from "@tanstack/react-router";
import { AnimatePresence } from "framer-motion";
import { Menu } from "lucide-react";
import { useEffect, useState } from "react";
import { useChatStore } from "@/lib/use-chat-store";
import { AuroraBackground } from "./aurora-background";
import { ChatWindow } from "./chat-window";
import { LoadingScreen } from "./loading-screen";
import { MhnLogo } from "./mhn-logo";
import { OnboardingModal } from "./onboarding-modal";
import { Sidebar } from "./sidebar";

interface AppShellProps {
  threadId: string | null;
}

export function AppShell({ threadId }: AppShellProps) {
  const navigate = useNavigate();
  const { threads, userName, setName, createThread, deleteThread } = useChatStore();
  const [booting, setBooting] = useState(true);
  const [askingName, setAskingName] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setBooting(false), 1600);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    if (!booting && !userName) setAskingName(true);
  }, [booting, userName]);

  const handleNewChat = () => {
    const id = createThread();
    navigate({ to: "/$threadId", params: { threadId: id } });
  };

  const handleCreateInline = () => {
    const id = createThread();
    navigate({ to: "/$threadId", params: { threadId: id } });
    return id;
  };

  const handleName = (name: string) => {
    setName(name);
    setAskingName(false);
  };

  return (
    <div className="relative flex h-screen w-full overflow-hidden">
      <AuroraBackground />

      <AnimatePresence>{booting && <LoadingScreen />}</AnimatePresence>
      <AnimatePresence>
        {!booting && askingName && <OnboardingModal onSubmit={handleName} />}
      </AnimatePresence>

      <Sidebar
        threads={threads}
        userName={userName}
        onNewChat={handleNewChat}
        onDeleteThread={deleteThread}
        onEditName={() => setAskingName(true)}
      />

      <main className="relative flex h-full min-w-0 flex-1 flex-col">
        <header className="md:hidden flex items-center justify-between border-b border-border/40 px-4 py-3 glass-strong">
          <div className="flex items-center gap-2">
            <MhnLogo size={26} />
            <span className="font-display font-bold text-neon-gradient">MHN GPT</span>
          </div>
          <button
            onClick={handleNewChat}
            className="rounded-lg p-2 text-muted-foreground hover:bg-white/5"
          >
            <Menu className="h-4 w-4" />
          </button>
        </header>
        <ChatWindow threadId={threadId} onCreateThread={handleCreateInline} />
      </main>
    </div>
  );
}
