import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/app-shell";

export const Route = createFileRoute("/")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "MHN GPT — Powered by MAHENDRO AI" },
      { name: "description", content: "MHN GPT — a premium AI chat experience by Team MHN. Powered by MAHENDRO AI." },
    ],
  }),
  component: () => <AppShell threadId={null} />,
});
