import { Navigate, createFileRoute, useParams } from "@tanstack/react-router";
import { AppShell } from "@/components/app-shell";

export const Route = createFileRoute("/$threadId")({
  ssr: false,
  head: () => ({ meta: [{ title: "MHN GPT — Chat" }] }),
  component: ThreadPage,
});

function ThreadPage() {
  const { threadId } = useParams({ from: "/$threadId" });
  if (threadId === "index") return <Navigate to="/" replace />;
  return <AppShell key={threadId} threadId={threadId} />;
}
