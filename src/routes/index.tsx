import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "MHN AI API — Documentation" },
      {
        name: "description",
        content:
          "MHN AI API documentation — a secure AI assistant API for Telegram bots and external apps. POST /api/public/ai-chat with your secret key.",
      },
      { property: "og:title", content: "MHN AI API — Documentation" },
      {
        property: "og:description",
        content:
          "Secure AI assistant API for Telegram bots and external apps — POST /api/public/ai-chat.",
      },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "https://mhngpt.lovable.app/" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ApiDocs,
});

const EndpointBlock = () => (
  <pre className="mt-2 overflow-x-auto rounded-lg bg-muted p-4 text-sm text-foreground">
{`POST /api/public/ai-chat
Authorization: Bearer <CHAT_API_SECRET>
Content-Type: application/json`}
  </pre>
);

const BodyBlock = () => (
  <pre className="mt-2 overflow-x-auto rounded-lg bg-muted p-4 text-sm text-foreground">
{`{
  "message": "আপনার প্রশ্ন...",              // required, 1-8000 chars
  "history": [                              // optional, max 40 messages
    { "role": "user", "content": "..." },
    { "role": "assistant", "content": "..." }
  ]
}`}
  </pre>
);

const ResponseBlock = () => (
  <pre className="mt-2 overflow-x-auto rounded-lg bg-muted p-4 text-sm text-foreground">
{`{ "success": true, "reply": "AI এর উত্তর..." }`}
  </pre>
);

const ErrorsBlock = () => (
  <pre className="mt-2 overflow-x-auto rounded-lg bg-muted p-4 text-sm text-foreground">
{`400  { "success": false, "error": "Invalid request body" }
401  { "success": false, "error": "Unauthorized" }
500  { "success": false, "error": "API not configured" }
502  { "success": false, "error": "<upstream error>" }`}
  </pre>
);

const CurlBlock = () => (
  <pre className="mt-2 overflow-x-auto rounded-lg bg-muted p-4 text-sm text-foreground">
{`curl -X POST https://mhngpt.xyz/api/public/ai-chat \\
  -H "Content-Type: application/json" \\
  -H "Authorization: Bearer YOUR_SECRET_KEY" \\
  -d '{"message": "হ্যালো, কেমন আছো?"}'`}
  </pre>
);

function ApiDocs() {
  return (
    <div className="min-h-screen bg-background px-4 py-12">
      <div className="mx-auto w-full max-w-3xl rounded-2xl border border-border bg-card p-8">
        <h1 className="text-3xl font-bold text-foreground">MHN AI API</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          A secure AI assistant API by MAHENDRO — built for Telegram bots and external apps.
          Multilingual (Bengali, English...), with date/time awareness and web search.
        </p>

        <h2 className="mt-8 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
          Base URLs
        </h2>
        <pre className="mt-2 overflow-x-auto rounded-lg bg-muted p-4 text-sm text-foreground">
{`https://mhngpt.xyz/api/public/ai-chat
https://mhngpt.lovable.app/api/public/ai-chat`}
        </pre>

        <h2 className="mt-8 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
          Authentication
        </h2>
        <p className="mt-2 text-sm text-muted-foreground">
          Send your secret key one of these ways:
        </p>
        <pre className="mt-2 overflow-x-auto rounded-lg bg-muted p-4 text-sm text-foreground">
{`1. Authorization: Bearer <CHAT_API_SECRET>   (recommended)
2. x-api-key: <CHAT_API_SECRET>
3. { "secret_key": "<CHAT_API_SECRET>" }     (in JSON body)`}
        </pre>
        <p className="mt-2 text-xs text-muted-foreground">
          The key is stored securely in Project Settings → Secrets. Wrong or missing key → 401.
        </p>

        <h2 className="mt-8 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
          Request
        </h2>
        <EndpointBlock />
        <p className="mt-3 text-sm font-semibold text-foreground">Body</p>
        <BodyBlock />

        <h2 className="mt-8 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
          Response (200 OK)
        </h2>
        <ResponseBlock />

        <h2 className="mt-8 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
          Errors
        </h2>
        <ErrorsBlock />

        <h2 className="mt-8 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
          Example (curl)
        </h2>
        <CurlBlock />

        <h2 className="mt-8 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
          Limits & notes
        </h2>
        <ul className="mt-2 list-inside list-disc text-sm text-muted-foreground">
          <li><code>message</code>: max 8000 characters.</li>
          <li><code>history</code>: max 40 messages, each max 8000 characters.</li>
          <li>Set bot timeouts to ≥ 60 seconds — AI answers can take a few seconds.</li>
          <li>CORS is enabled — works directly from browsers and web apps.</li>
        </ul>
      </div>
    </div>
  );
}
