import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/app-shell";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "MHN GPT — Your AI companion" },
      {
        name: "description",
        content:
          "MHN GPT — a premium, futuristic AI chat experience. Beautifully designed, lightning fast, personalized to you.",
      },
      { property: "og:title", content: "MHN GPT" },
      {
        property: "og:description",
        content: "A premium, futuristic AI chat experience.",
      },
    ],
  }),
  component: () => <AppShell threadId={null} />,
});
