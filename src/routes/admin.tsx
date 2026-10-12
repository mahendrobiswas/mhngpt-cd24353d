import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";
import { adminLogin, createKey, listKeys, updateKey } from "@/lib/admin-keys.functions";
import { API_URL, SiteHeader } from "@/components/ApiDocs";

export const Route = createFileRoute("/admin")({
  head: () => ({
    meta: [
      { title: "Admin — MHN AI API Keys" },
      { name: "description", content: "Manage MHN AI API keys." },
      { name: "robots", content: "noindex, nofollow" },
      { property: "og:title", content: "Admin — MHN AI API Keys" },
      { property: "og:description", content: "Manage MHN AI API keys." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AdminPage,
});

type KeyRow = {
  id: string; key: string; label: string; expires_at: string | null;
  request_limit: number | null; used_count: number; active: boolean; created_at: string;
};

const input = "w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground";

function AdminPage() {
  const [pw, setPw] = useState("");
  const [authed, setAuthed] = useState(false);
  const [err, setErr] = useState("");
  const [rows, setRows] = useState<KeyRow[]>([]);
  const [label, setLabel] = useState("");
  const [days, setDays] = useState("30");
  const [limit, setLimit] = useState("");
  const [unlimitedTime, setUnlimitedTime] = useState(false);
  const [unlimitedReq, setUnlimitedReq] = useState(true);
  const [newKey, setNewKey] = useState("");
  const login = useServerFn(adminLogin);
  const list = useServerFn(listKeys);
  const create = useServerFn(createKey);
  const update = useServerFn(updateKey);

  useEffect(() => {
    const s = sessionStorage.getItem("mhn_admin");
    if (s) login({ data: { password: s } }).then(() => { setPw(s); setAuthed(true); }).catch(() => sessionStorage.removeItem("mhn_admin"));
  }, []);

  const refresh = async (p = pw) => setRows((await list({ data: { password: p } })) as KeyRow[]);
  useEffect(() => { if (authed) refresh(); }, [authed]);

  if (!authed) {
    return (
      <div className="min-h-screen bg-background">
        <SiteHeader />
        <form
          className="mx-auto mt-24 max-w-sm space-y-4 rounded-2xl border border-border bg-card p-6"
          onSubmit={async (e) => {
            e.preventDefault();
            try { await login({ data: { password: pw } }); sessionStorage.setItem("mhn_admin", pw); setAuthed(true); }
            catch { setErr("Wrong password"); }
          }}
        >
          <h1 className="text-xl font-semibold text-foreground">Admin login</h1>
          <input type="password" aria-label="Password" placeholder="Password" className={input} value={pw} onChange={(e) => setPw(e.target.value)} />
          {err && <p className="text-sm text-destructive">{err}</p>}
          <button className="w-full rounded-lg bg-neon-gradient py-2 text-sm font-semibold text-primary-foreground">Login</button>
        </form>
      </div>
    );
  }

  const status = (r: KeyRow) => {
    if (!r.active) return "Disabled";
    if (r.expires_at && new Date(r.expires_at) < new Date()) return "Expired";
    if (r.request_limit != null && r.used_count >= r.request_limit) return "Limit reached";
    return "Active";
  };

  return (
    <div className="h-screen overflow-y-auto bg-background">
      <SiteHeader />
      <main className="mx-auto max-w-6xl space-y-8 px-5 py-10">
        <div className="flex items-center justify-between">
          <h1 className="text-3xl font-bold text-foreground">API Keys</h1>
          <button className="text-sm text-muted-foreground hover:text-foreground" onClick={() => { sessionStorage.removeItem("mhn_admin"); setAuthed(false); setPw(""); }}>Logout</button>
        </div>

        <form
          className="grid gap-4 rounded-2xl border border-border bg-card p-6 md:grid-cols-4"
          onSubmit={async (e) => {
            e.preventDefault();
            const r = await create({ data: {
              password: pw, label,
              days: unlimitedTime ? null : Math.max(1, parseInt(days) || 1),
              requestLimit: unlimitedReq ? null : Math.max(1, parseInt(limit) || 1),
            } });
            setNewKey(r.key); setLabel(""); refresh();
          }}
        >
          <label className="text-sm text-muted-foreground">Name / note
            <input className={input} value={label} onChange={(e) => setLabel(e.target.value)} placeholder="My Telegram bot" />
          </label>
          <label className="text-sm text-muted-foreground">Validity (days)
            <input className={input} type="number" min={1} disabled={unlimitedTime} value={days} onChange={(e) => setDays(e.target.value)} />
            <span className="mt-1 flex items-center gap-2"><input type="checkbox" checked={unlimitedTime} onChange={(e) => setUnlimitedTime(e.target.checked)} /> Unlimited time</span>
          </label>
          <label className="text-sm text-muted-foreground">Request limit
            <input className={input} type="number" min={1} disabled={unlimitedReq} value={limit} onChange={(e) => setLimit(e.target.value)} placeholder="e.g. 1000" />
            <span className="mt-1 flex items-center gap-2"><input type="checkbox" checked={unlimitedReq} onChange={(e) => setUnlimitedReq(e.target.checked)} /> Unlimited requests</span>
          </label>
          <div className="flex items-start pt-5">
            <button className="w-full rounded-lg bg-neon-gradient py-2 text-sm font-semibold text-primary-foreground">Generate key</button>
          </div>
        </form>

        {newKey && (
          <div className="rounded-2xl border border-primary bg-card p-5 text-sm">
            <p className="text-foreground">New key created:</p>
            <p className="mt-2 break-all font-mono text-primary">{newKey}</p>
            <p className="mt-2 break-all font-mono text-muted-foreground">{API_URL}?key={newKey}</p>
            <button className="mt-3 rounded-md border border-border px-3 py-1 text-xs text-foreground" onClick={() => navigator.clipboard.writeText(`${API_URL}?key=${newKey}`)}>Copy full URL</button>
          </div>
        )}

        <div className="overflow-x-auto rounded-2xl border border-border bg-card">
          <table className="w-full text-left text-sm">
            <thead className="text-foreground"><tr>
              <th className="p-3">Name</th><th>Key</th><th>Status</th><th>Used</th><th>Expires</th><th className="p-3">Actions</th>
            </tr></thead>
            <tbody className="text-muted-foreground">
              {rows.map((r) => (
                <tr key={r.id} className="border-t border-border">
                  <td className="p-3">{r.label || "—"}</td>
                  <td className="font-mono text-xs">
                    <button title="Copy" onClick={() => navigator.clipboard.writeText(r.key)}>{r.key.slice(0, 14)}… 📋</button>
                  </td>
                  <td>{status(r)}</td>
                  <td>{r.used_count} / {r.request_limit ?? "∞"}</td>
                  <td>{r.expires_at ? new Date(r.expires_at).toLocaleDateString() : "Never"}</td>
                  <td className="space-x-2 p-3 whitespace-nowrap">
                    <button className="text-primary" onClick={async () => { await update({ data: { password: pw, id: r.id, action: "toggle" } }); refresh(); }}>{r.active ? "Disable" : "Enable"}</button>
                    <button className="text-primary" onClick={async () => { await update({ data: { password: pw, id: r.id, action: "reset" } }); refresh(); }}>Reset count</button>
                    <button className="text-destructive" onClick={async () => { if (confirm("Delete this key?")) { await update({ data: { password: pw, id: r.id, action: "delete" } }); refresh(); } }}>Delete</button>
                  </td>
                </tr>
              ))}
              {!rows.length && <tr><td colSpan={6} className="p-6 text-center">No keys yet.</td></tr>}
            </tbody>
          </table>
        </div>
      </main>
    </div>
  );
}
