import { createFileRoute } from "@tanstack/react-router";
import { KEY_URL, Code, SAMPLES, Section, SiteFooter, SiteHeader } from "@/components/ApiDocs";

export const Route = createFileRoute("/document")({
  head: () => ({
    meta: [
      { title: "API Documentation — MHN AI API" },
      { name: "description", content: "Complete MHN AI API reference: endpoint, request and response format, errors, limits, and ready code for Telegram bots, websites, Python, JavaScript and PHP." },
      { property: "og:title", content: "API Documentation — MHN AI API" },
      { property: "og:description", content: "Endpoint reference and ready-to-use code for Telegram bots and websites." },
      { property: "og:type", content: "article" },
      { property: "og:url", content: "https://mhngpt.xyz/document" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: DocsPage,
});

const toc = [
  ["overview", "Overview"],
  ["endpoint", "Endpoint"],
  ["request", "Request body"],
  ["response", "Response"],
  ["errors", "Errors"],
  ["limits", "Limits"],
  ["telegram", "Telegram bot"],
  ["website", "Website widget"],
  ["examples", "Code examples"],
];

function DocsPage() {
  return (
    <div className="h-screen overflow-y-auto bg-background">
      <SiteHeader />
      <div className="mx-auto flex max-w-6xl gap-10 px-5">
        <aside className="sticky top-20 hidden h-fit w-52 shrink-0 py-10 md:block">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">On this page</p>
          <ul className="mt-3 space-y-2 text-sm">
            {toc.map(([id, t]) => (
              <li key={id}><a href={`#${id}`} className="text-muted-foreground hover:text-foreground">{t}</a></li>
            ))}
          </ul>
        </aside>
        <main className="min-w-0 flex-1 py-10">
          <h1 className="text-4xl font-bold text-foreground">API Documentation</h1>
          <p className="mt-2 text-muted-foreground">Version 1 · REST · JSON</p>

          <Section id="overview" title="Overview">
            <p>MHN AI API gives you a ready AI assistant. Send a message, get a smart reply. It understands Bengali, English and other languages, knows the current date/time, and can search the web for fresh information.</p>
            <p>Every request needs an API key. Just add <code>?key=YOUR_API_KEY</code> at the end of the URL — nothing else changes. CORS is enabled, so it works from servers, bots and browsers.</p>
          </Section>

          <Section id="endpoint" title="Endpoint">
            <Code label="POST">{KEY_URL}</Code>
            <p>Replace <code>YOUR_API_KEY</code> with the key you received. The key can also be sent as header <code>x-api-key</code>, <code>Authorization: Bearer ...</code>, or a <code>"key"</code> field in the body.</p>
            <p>Header: <code>Content-Type: application/json</code></p>
          </Section>

          <Section id="request" title="Request body">
            <Code label="json">{`{
  "message": "আপনার প্রশ্ন...",      // required · long questions allowed
  "history": [                       // optional
    { "role": "user", "content": "..." },
    { "role": "assistant", "content": "..." }
  ]
}`}</Code>
            <div className="overflow-x-auto">
              <table className="mt-3 w-full text-left text-sm">
                <thead className="text-foreground"><tr><th className="py-2">Field</th><th>Type</th><th>Required</th><th>Description</th></tr></thead>
                <tbody>
                  <tr className="border-t border-border"><td className="py-2 font-mono">message</td><td>string</td><td>Yes</td><td>The user's question.</td></tr>
                  <tr className="border-t border-border"><td className="py-2 font-mono">history</td><td>array</td><td>No</td><td>Previous messages for context (role: user / assistant).</td></tr>
                </tbody>
              </table>
            </div>
          </Section>

          <Section id="response" title="Response">
            <Code label="200 OK">{`{ "success": true, "reply": "AI এর উত্তর..." }`}</Code>
          </Section>

          <Section id="errors" title="Errors">
            <Code label="json">{`400  { "success": false, "error": "message is required" }
401  { "success": false, "error": "API key missing / Invalid API key" }
403  { "success": false, "error": "API key expired" }
429  { "success": false, "error": "API key request limit reached" }
503  { "success": false, "error": "Service temporarily unavailable. Please try again." }`}</Code>
            <p>Always check <code>success</code> before reading <code>reply</code>.</p>
          </Section>

          <Section id="limits" title="Limits">
            <ul className="list-inside list-disc space-y-1">
              <li>Each key may have an expiry date and a request limit set by the admin (or be unlimited).</li>
              <li>Large questions are supported.</li>
              <li>Set your timeout to at least 60 seconds.</li>
              <li>Messages are not stored on our servers.</li>
            </ul>
          </Section>

          <Section id="telegram" title="Connect to a Telegram bot">
            <ol className="list-inside list-decimal space-y-1">
              <li>Create a bot with <code>@BotFather</code> and copy its token.</li>
              <li>Install: <code>pip install python-telegram-bot requests</code></li>
              <li>Paste the code below, put your token in <code>YOUR_BOT_TOKEN</code>, run it.</li>
            </ol>
            <Code label="python · bot.py">{SAMPLES.telegram}</Code>
          </Section>

          <Section id="website" title="Add to a website">
            <p>Paste this into any HTML page for a minimal chat box:</p>
            <Code label="html">{SAMPLES.web}</Code>
          </Section>

          <Section id="examples" title="Code examples">
            <Code label="curl">{SAMPLES.curl}</Code>
            <Code label="javascript">{SAMPLES.js}</Code>
            <Code label="python">{SAMPLES.python}</Code>
            <Code label="php">{SAMPLES.php}</Code>
          </Section>
        </main>
      </div>
      <SiteFooter />
    </div>
  );
}
