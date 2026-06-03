import { createFileRoute, Navigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useAuth } from "@/lib/auth";
import {
  verifyAdmin, adminGetStats, adminGetUsers, adminUpdateUser,
  adminUpsertMode, adminDeleteMode,
  adminUpsertKnowledge, adminDeleteKnowledge,
  adminSetAnnouncement,
} from "@/lib/admin.functions";
import { supabase } from "@/integrations/supabase/client";
import { MhnLogo } from "@/components/mhn-logo";
import { AuroraBackground } from "@/components/aurora-background";
import { Ban, Check, Diamond, Edit, Plus, Trash2, X } from "lucide-react";

export const Route = createFileRoute("/admin")({
  head: () => ({ meta: [{ title: "Admin — MHN GPT" }] }),
  component: AdminPage,
});

const ADMIN_EMAIL = "mahendrobiswas2009@gmail.com";

function AdminPage() {
  const { user, loading, isAdmin } = useAuth();
  const [pwd, setPwd] = useState("");
  const [granted, setGranted] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const verify = useServerFn(verifyAdmin);

  if (loading) return null;
  if (!user) return <Navigate to="/auth" />;
  if (user.email !== ADMIN_EMAIL || !isAdmin) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <AuroraBackground />
        <div className="text-center">
          <h1 className="font-display text-3xl font-bold text-destructive">Access Denied</h1>
          <p className="mt-2 text-sm text-muted-foreground">You are not authorized to view this page.</p>
          <a href="/" className="mt-6 inline-block rounded-xl bg-neon-gradient px-5 py-2.5 text-sm font-semibold text-primary-foreground">Go home</a>
        </div>
      </div>
    );
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setErr(null);
    try {
      await verify({ data: { password: pwd } });
      setGranted(true);
    } catch (e) {
      setErr((e as Error).message);
    } finally { setBusy(false); }
  };

  if (!granted) {
    return (
      <div className="relative flex min-h-screen items-center justify-center p-4">
        <AuroraBackground />
        <form onSubmit={submit} className="glass-strong w-full max-w-md rounded-3xl p-8">
          <div className="flex flex-col items-center text-center">
            <MhnLogo size={56} />
            <h2 className="font-display mt-4 text-2xl font-bold">Admin Access</h2>
            <p className="mt-1 text-xs text-muted-foreground">{user.email}</p>
          </div>
          <input
            type="password" value={pwd} onChange={(e) => setPwd(e.target.value)} autoFocus
            placeholder="Admin password"
            className="mt-6 w-full rounded-2xl glass px-4 py-3 text-sm outline-none"
          />
          {err && <p className="mt-2 text-xs text-destructive">{err}</p>}
          <button type="submit" disabled={busy} className="mt-4 w-full rounded-2xl bg-neon-gradient px-4 py-3 text-sm font-bold text-primary-foreground disabled:opacity-50">
            {busy ? "Checking…" : "Unlock"}
          </button>
        </form>
      </div>
    );
  }

  return <AdminConsole password={pwd} />;
}

type Tab = "stats" | "users" | "modes" | "knowledge" | "announce";

function AdminConsole({ password }: { password: string }) {
  const [tab, setTab] = useState<Tab>("stats");
  return (
    <div className="relative min-h-screen">
      <AuroraBackground />
      <header className="border-b border-border/40 glass-strong px-6 py-4 flex items-center gap-3">
        <MhnLogo size={32} />
        <div>
          <p className="font-display text-lg font-bold text-neon-gradient leading-none">MHN GPT — Admin</p>
          <p className="text-[10px] uppercase tracking-wider text-muted-foreground/70 mt-1">Control center</p>
        </div>
        <nav className="ml-auto flex gap-1">
          {(["stats","users","modes","knowledge","announce"] as Tab[]).map((t) => (
            <button key={t} onClick={() => setTab(t)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${tab === t ? "bg-neon-gradient text-primary-foreground" : "text-muted-foreground hover:bg-white/5"}`}>
              {t === "announce" ? "Banner" : t.charAt(0).toUpperCase() + t.slice(1)}
            </button>
          ))}
        </nav>
      </header>
      <main className="mx-auto max-w-6xl p-6">
        {tab === "stats" && <StatsTab password={password} />}
        {tab === "users" && <UsersTab password={password} />}
        {tab === "modes" && <ModesTab password={password} />}
        {tab === "knowledge" && <KnowledgeTab password={password} />}
        {tab === "announce" && <AnnounceTab password={password} />}
      </main>
    </div>
  );
}

function StatsTab({ password }: { password: string }) {
  const [s, setS] = useState<{ users: number; chats: number; messagesToday: number } | null>(null);
  const get = useServerFn(adminGetStats);
  useEffect(() => { get({ data: { password } }).then(setS).catch(() => {}); }, []);
  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
      {[
        { label: "Total Users", val: s?.users },
        { label: "Total Chats", val: s?.chats },
        { label: "Messages Today", val: s?.messagesToday },
      ].map((c) => (
        <div key={c.label} className="glass-strong rounded-2xl p-6">
          <p className="text-xs uppercase tracking-wider text-muted-foreground">{c.label}</p>
          <p className="mt-2 font-display text-4xl font-bold text-neon-gradient">{c.val ?? "…"}</p>
        </div>
      ))}
    </div>
  );
}

function UsersTab({ password }: { password: string }) {
  const get = useServerFn(adminGetUsers);
  const upd = useServerFn(adminUpdateUser);
  const [users, setUsers] = useState<Array<{ id: string; email: string; name: string; is_pro: boolean; is_banned: boolean; message_count: number }>>([]);
  const reload = () => get({ data: { password } }).then((r) => setUsers(r.users as any));
  useEffect(() => { reload(); }, []);
  return (
    <div className="glass-strong rounded-2xl overflow-hidden">
      <table className="w-full text-sm">
        <thead className="text-xs uppercase text-muted-foreground bg-white/5">
          <tr><th className="px-4 py-3 text-left">Email</th><th className="text-left">Name</th><th>Msgs</th><th>PRO</th><th>Banned</th><th></th></tr>
        </thead>
        <tbody>
          {users.map((u) => (
            <tr key={u.id} className="border-t border-border/40">
              <td className="px-4 py-2">{u.email}</td>
              <td>{u.name}</td>
              <td className="text-center">{u.message_count}</td>
              <td className="text-center">{u.is_pro ? <Check className="inline h-4 w-4 text-amber-400" /> : <X className="inline h-4 w-4 text-muted-foreground/40" />}</td>
              <td className="text-center">{u.is_banned ? <Ban className="inline h-4 w-4 text-destructive" /> : <X className="inline h-4 w-4 text-muted-foreground/40" />}</td>
              <td className="px-4 py-2 text-right space-x-2">
                <button onClick={async () => { await upd({ data: { password, userId: u.id, is_pro: !u.is_pro } }); reload(); }}
                  className="rounded-lg bg-amber-400/20 px-2 py-1 text-[11px] font-bold text-amber-300 hover:bg-amber-400/30">Toggle PRO</button>
                <button onClick={async () => { await upd({ data: { password, userId: u.id, is_banned: !u.is_banned } }); reload(); }}
                  className="rounded-lg bg-destructive/20 px-2 py-1 text-[11px] font-bold text-destructive hover:bg-destructive/30">{u.is_banned ? "Unban" : "Ban"}</button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function ModesTab({ password }: { password: string }) {
  type M = { id: string; name: string; emoji: string; system_prompt: string; is_pro: boolean; order: number; active: boolean };
  const [modes, setModes] = useState<M[]>([]);
  const [editing, setEditing] = useState<Partial<M> | null>(null);
  const ups = useServerFn(adminUpsertMode);
  const del = useServerFn(adminDeleteMode);
  const reload = async () => {
    const { data } = await supabase.from("modes").select("*").order("order", { ascending: true });
    setModes((data as M[]) ?? []);
  };
  useEffect(() => { reload(); }, []);
  const save = async () => {
    if (!editing?.name || !editing?.system_prompt) return;
    await ups({ data: {
      password, id: editing.id, name: editing.name, emoji: editing.emoji || "💬",
      system_prompt: editing.system_prompt, is_pro: !!editing.is_pro,
      order: editing.order ?? modes.length + 1, active: editing.active ?? true,
    }});
    setEditing(null); reload();
  };
  return (
    <div className="space-y-4">
      <button onClick={() => setEditing({})} className="flex items-center gap-2 rounded-xl bg-neon-gradient px-4 py-2 text-sm font-bold text-primary-foreground">
        <Plus className="h-4 w-4" /> Add mode
      </button>
      <div className="grid gap-3">
        {modes.map((m) => (
          <div key={m.id} className="glass-strong rounded-xl p-4 flex items-center gap-3">
            <span className="text-2xl">{m.emoji}</span>
            <div className="flex-1 min-w-0">
              <p className="font-semibold">{m.name} {m.is_pro && <span className="text-[10px] bg-amber-400 text-black px-1.5 rounded">PRO</span>}</p>
              <p className="text-xs text-muted-foreground truncate">{m.system_prompt}</p>
            </div>
            <button onClick={() => setEditing(m)} className="rounded-lg p-2 hover:bg-white/5"><Edit className="h-4 w-4" /></button>
            <button onClick={async () => { if (confirm("Delete?")) { await del({ data: { password, id: m.id } }); reload(); } }} className="rounded-lg p-2 hover:bg-destructive/20 text-destructive"><Trash2 className="h-4 w-4" /></button>
          </div>
        ))}
      </div>
      {editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <div className="glass-strong w-full max-w-lg rounded-2xl p-6 space-y-3">
            <h3 className="font-bold">{editing.id ? "Edit mode" : "New mode"}</h3>
            <div className="grid grid-cols-[80px_1fr] gap-2">
              <input placeholder="🌟" value={editing.emoji ?? ""} onChange={(e) => setEditing({...editing, emoji: e.target.value})} className="glass rounded-lg px-3 py-2 text-center text-xl" />
              <input placeholder="Name" value={editing.name ?? ""} onChange={(e) => setEditing({...editing, name: e.target.value})} className="glass rounded-lg px-3 py-2" />
            </div>
            <textarea placeholder="System prompt" value={editing.system_prompt ?? ""} onChange={(e) => setEditing({...editing, system_prompt: e.target.value})} rows={6} className="glass w-full rounded-lg px-3 py-2 resize-none" />
            <div className="flex items-center gap-4 text-sm">
              <label className="flex items-center gap-2"><input type="checkbox" checked={!!editing.is_pro} onChange={(e) => setEditing({...editing, is_pro: e.target.checked})} /> PRO required</label>
              <label className="flex items-center gap-2"><input type="checkbox" checked={editing.active ?? true} onChange={(e) => setEditing({...editing, active: e.target.checked})} /> Active</label>
              <input type="number" placeholder="Order" value={editing.order ?? ""} onChange={(e) => setEditing({...editing, order: Number(e.target.value)})} className="glass rounded-lg px-2 py-1 w-20" />
            </div>
            <div className="flex gap-2 justify-end">
              <button onClick={() => setEditing(null)} className="px-4 py-2 rounded-lg text-muted-foreground">Cancel</button>
              <button onClick={save} className="px-4 py-2 rounded-lg bg-neon-gradient text-primary-foreground font-bold">Save</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function KnowledgeTab({ password }: { password: string }) {
  type K = { id: string; keyword: string; content: string };
  const [items, setItems] = useState<K[]>([]);
  const [keyword, setKeyword] = useState("");
  const [content, setContent] = useState("");
  const ups = useServerFn(adminUpsertKnowledge);
  const del = useServerFn(adminDeleteKnowledge);
  const reload = async () => {
    const { data } = await supabase.from("knowledge").select("*").order("keyword", { ascending: true });
    setItems((data as K[]) ?? []);
  };
  useEffect(() => { reload(); }, []);
  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!keyword.trim() || !content.trim()) return;
    await ups({ data: { password, keyword, content } });
    setKeyword(""); setContent(""); reload();
  };
  return (
    <div className="space-y-4">
      <form onSubmit={add} className="glass-strong rounded-2xl p-4 grid gap-2">
        <input placeholder="Keyword (e.g. founder)" value={keyword} onChange={(e) => setKeyword(e.target.value)} className="glass rounded-lg px-3 py-2" />
        <textarea placeholder="Answer content" value={content} onChange={(e) => setContent(e.target.value)} rows={3} className="glass rounded-lg px-3 py-2 resize-none" />
        <button className="rounded-lg bg-neon-gradient px-4 py-2 text-sm font-bold text-primary-foreground self-start">Add entry</button>
      </form>
      <div className="space-y-2">
        {items.map((k) => (
          <div key={k.id} className="glass-strong rounded-xl p-3 flex items-start gap-3">
            <div className="flex-1 min-w-0">
              <p className="text-xs font-mono text-primary">{k.keyword}</p>
              <p className="text-sm mt-0.5">{k.content}</p>
            </div>
            <button onClick={async () => { if (confirm("Delete?")) { await del({ data: { password, id: k.id } }); reload(); } }} className="rounded-lg p-2 hover:bg-destructive/20 text-destructive"><Trash2 className="h-4 w-4" /></button>
          </div>
        ))}
      </div>
    </div>
  );
}

function AnnounceTab({ password }: { password: string }) {
  const [val, setVal] = useState("");
  const [saved, setSaved] = useState(false);
  const set = useServerFn(adminSetAnnouncement);
  useEffect(() => {
    supabase.from("settings").select("value").eq("key", "announcement").maybeSingle().then(({ data }) => setVal((data?.value as string) ?? ""));
  }, []);
  const save = async () => { await set({ data: { password, value: val } }); setSaved(true); setTimeout(() => setSaved(false), 2000); };
  return (
    <div className="glass-strong rounded-2xl p-6 max-w-2xl space-y-3">
      <h2 className="font-bold flex items-center gap-2"><Diamond className="h-4 w-4 text-amber-400" /> Sitewide announcement</h2>
      <textarea value={val} onChange={(e) => setVal(e.target.value)} rows={3} placeholder="Leave empty to hide banner" className="w-full glass rounded-lg px-3 py-2 resize-none" />
      <button onClick={save} className="rounded-lg bg-neon-gradient px-4 py-2 text-sm font-bold text-primary-foreground">{saved ? "Saved ✓" : "Save"}</button>
    </div>
  );
}
