import { createFileRoute, useNavigate, useParams } from "@tanstack/react-router";
import { AppShell } from "@/components/app-shell";
import { useEffect } from "react";

const HOME_ALIASES = new Set(["index", "home", "favicon.ico", "robots.txt", "sitemap.xml"]);

export const Route = createFileRoute("/$threadId")({
  ssr: false,
  head: () => ({ meta: [{ title: "MHN GPT — Chat" }] }),
  component: ThreadPage,
});

function ThreadPage() {
  const { threadId } = useParams({ from: "/$threadId" });
  const navigate = useNavigate();
  const shouldOpenHome = HOME_ALIASES.has(threadId);

  useEffect(() => {
    if (shouldOpenHome) navigate({ to: "/", replace: true });
  }, [navigate, shouldOpenHome]);

  return <AppShell key={shouldOpenHome ? "home" : threadId} threadId={shouldOpenHome ? null : threadId} />;
}
