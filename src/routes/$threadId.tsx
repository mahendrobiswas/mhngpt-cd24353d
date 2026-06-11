import { createFileRoute, redirect, useParams } from "@tanstack/react-router";
import { AppShell } from "@/components/app-shell";

const RESERVED = new Set(["index", "auth", "admin", "api", "favicon.ico", "robots.txt", "sitemap.xml"]);

export const Route = createFileRoute("/$threadId")({
  ssr: false,
  head: () => ({ meta: [{ title: "MHN GPT — Chat" }] }),
  beforeLoad: ({ params }) => {
    if (RESERVED.has(params.threadId)) {
      throw redirect({ to: "/", replace: true });
    }
  },
  component: ThreadPage,
});

function ThreadPage() {
  const { threadId } = useParams({ from: "/$threadId" });
  return <AppShell key={threadId} threadId={threadId} />;
}
