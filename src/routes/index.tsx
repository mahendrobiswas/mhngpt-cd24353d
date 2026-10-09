import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/app-shell";

export const Route = createFileRoute("/")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "MHN GPT — Powered by MAHENDRO AI" },
      { name: "description", content: "MHN GPT — a premium AI chat experience by Team MHN. Chat, create images, voice and writing help, powered by MAHENDRO AI." },
      { property: "og:title", content: "MHN GPT — Powered by MAHENDRO AI" },
      { property: "og:description", content: "MHN GPT — a premium AI chat experience by Team MHN. Chat, create images, voice and writing help, powered by MAHENDRO AI." },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "https://mhngpt.lovable.app/" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: () => <AppShell threadId={null} />,
});
