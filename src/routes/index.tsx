import { createFileRoute, Link } from "@tanstack/react-router";
import { KEY_URL, Code, SAMPLES, SiteFooter, SiteHeader } from "@/components/ApiDocs";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "MHN AI API — Free AI Assistant API for Bots & Websites" },
      { name: "description", content: "Add an AI assistant to any Telegram bot or website with one simple POST request. Multilingual, fast and free to use." },
      { property: "og:title", content: "MHN AI API — Free AI Assistant API" },
      { property: "og:description", content: "One POST request to add a multilingual AI assistant to your bot or website." },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "https://mhngpt.xyz/" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Home,
});

const features = [
  ["⚡ Simple", "One endpoint, one JSON field, one key in the URL."],
  ["🌐 Multilingual", "Bengali, English and many more languages."],
  ["🧠 Context aware", "Send chat history for natural conversations."],
  ["🔒 Secure", "Private API keys with expiry & limits."],
];

function Home() {
  return (
    <div className="h-screen overflow-y-auto bg-background bg-aurora">
      <SiteHeader />
      <main className="mx-auto max-w-6xl px-5">
        <section className="py-20 text-center">
          <span className="rounded-full border border-border px-3 py-1 text-xs text-muted-foreground">v1 · Live</span>
          <h1 className="mt-6 text-4xl font-bold tracking-tight text-foreground md:text-6xl">
            Add an <span className="text-neon-gradient">AI assistant</span> to anything
          </h1>
          <p className="mx-auto mt-5 max-w-2xl text-muted-foreground">
            MHN AI API lets you connect a smart, multilingual AI to your Telegram bot, website or app with a single request.
          </p>
          <div className="mt-8 flex justify-center gap-3">
            <Link to="/document" className="rounded-xl bg-neon-gradient px-5 py-3 text-sm font-semibold text-primary-foreground">Read the docs</Link>
            <a href="#quickstart" className="rounded-xl border border-border px-5 py-3 text-sm text-foreground hover:bg-secondary">Quick start</a>
          </div>
        </section>

        <section className="grid gap-4 md:grid-cols-4">
          {features.map(([t, d]) => (
            <div key={t} className="rounded-2xl border border-border bg-card p-5">
              <h2 className="font-semibold text-foreground">{t}</h2>
              <p className="mt-2 text-sm text-muted-foreground">{d}</p>
            </div>
          ))}
        </section>

        <section id="quickstart" className="scroll-mt-24 py-16">
          <h2 className="text-3xl font-semibold text-foreground">Quick start</h2>
          <p className="mt-2 text-sm text-muted-foreground">Endpoint:</p>
          <Code label="POST">{KEY_URL}</Code>
          <div className="mt-8 grid gap-6 md:grid-cols-2">
            <div>
              <h3 className="font-semibold text-foreground">Request</h3>
              <Code label="json">{`{ "message": "আপনার প্রশ্ন..." }`}</Code>
            </div>
            <div>
              <h3 className="font-semibold text-foreground">Response</h3>
              <Code label="json">{`{ "success": true, "reply": "AI এর উত্তর..." }`}</Code>
            </div>
          </div>
          <h3 className="mt-8 font-semibold text-foreground">Try it with curl</h3>
          <Code label="bash">{SAMPLES.curl}</Code>

          <h3 className="mt-10 text-xl font-semibold text-foreground">Set it up in 3 steps</h3>
          <ol className="mt-3 list-inside list-decimal space-y-2 text-sm text-muted-foreground">
            <li>Copy the endpoint URL above and replace <code>YOUR_API_KEY</code> with your key.</li>
            <li>From your bot or website, send a POST request with <code>{`{"message": "..."}`}</code>.</li>
            <li>Show the <code>reply</code> field to your user. Done!</li>
          </ol>
          <Link to="/document" className="mt-6 inline-block text-sm text-primary">Full documentation with Telegram, Python, JS & PHP examples →</Link>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
