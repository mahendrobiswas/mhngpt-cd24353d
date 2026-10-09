import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "MHN AI API — by MAHENDRO" },
      { name: "description", content: "MHN AI API — a secure AI assistant API for Telegram bots and external apps. POST /api/public/ai-chat with your secret key." },
      { property: "og:title", content: "MHN AI API — by MAHENDRO" },
      { property: "og:description", content: "MHN AI API — a secure AI assistant API for Telegram bots and external apps." },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "https://mhngpt.lovable.app/" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ApiHome,
});

function ApiHome() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="w-full max-w-2xl rounded-2xl border border-border bg-card p-8">
        <h1 className="text-3xl font-bold text-foreground">MHN AI API</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          A secure AI assistant API by MAHENDRO — built for Telegram bots and external apps.
        </p>

        <h2 className="mt-8 text-sm font-semibold uppercase tracking-wide text-muted-foreground">Endpoint</h2>
        <pre className="mt-2 overflow-x-auto rounded-lg bg-muted p-4 text-sm text-foreground">
{`POST /api/public/ai-chat
Authorization: Bearer <CHAT_API_SECRET>
Content-Type: application/json

{
  "message": "আপনার প্রশ্ন...",
  "history": [
    { "role": "user", "content": "..." },
    { "role": "assistant", "content": "..." }
  ]
}`}
        </pre>

        <h2 className="mt-6 text-sm font-semibold uppercase tracking-wide text-muted-foreground">Response</h2>
        <pre className="mt-2 overflow-x-auto rounded-lg bg-muted p-4 text-sm text-foreground">
{`{ "success": true, "reply": "AI এর উত্তর..." }`}
        </pre>

        <p className="mt-6 text-xs text-muted-foreground">
          Unauthorized requests receive 401. The secret key is managed securely on the server.
        </p>
      </div>
    </div>
  );
}
