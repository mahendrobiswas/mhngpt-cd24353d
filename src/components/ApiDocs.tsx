import { Link } from "@tanstack/react-router";
import { useState, type ReactNode } from "react";

export const API_URL = "https://mhngpt.xyz/api/public/ai-chat";
export const KEY_URL = `${API_URL}?key=YOUR_API_KEY`;

export function Code({ children, label }: { children: string; label?: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="mt-3 overflow-hidden rounded-xl border border-border bg-muted/60">
      <div className="flex items-center justify-between border-b border-border px-4 py-2">
        <span className="font-mono text-xs text-muted-foreground">{label ?? "code"}</span>
        <button
          type="button"
          aria-label="Copy code"
          onClick={() => {
            navigator.clipboard.writeText(children);
            setCopied(true);
            setTimeout(() => setCopied(false), 1500);
          }}
          className="rounded-md px-2 py-1 text-xs text-primary hover:bg-secondary"
        >
          {copied ? "Copied ✓" : "Copy"}
        </button>
      </div>
      <pre className="overflow-x-auto p-4 font-mono text-sm leading-relaxed text-foreground">{children}</pre>
    </div>
  );
}

export function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section id={id} className="scroll-mt-24 border-t border-border py-10 first:border-t-0">
      <h2 className="text-2xl font-semibold text-foreground">{title}</h2>
      <div className="mt-3 space-y-3 text-sm leading-relaxed text-muted-foreground">{children}</div>
    </section>
  );
}

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-10 border-b border-border glass-strong">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-4">
        <Link to="/" className="flex items-center gap-2 font-semibold text-foreground">
          <span className="grid h-8 w-8 place-items-center rounded-lg bg-neon-gradient font-mono text-xs text-primary-foreground">MHN</span>
          MHN AI API
        </Link>
        <nav className="flex gap-5 text-sm">
          <Link to="/" className="text-muted-foreground hover:text-foreground" activeProps={{ className: "text-foreground" }} activeOptions={{ exact: true }}>Home</Link>
          <Link to="/document" className="text-muted-foreground hover:text-foreground" activeProps={{ className: "text-foreground" }}>Documentation</Link>
        </nav>
      </div>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="border-t border-border py-8 text-center text-xs text-muted-foreground">
      © {new Date().getFullYear()} MHN AI by MAHENDRO · mhngpt.xyz
    </footer>
  );
}

export const SAMPLES = {
  curl: `curl -X POST ${KEY_URL} \\
  -H "Content-Type: application/json" \\
  -d '{"message": "হ্যালো, কেমন আছো?"}'`,
  js: `const res = await fetch("${KEY_URL}", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ message: "Hello!" }),
});
const data = await res.json();
console.log(data.reply);`,
  python: `import requests

r = requests.post("${KEY_URL}",
    json={"message": "Hello!"}, timeout=60)
print(r.json()["reply"])`,
  php: `<?php
$ch = curl_init("${KEY_URL}");
curl_setopt_array($ch, [
  CURLOPT_POST => true,
  CURLOPT_RETURNTRANSFER => true,
  CURLOPT_HTTPHEADER => ["Content-Type: application/json"],
  CURLOPT_POSTFIELDS => json_encode(["message" => "Hello!"]),
]);
echo json_decode(curl_exec($ch), true)["reply"];`,
  telegram: `# pip install python-telegram-bot requests
import requests
from telegram import Update
from telegram.ext import Application, MessageHandler, ContextTypes, filters

API = "${KEY_URL}"
history = {}

async def reply(update: Update, ctx: ContextTypes.DEFAULT_TYPE):
    uid = update.effective_user.id
    msg = update.message.text
    h = history.get(uid, [])[-20:]
    r = requests.post(API, json={"message": msg, "history": h}, timeout=60).json()
    answer = r.get("reply") or "দুঃখিত, এখন উত্তর দিতে পারছি না।"
    history[uid] = h + [{"role": "user", "content": msg},
                        {"role": "assistant", "content": answer}]
    await update.message.reply_text(answer)

app = Application.builder().token("YOUR_BOT_TOKEN").build()
app.add_handler(MessageHandler(filters.TEXT & ~filters.COMMAND, reply))
app.run_polling()`,
  web: `<div id="chat"></div>
<input id="q" placeholder="Ask MHN AI..." />
<button onclick="ask()">Send</button>
<script>
async function ask() {
  const q = document.getElementById("q").value;
  const r = await fetch("${KEY_URL}", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ message: q }),
  }).then(r => r.json());
  document.getElementById("chat").innerText = r.reply || r.error;
}
</script>`,
};
