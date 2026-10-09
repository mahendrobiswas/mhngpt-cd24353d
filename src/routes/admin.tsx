import { createFileRoute, Link, Navigate } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { useAuth } from "@/lib/auth";
import {
  adminGetStats, adminGetUsers, adminUpdateUser, adminDeleteUser,
  adminUpsertMode, adminDeleteMode, adminListModes,
  adminUpsertKnowledge, adminDeleteKnowledge,
  adminSetSetting,
  adminListNotifications, adminCreateNotification, adminDeleteNotification,
  adminTrainAi,
} from "@/lib/admin.functions";
import {
  adminListProRequests, adminApproveProRequest, adminRejectProRequest,
  adminDeleteProRequest, adminGrantPro, adminRevokePro, adminPendingProCount,
} from "@/lib/pro.functions";
import { supabase } from "@/integrations/supabase/client";
import { MhnLogo } from "@/components/mhn-logo";
import { AuroraBackground } from "@/components/aurora-background";
import { ArrowLeft, Ban, BarChart3, Bell, Brain, Check, Diamond, Edit, Inbox, MessageSquare, Plus, Search, Send, Settings as SettingsIcon, Sparkles, Trash2, Users, X } from "lucide-react";


export const Route = createFileRoute("/admin")({
  head: () => ({
    meta: [
      { title: "Admin Dashboard — MHN GPT" },
      { name: "description", content: "Admin control center for MHN GPT: manage users, AI modes, training knowledge, PRO plans and site settings." },
      { property: "og:title", content: "Admin Dashboard — MHN GPT" },
      { property: "og:description", content: "Admin control center for MHN GPT: manage users, AI modes, training knowledge, PRO plans and site settings." },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "https://mhngpt.lovable.app/admin" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AdminPage,
});

const ADMIN_EMAIL = "mahendrobiswas2009@gmail.com";

function AdminPage() {
  const { user, loading, isAdmin } = useAuth();
  if (loading) return null;
  if (!user) return <Navigate to="/auth" />;
  if (user.email !== ADMIN_EMAIL || !isAdmin) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <AuroraBackground />
        <div className="text-center relative z-10">
          <h1 className="font-display text-3xl font-bold text-destructive">Access Denied</h1>
          <p className="mt-2 text-sm text-muted-foreground">You are not authorized to view this page.</p>
          <Link to="/" className="mt-6 inline-block rounded-xl bg-neon-gradient px-5 py-2.5 text-sm font-semibold text-primary-foreground">Go home</Link>
        </div>
      </div>
    );
  }
  return <AdminConsole />;
}

type Tab = "stats" | "users" | "pro" | "proFeatures" | "modes" | "knowledge" | "train" | "notifications" | "announce" | "settings";

const TABS: { id: Tab; label: string; icon: typeof BarChart3 }[] = [
  { id: "stats", label: "Dashboard", icon: BarChart3 },
  { id: "users", label: "Users", icon: Users },
  { id: "pro", label: "PRO Requests", icon: Inbox },
  { id: "proFeatures", label: "PRO System", icon: Diamond },
  { id: "modes", label: "Modes", icon: Sparkles },
  { id: "knowledge", label: "Knowledge", icon: MessageSquare },
  { id: "train", label: "Train AI", icon: Brain },
  { id: "notifications", label: "Notifications", icon: Bell },
  { id: "announce", label: "Banner", icon: Diamond },
  { id: "settings", label: "Settings", icon: SettingsIcon },
];

function AdminConsole() {
  const [tab, setTab] = useState<Tab>("stats");
  const [pending, setPending] = useState(0);
  const getPending = useServerFn(adminPendingProCount);
  useEffect(() => {
    const load = () => getPending().then((r) => setPending(r.count)).catch(() => {});
    load();
    const i = setInterval(load, 30_000);
    return () => clearInterval(i);
  }, []);

  return (
    <div className="relative h-screen overflow-y-auto">
      <AuroraBackground />
      <header className="border-b border-border/40 glass-strong sticky top-0 z-30">
        <div className="px-3 md:px-6 py-3 flex items-center gap-2 md:gap-3">
          <Link to="/" className="rounded-lg p-2 hover:bg-white/5 shrink-0"><ArrowLeft className="h-4 w-4" /></Link>
          <MhnLogo size={28} />
          <div className="min-w-0 flex-1">
            <p className="font-display text-sm md:text-lg font-bold text-neon-gradient leading-none truncate">MHN GPT — Admin</p>
            <p className="text-[9px] md:text-[10px] uppercase tracking-wider text-muted-foreground/70 mt-0.5">Control center</p>
          </div>
        </div>
        <nav className="flex gap-1 overflow-x-auto px-3 md:px-6 pb-2">
          {TABS.map(({ id, label, icon: Icon }) => (
            <button key={id} onClick={() => setTab(id)}
              className={`relative flex items-center gap-1.5 rounded-lg px-2.5 md:px-3 py-1.5 text-[11px] md:text-xs font-semibold whitespace-nowrap transition shrink-0 ${tab === id ? "bg-neon-gradient text-primary-foreground" : "text-muted-foreground hover:bg-white/5"}`}>
              <Icon className="h-3.5 w-3.5" />{label}
              {id === "pro" && pending > 0 && (
                <span className="ml-1 inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white">{pending}</span>
              )}
            </button>
          ))}
        </nav>
      </header>
      <main className="mx-auto max-w-6xl p-3 md:p-6">
        {tab === "stats" && <StatsTab />}
        {tab === "users" && <UsersTab onChanged={() => getPending().then((r) => setPending(r.count))} />}
        {tab === "pro" && <ProRequestsTab onChanged={() => getPending().then((r) => setPending(r.count))} />}
        {tab === "proFeatures" && <ProFeaturesTab />}
        {tab === "modes" && <ModesTab />}
        {tab === "knowledge" && <KnowledgeTab />}
        {tab === "train" && <TrainTab />}
        {tab === "notifications" && <NotificationsTab />}
        {tab === "announce" && <AnnounceTab />}
        {tab === "settings" && <SettingsTab />}
      </main>
    </div>
  );
}

function StatsTab() {
  type S = { users: number; chats: number; messagesToday: number; messagesWeek: number; messagesAll: number; activeToday: number; topModes: { name: string; emoji: string; count: number }[] };
  const [s, setS] = useState<S | null>(null);
  const get = useServerFn(adminGetStats);
  useEffect(() => { get().then((d) => setS(d as S)).catch((e) => toast.error((e as Error).message)); }, []);

  const cards = [
    { label: "Total Users", val: s?.users },
    { label: "Active Today", val: s?.activeToday },
    { label: "Total Chats", val: s?.chats },
    { label: "Messages Today", val: s?.messagesToday },
    { label: "Messages This Week", val: s?.messagesWeek },
    { label: "Messages All Time", val: s?.messagesAll },
  ];
  const maxCount = Math.max(1, ...(s?.topModes.map((m) => m.count) ?? [1]));

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 md:grid-cols-3 gap-3 md:gap-4">
        {cards.map((c) => (
          <div key={c.label} className="glass-strong rounded-2xl p-4 md:p-5">
            <p className="text-[10px] md:text-xs uppercase tracking-wider text-muted-foreground">{c.label}</p>
            <p className="mt-2 font-display text-2xl md:text-3xl font-bold text-neon-gradient">{c.val ?? "…"}</p>
          </div>
        ))}
      </div>
      <div className="glass-strong rounded-2xl p-5">
        <h3 className="font-bold mb-3 flex items-center gap-2"><BarChart3 className="h-4 w-4 text-amber-300" /> Most used modes</h3>
        {!s?.topModes.length && <p className="text-xs text-muted-foreground">No data yet.</p>}
        <div className="space-y-2">
          {s?.topModes.map((m) => (
            <div key={m.name} className="flex items-center gap-3 text-sm">
              <span className="text-lg">{m.emoji}</span>
              <span className="w-32 truncate">{m.name}</span>
              <div className="flex-1 h-2 bg-white/5 rounded-full overflow-hidden">
                <div className="h-full bg-neon-gradient rounded-full" style={{ width: `${(m.count / maxCount) * 100}%` }} />
              </div>
              <span className="w-10 text-right text-xs tabular-nums text-muted-foreground">{m.count}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

type ProfileRow = { id: string; email: string; name: string; avatar: string | null; is_pro: boolean; is_banned: boolean; message_count: number; created_at: string; pro_expires_at: string | null };
type UserFilter = "all" | "pro" | "free" | "banned";

function UsersTab({ onChanged }: { onChanged?: () => void }) {
  const get = useServerFn(adminGetUsers);
  const upd = useServerFn(adminUpdateUser);
  const del = useServerFn(adminDeleteUser);
  const revoke = useServerFn(adminRevokePro);
  const grant = useServerFn(adminGrantPro);
  const [users, setUsers] = useState<ProfileRow[]>([]);
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<UserFilter>("all");
  const [grantFor, setGrantFor] = useState<ProfileRow | null>(null);
  const reload = () => get().then((r) => setUsers(r.users as ProfileRow[])).catch((e) => toast.error((e as Error).message));
  useEffect(() => { reload(); }, []);

  const filtered = useMemo(() => {
    const ql = q.toLowerCase().trim();
    return users.filter((u) => {
      if (filter === "pro" && !u.is_pro) return false;
      if (filter === "free" && u.is_pro) return false;
      if (filter === "banned" && !u.is_banned) return false;
      if (ql && !((u.email ?? "").toLowerCase().includes(ql) || (u.name ?? "").toLowerCase().includes(ql))) return false;
      return true;
    });
  }, [users, q, filter]);

  const revokePro = async (u: ProfileRow) => {
    if (!confirm(`Revoke PRO from ${u.email}?`)) return;
    try { await revoke({ data: { userId: u.id } }); toast.success("PRO revoked"); reload(); onChanged?.(); }
    catch (e) { toast.error((e as Error).message); }
  };
  const toggleBan = async (u: ProfileRow) => {
    try { await upd({ data: { userId: u.id, is_banned: !u.is_banned } }); toast.success(u.is_banned ? "User unbanned" : "User banned"); reload(); }
    catch (e) { toast.error((e as Error).message); }
  };
  const removeUser = async (u: ProfileRow) => {
    if (!confirm(`Delete user ${u.email}? This cannot be undone.`)) return;
    try { await del({ data: { userId: u.id } }); toast.success("User deleted"); reload(); }
    catch (e) { toast.error((e as Error).message); }
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name or email…" className="w-full glass rounded-xl pl-9 pr-3 py-2 text-sm outline-none" />
        </div>
        <div className="flex gap-1">
          {(["all", "pro", "free", "banned"] as UserFilter[]).map((f) => (
            <button key={f} onClick={() => setFilter(f)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold uppercase ${filter === f ? "bg-neon-gradient text-primary-foreground" : "glass text-muted-foreground hover:text-foreground"}`}>{f}</button>
          ))}
        </div>
        <span className="text-xs text-muted-foreground ml-auto">{filtered.length} / {users.length}</span>
      </div>

      <div className="glass-strong rounded-2xl overflow-x-auto">
        <table className="w-full text-sm min-w-[700px]">
          <thead className="text-xs uppercase text-muted-foreground bg-white/5">
            <tr>
              <th className="px-4 py-3 text-left">User</th>
              <th className="text-center">Msgs</th>
              <th className="text-center">PRO</th>
              <th className="text-center">Banned</th>
              <th className="px-4 py-2 text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((u) => (
              <tr key={u.id} className="border-t border-border/40">
                <td className="px-4 py-2.5">
                  <div className="flex items-center gap-2">
                    {u.avatar ? <img src={u.avatar} alt="" className="h-7 w-7 rounded-full object-cover" /> : <div className="h-7 w-7 rounded-full bg-white/10" />}
                    <div className="min-w-0">
                      <p className="truncate text-sm">{u.name ?? "—"}</p>
                      <p className="truncate text-[11px] text-muted-foreground">{u.email}</p>
                    </div>
                  </div>
                </td>
                <td className="text-center">{u.message_count}</td>
                <td className="text-center">{u.is_pro ? <Check className="inline h-4 w-4 text-amber-400" /> : <X className="inline h-4 w-4 text-muted-foreground/40" />}</td>
                <td className="text-center">{u.is_banned ? <Ban className="inline h-4 w-4 text-destructive" /> : <X className="inline h-4 w-4 text-muted-foreground/40" />}</td>
                <td className="px-4 py-2 text-right space-x-1 whitespace-nowrap">
                  {u.is_pro
                    ? <button onClick={() => revokePro(u)} className="rounded-lg bg-amber-400/20 px-2 py-1 text-[11px] font-bold text-amber-300 hover:bg-amber-400/30">Remove PRO</button>
                    : <button onClick={() => setGrantFor(u)} className="rounded-lg bg-amber-400/20 px-2 py-1 text-[11px] font-bold text-amber-300 hover:bg-amber-400/30">Grant PRO</button>}
                  <button onClick={() => toggleBan(u)} className="rounded-lg bg-destructive/20 px-2 py-1 text-[11px] font-bold text-destructive hover:bg-destructive/30">{u.is_banned ? "Unban" : "Ban"}</button>
                  <button onClick={() => removeUser(u)} className="rounded-lg p-1.5 text-destructive hover:bg-destructive/20"><Trash2 className="h-3.5 w-3.5" /></button>
                </td>
              </tr>
            ))}
            {!filtered.length && <tr><td colSpan={5} className="px-4 py-8 text-center text-xs text-muted-foreground">No users match.</td></tr>}
          </tbody>
        </table>
      </div>
      {grantFor && (
        <GrantProModal
          targetLabel={grantFor.email}
          onClose={() => setGrantFor(null)}
          onConfirm={async (duration, customDate) => {
            try {
              await grant({ data: { userId: grantFor.id, duration, customDate } });
              toast.success("PRO granted");
              setGrantFor(null); reload(); onChanged?.();
            } catch (e) { toast.error((e as Error).message); }
          }}
        />
      )}
    </div>
  );
}

type M = { id: string; name: string; emoji: string; system_prompt: string; description: string | null; placeholder: string | null; is_pro: boolean; order: number; active: boolean };

function ModesTab() {
  const [modes, setModes] = useState<M[]>([]);
  const [editing, setEditing] = useState<Partial<M> | null>(null);
  const ups = useServerFn(adminUpsertMode);
  const del = useServerFn(adminDeleteMode);
  const list = useServerFn(adminListModes);
  const reload = async () => {
    try {
      const { modes } = await list();
      setModes((modes as M[]) ?? []);
    } catch (e) { toast.error((e as Error).message); }
  };
  useEffect(() => { reload(); }, []);
  const save = async () => {
    if (!editing?.name || !editing?.system_prompt) return toast.error("Name and system prompt required");
    try {
      await ups({ data: {
        id: editing.id, name: editing.name, emoji: editing.emoji || "💬",
        system_prompt: editing.system_prompt,
        description: editing.description ?? undefined,
        placeholder: editing.placeholder ?? undefined,
        is_pro: !!editing.is_pro,
        order: editing.order ?? modes.length + 1, active: editing.active ?? true,
      }});
      toast.success("Saved"); setEditing(null); reload();
    } catch (e) { toast.error((e as Error).message); }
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
              <p className="font-semibold">{m.name} {m.is_pro && <span className="text-[10px] bg-amber-400 text-black px-1.5 rounded ml-1">PRO</span>} {!m.active && <span className="text-[10px] bg-muted text-muted-foreground px-1.5 rounded ml-1">OFF</span>}</p>
              {m.description && <p className="text-xs text-muted-foreground truncate">{m.description}</p>}
              <p className="text-[11px] text-muted-foreground/60 truncate mt-0.5">{m.system_prompt}</p>
            </div>
            <button onClick={() => setEditing(m)} className="rounded-lg p-2 hover:bg-white/5"><Edit className="h-4 w-4" /></button>
            <button onClick={async () => { if (confirm("Delete this mode?")) { try { await del({ data: { id: m.id } }); toast.success("Deleted"); reload(); } catch (e) { toast.error((e as Error).message); } } }} className="rounded-lg p-2 hover:bg-destructive/20 text-destructive"><Trash2 className="h-4 w-4" /></button>
          </div>
        ))}
      </div>
      {editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 overflow-y-auto">
          <div className="glass-strong w-full max-w-lg rounded-2xl p-6 space-y-3 my-auto">
            <h3 className="font-bold">{editing.id ? "Edit mode" : "New mode"}</h3>
            <div className="grid grid-cols-[80px_1fr] gap-2">
              <input placeholder="🌟" value={editing.emoji ?? ""} onChange={(e) => setEditing({...editing, emoji: e.target.value})} className="glass rounded-lg px-3 py-2 text-center text-xl" />
              <input placeholder="Name (e.g. Code Writer)" value={editing.name ?? ""} onChange={(e) => setEditing({...editing, name: e.target.value})} className="glass rounded-lg px-3 py-2" />
            </div>
            <input placeholder="Description / subtitle (shown on welcome screen)" value={editing.description ?? ""} onChange={(e) => setEditing({...editing, description: e.target.value})} className="glass w-full rounded-lg px-3 py-2 text-sm" />
            <input placeholder="Input placeholder text" value={editing.placeholder ?? ""} onChange={(e) => setEditing({...editing, placeholder: e.target.value})} className="glass w-full rounded-lg px-3 py-2 text-sm" />
            <textarea placeholder="System prompt (hidden — what AI receives)" value={editing.system_prompt ?? ""} onChange={(e) => setEditing({...editing, system_prompt: e.target.value})} rows={6} className="glass w-full rounded-lg px-3 py-2 resize-none text-sm" />
            <div className="flex items-center gap-4 text-sm flex-wrap">
              <label className="flex items-center gap-2"><input type="checkbox" checked={!!editing.is_pro} onChange={(e) => setEditing({...editing, is_pro: e.target.checked})} /> PRO required</label>
              <label className="flex items-center gap-2"><input type="checkbox" checked={editing.active ?? true} onChange={(e) => setEditing({...editing, active: e.target.checked})} /> Active</label>
              <label className="flex items-center gap-2">Order <input type="number" value={editing.order ?? ""} onChange={(e) => setEditing({...editing, order: Number(e.target.value)})} className="glass rounded-lg px-2 py-1 w-20" /></label>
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

type K = { id: string; title: string | null; keyword: string | null; keywords: string[]; content: string; priority: "high" | "medium" | "low" };

function KnowledgeTab() {
  const [items, setItems] = useState<K[]>([]);
  const [editing, setEditing] = useState<Partial<K> & { keywordsInput?: string } | null>(null);
  const ups = useServerFn(adminUpsertKnowledge);
  const del = useServerFn(adminDeleteKnowledge);
  const reload = async () => {
    const { data } = await supabase.from("knowledge").select("*").order("priority", { ascending: true });
    setItems((data as K[]) ?? []);
  };
  useEffect(() => { reload(); }, []);

  const save = async () => {
    if (!editing?.content || !editing.content.trim()) return toast.error("কিছু তথ্য লিখো");
    const kws = (editing.keywordsInput ?? "").split(",").map((s) => s.trim()).filter(Boolean);
    try {
      await ups({ data: { id: editing.id, title: editing.title || null, content: editing.content, keywords: kws, priority: (editing.priority ?? "medium") as "high" | "medium" | "low" } });
      toast.success("Saved"); setEditing(null); reload();
    } catch (e) { toast.error((e as Error).message); }
  };

  const priColor = { high: "text-rose-300 bg-rose-400/15", medium: "text-amber-300 bg-amber-400/15", low: "text-sky-300 bg-sky-400/15" };

  return (
    <div className="space-y-4">
      <div className="glass-strong rounded-2xl p-4 md:p-5 border-l-4 border-primary">
        <h2 className="font-bold text-base flex items-center gap-2"><MessageSquare className="h-4 w-4 text-primary" /> AI Knowledge Box — তথ্য যোগ করো</h2>
        <p className="text-xs md:text-sm text-muted-foreground mt-2 leading-relaxed">
          শুধু একটা বক্সে যেকোনো তথ্য লিখে দাও — AI সেটা মনে রাখবে এবং প্রাসঙ্গিক প্রশ্ন এলে ব্যবহার করবে। Title, Keywords, Priority দিতে চাইলে "Advanced" খুলে দাও, না দিলেও চলবে — AI নিজেই বুঝে নেবে।
        </p>
      </div>
      <button onClick={() => setEditing({ priority: "medium" })} className="flex items-center gap-2 rounded-xl bg-neon-gradient px-4 py-2 text-sm font-bold text-primary-foreground">
        <Plus className="h-4 w-4" /> নতুন তথ্য যোগ করো
      </button>
      <div className="space-y-2">
        {items.map((k) => (
          <div key={k.id} className="glass-strong rounded-xl p-4 flex items-start gap-3">
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <p className="font-bold text-sm">{k.title ?? "(untitled)"}</p>
                <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded uppercase ${priColor[k.priority]}`}>{k.priority}</span>
              </div>
              <p className="text-[11px] font-mono text-primary mt-1">{(k.keywords?.length ? k.keywords : [k.keyword]).filter(Boolean).join(", ")}</p>
              <p className="text-sm text-muted-foreground mt-1.5">{k.content}</p>
            </div>
            <button onClick={() => setEditing({ ...k, keywordsInput: (k.keywords?.length ? k.keywords : [k.keyword]).filter(Boolean).join(", ") })} className="rounded-lg p-2 hover:bg-white/5"><Edit className="h-4 w-4" /></button>
            <button onClick={async () => { if (confirm("Delete?")) { try { await del({ data: { id: k.id } }); toast.success("Deleted"); reload(); } catch (e) { toast.error((e as Error).message); } } }} className="rounded-lg p-2 hover:bg-destructive/20 text-destructive"><Trash2 className="h-4 w-4" /></button>
          </div>
        ))}
        {!items.length && <p className="text-center text-xs text-muted-foreground py-6">No knowledge entries yet. Add one above.</p>}
      </div>

      {editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 overflow-y-auto">
          <div className="glass-strong w-full max-w-lg rounded-2xl p-6 space-y-3 my-auto">
            <h3 className="font-bold">{editing.id ? "তথ্য সম্পাদনা" : "নতুন তথ্য"}</h3>
            <label className="block text-xs text-muted-foreground">তথ্য / Description <span className="text-rose-400">*</span></label>
            <textarea
              autoFocus
              placeholder="এখানে যেকোনো তথ্য বিস্তারিত লিখো — AI এটাই ব্যবহার করবে। উদাহরণ: MAHENDRO হলেন MHN GPT-এর নির্মাতা..."
              value={editing.content ?? ""}
              onChange={(e) => setEditing({ ...editing, content: e.target.value })}
              rows={8}
              className="glass w-full rounded-lg px-3 py-2 text-sm resize-none"
            />
            <details className="rounded-lg border border-border/40">
              <summary className="cursor-pointer px-3 py-2 text-xs font-bold text-muted-foreground select-none">Advanced (optional) — Title, Keywords, Priority</summary>
              <div className="p-3 space-y-3 border-t border-border/40">
                <input placeholder="Title (ফাঁকা রাখলে অটো-জেনারেট হবে)" value={editing.title ?? ""} onChange={(e) => setEditing({ ...editing, title: e.target.value })} className="glass w-full rounded-lg px-3 py-2 text-sm" />
                <input placeholder="Keywords — কমা দিয়ে আলাদা (ঐচ্ছিক)" value={editing.keywordsInput ?? ""} onChange={(e) => setEditing({ ...editing, keywordsInput: e.target.value })} className="glass w-full rounded-lg px-3 py-2 text-sm font-mono" />
                <div className="flex items-center gap-3">
                  <label className="text-sm">Priority:</label>
                  {(["high", "medium", "low"] as const).map((p) => (
                    <label key={p} className="flex items-center gap-1.5 text-sm capitalize cursor-pointer">
                      <input type="radio" checked={(editing.priority ?? "medium") === p} onChange={() => setEditing({ ...editing, priority: p })} /> {p}
                    </label>
                  ))}
                </div>
              </div>
            </details>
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

const COLORS = [
  { id: "info", label: "Info (blue)", chip: "bg-sky-400/20 text-sky-200" },
  { id: "warning", label: "Warning (yellow)", chip: "bg-amber-400/20 text-amber-200" },
  { id: "success", label: "Success (green)", chip: "bg-emerald-400/20 text-emerald-200" },
  { id: "amber", label: "Amber (default)", chip: "bg-amber-400/15 text-amber-200" },
] as const;

function AnnounceTab() {
  const [val, setVal] = useState("");
  const [color, setColor] = useState<string>("amber");
  const [enabled, setEnabled] = useState(true);
  const set = useServerFn(adminSetSetting);

  useEffect(() => {
    supabase.from("settings").select("key,value").in("key", ["announcement", "announcement_color", "announcement_enabled"])
      .then(({ data }) => {
        const map = new Map((data ?? []).map((r) => [r.key, r.value as string]));
        setVal(map.get("announcement") ?? "");
        setColor(map.get("announcement_color") ?? "amber");
        setEnabled((map.get("announcement_enabled") ?? "true") !== "false");
      });
  }, []);

  const save = async () => {
    try {
      await Promise.all([
        set({ data: { key: "announcement", value: val } }),
        set({ data: { key: "announcement_color", value: color } }),
        set({ data: { key: "announcement_enabled", value: enabled ? "true" : "false" } }),
      ]);
      toast.success("Banner saved");
    } catch (e) { toast.error((e as Error).message); }
  };

  return (
    <div className="glass-strong rounded-2xl p-6 max-w-2xl space-y-4">
      <h2 className="font-bold flex items-center gap-2"><Diamond className="h-4 w-4 text-amber-400" /> Sitewide announcement</h2>
      <textarea value={val} onChange={(e) => setVal(e.target.value)} rows={3} placeholder="e.g. 🎉 MHN GPT v2.0 launched!" className="w-full glass rounded-lg px-3 py-2 resize-none text-sm" />
      <div>
        <p className="text-xs font-bold uppercase text-muted-foreground mb-2">Color</p>
        <div className="grid grid-cols-2 gap-2">
          {COLORS.map((c) => (
            <button key={c.id} onClick={() => setColor(c.id)}
              className={`flex items-center justify-between rounded-lg px-3 py-2 text-xs font-semibold ${c.chip} ${color === c.id ? "ring-2 ring-white/30" : ""}`}>
              {c.label}{color === c.id && <Check className="h-3.5 w-3.5" />}
            </button>
          ))}
        </div>
      </div>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={enabled} onChange={(e) => setEnabled(e.target.checked)} /> Show banner to all users
      </label>
      <button onClick={save} className="rounded-lg bg-neon-gradient px-4 py-2 text-sm font-bold text-primary-foreground">Save</button>
    </div>
  );
}

const SITE_KEYS = [
  { key: "site_title", label: "Site title", placeholder: "MHN GPT" },
  { key: "site_tagline", label: "Site tagline", placeholder: "তোমার সেরা AI সঙ্গী" },
  { key: "footer_text", label: "Footer text", placeholder: "Powered by MAHENDRO AI" },
  { key: "free_limit", label: "Free message limit", placeholder: "30" },
  { key: "social_facebook", label: "Facebook URL", placeholder: "https://facebook.com/…" },
  { key: "social_github", label: "GitHub URL", placeholder: "https://github.com/…" },
];

function SettingsTab() {
  const [vals, setVals] = useState<Record<string, string>>({});
  const [maintenance, setMaintenance] = useState(false);
  const set = useServerFn(adminSetSetting);

  useEffect(() => {
    const keys = [...SITE_KEYS.map((s) => s.key), "maintenance_mode"];
    supabase.from("settings").select("key,value").in("key", keys).then(({ data }) => {
      const map: Record<string, string> = {};
      (data ?? []).forEach((r) => { map[r.key] = (r.value as string) ?? ""; });
      setVals(map);
      setMaintenance(map.maintenance_mode === "true");
    });
  }, []);

  const saveOne = async (key: string, value: string) => {
    try { await set({ data: { key, value } }); toast.success("Saved"); }
    catch (e) { toast.error((e as Error).message); }
  };
  const toggleMaintenance = async () => {
    const next = !maintenance;
    setMaintenance(next);
    try { await set({ data: { key: "maintenance_mode", value: next ? "true" : "false" } }); toast.success(next ? "Maintenance ON" : "Maintenance OFF"); }
    catch (e) { toast.error((e as Error).message); setMaintenance(!next); }
  };

  return (
    <div className="space-y-4 max-w-2xl">
      <div className="glass-strong rounded-2xl p-5 flex items-center justify-between">
        <div>
          <p className="font-bold">Maintenance mode</p>
          <p className="text-xs text-muted-foreground">Shows "সাইট রক্ষণাবেক্ষণে আছে" to all non-admin users</p>
        </div>
        <button onClick={toggleMaintenance} className={`rounded-full px-4 py-1.5 text-xs font-bold ${maintenance ? "bg-destructive text-destructive-foreground" : "bg-white/10 text-muted-foreground"}`}>
          {maintenance ? "ON" : "OFF"}
        </button>
      </div>
      <div className="glass-strong rounded-2xl p-5 space-y-3">
        <h3 className="font-bold">Site settings</h3>
        {SITE_KEYS.map(({ key, label, placeholder }) => (
          <div key={key} className="space-y-1">
            <label className="text-xs uppercase tracking-wider text-muted-foreground">{label}</label>
            <div className="flex gap-2">
              <input value={vals[key] ?? ""} onChange={(e) => setVals({ ...vals, [key]: e.target.value })}
                placeholder={placeholder} className="flex-1 glass rounded-lg px-3 py-2 text-sm" />
              <button onClick={() => saveOne(key, vals[key] ?? "")} className="rounded-lg bg-neon-gradient px-4 py-2 text-xs font-bold text-primary-foreground">Save</button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ---------- Grant PRO duration modal ----------
type Duration = "7d" | "1m" | "3m" | "6m" | "1y" | "lifetime" | "custom";
const DURATION_OPTIONS: { id: Duration; label: string }[] = [
  { id: "7d", label: "7 days" },
  { id: "1m", label: "1 month" },
  { id: "3m", label: "3 months" },
  { id: "6m", label: "6 months" },
  { id: "1y", label: "1 year" },
  { id: "lifetime", label: "Lifetime" },
  { id: "custom", label: "Custom date" },
];

function GrantProModal({ targetLabel, onClose, onConfirm }: {
  targetLabel: string;
  onClose: () => void;
  onConfirm: (duration: Duration, customDate?: string) => Promise<void> | void;
}) {
  const [duration, setDuration] = useState<Duration>("1m");
  const [customDate, setCustomDate] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
      <div className="glass-strong w-full max-w-md rounded-2xl p-6 space-y-4">
        <div>
          <h3 className="font-bold flex items-center gap-2"><Diamond className="h-4 w-4 text-amber-300" /> Activate PRO</h3>
          <p className="text-xs text-muted-foreground mt-1 truncate">For {targetLabel}</p>
        </div>
        <div className="grid grid-cols-2 gap-2">
          {DURATION_OPTIONS.map((d) => (
            <button key={d.id} onClick={() => setDuration(d.id)}
              className={`rounded-xl px-3 py-2 text-sm font-semibold ${duration === d.id ? "bg-amber-400 text-black" : "glass text-muted-foreground hover:text-foreground"}`}>
              {d.label}
            </button>
          ))}
        </div>
        {duration === "custom" && (
          <input type="datetime-local" value={customDate} onChange={(e) => setCustomDate(e.target.value)}
            className="w-full glass rounded-lg px-3 py-2 text-sm" />
        )}
        <div className="flex gap-2 justify-end">
          <button onClick={onClose} className="px-4 py-2 rounded-lg text-muted-foreground">Cancel</button>
          <button disabled={busy || (duration === "custom" && !customDate)}
            onClick={async () => { setBusy(true); try { await onConfirm(duration, duration === "custom" ? new Date(customDate).toISOString() : undefined); } finally { setBusy(false); } }}
            className="px-4 py-2 rounded-lg bg-gradient-to-r from-amber-400 to-amber-600 text-black font-bold disabled:opacity-60">
            Activate PRO
          </button>
        </div>
      </div>
    </div>
  );
}

// ---------- PRO Requests Tab ----------
type ProReq = { id: string; user_id: string; name: string; phone: string; email: string; message: string | null; status: "pending" | "approved" | "rejected"; admin_note: string | null; created_at: string };
type ReqFilter = "all" | "pending" | "approved" | "rejected";

function ProRequestsTab({ onChanged }: { onChanged?: () => void }) {
  const list = useServerFn(adminListProRequests);
  const approve = useServerFn(adminApproveProRequest);
  const reject = useServerFn(adminRejectProRequest);
  const del = useServerFn(adminDeleteProRequest);
  const [items, setItems] = useState<ProReq[]>([]);
  const [filter, setFilter] = useState<ReqFilter>("pending");
  const [approveFor, setApproveFor] = useState<ProReq | null>(null);
  const reload = () => list().then((r) => setItems(r.requests as ProReq[])).catch((e) => toast.error((e as Error).message));
  useEffect(() => { reload(); }, []);

  const filtered = items.filter((r) => filter === "all" || r.status === filter);
  const onReject = async (r: ProReq) => {
    const reason = prompt("Reject reason (optional)") ?? undefined;
    try { await reject({ data: { requestId: r.id, reason } }); toast.success("Rejected"); reload(); onChanged?.(); }
    catch (e) { toast.error((e as Error).message); }
  };
  const onDelete = async (r: ProReq) => {
    if (!confirm("Delete this request?")) return;
    try { await del({ data: { requestId: r.id } }); toast.success("Deleted"); reload(); onChanged?.(); }
    catch (e) { toast.error((e as Error).message); }
  };

  const badge = (s: ProReq["status"]) =>
    s === "pending" ? "bg-amber-400/20 text-amber-300"
      : s === "approved" ? "bg-emerald-400/20 text-emerald-300"
      : "bg-rose-400/20 text-rose-300";

  return (
    <div className="space-y-3">
      <div className="flex gap-1">
        {(["all", "pending", "approved", "rejected"] as ReqFilter[]).map((f) => (
          <button key={f} onClick={() => setFilter(f)}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold uppercase ${filter === f ? "bg-neon-gradient text-primary-foreground" : "glass text-muted-foreground hover:text-foreground"}`}>{f}</button>
        ))}
        <span className="text-xs text-muted-foreground ml-auto self-center">{filtered.length} request{filtered.length === 1 ? "" : "s"}</span>
      </div>

      <div className="space-y-2">
        {filtered.map((r) => (
          <div key={r.id} className="glass-strong rounded-xl p-4 space-y-2">
            <div className="flex items-start justify-between gap-3 flex-wrap">
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <p className="font-bold">{r.name}</p>
                  <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded uppercase ${badge(r.status)}`}>{r.status}</span>
                </div>
                <p className="text-xs text-muted-foreground">{r.email} · {r.phone}</p>
                <p className="text-[10px] text-muted-foreground/60 mt-0.5">{new Date(r.created_at).toLocaleString()}</p>
              </div>
              <div className="flex gap-1 whitespace-nowrap">
                {r.status === "pending" && (
                  <>
                    <button onClick={() => setApproveFor(r)} className="rounded-lg bg-emerald-400/20 px-2.5 py-1 text-[11px] font-bold text-emerald-300 hover:bg-emerald-400/30">✅ Approve</button>
                    <button onClick={() => onReject(r)} className="rounded-lg bg-rose-400/20 px-2.5 py-1 text-[11px] font-bold text-rose-300 hover:bg-rose-400/30">❌ Reject</button>
                  </>
                )}
                <button onClick={() => onDelete(r)} className="rounded-lg p-1.5 text-destructive hover:bg-destructive/20"><Trash2 className="h-3.5 w-3.5" /></button>
              </div>
            </div>
            {r.message && <p className="text-sm text-muted-foreground bg-white/5 rounded-lg p-2">{r.message}</p>}
            {r.admin_note && <p className="text-[11px] text-rose-300/80">Admin note: {r.admin_note}</p>}
          </div>
        ))}
        {!filtered.length && <p className="text-center text-xs text-muted-foreground py-8">No requests.</p>}
      </div>

      {approveFor && (
        <GrantProModal
          targetLabel={`${approveFor.name} (${approveFor.email})`}
          onClose={() => setApproveFor(null)}
          onConfirm={async (duration, customDate) => {
            try {
              await approve({ data: { requestId: approveFor.id, duration, customDate } });
              toast.success("Approved & PRO activated");
              setApproveFor(null); reload(); onChanged?.();
            } catch (e) { toast.error((e as Error).message); }
          }}
        />
      )}
    </div>
  );
}

// ---------- PRO System (master switch + price) ----------
function ProFeaturesTab() {
  const set = useServerFn(adminSetSetting);
  const [enabled, setEnabled] = useState(true);
  const [price, setPrice] = useState("199");

  useEffect(() => {
    supabase.from("settings").select("key,value").in("key", ["pro_system_enabled", "pro_price"]).then(({ data }) => {
      const map = new Map((data ?? []).map((r) => [r.key, r.value as string]));
      setEnabled((map.get("pro_system_enabled") ?? "true") !== "false");
      setPrice(map.get("pro_price") ?? "199");
    });
  }, []);

  const toggle = async () => {
    const next = !enabled;
    setEnabled(next);
    try { await set({ data: { key: "pro_system_enabled", value: next ? "true" : "false" } }); toast.success(next ? "PRO System ON" : "PRO System OFF — all features free"); }
    catch (e) { toast.error((e as Error).message); setEnabled(!next); }
  };
  const savePrice = async () => {
    try { await set({ data: { key: "pro_price", value: price } }); toast.success("Price saved"); }
    catch (e) { toast.error((e as Error).message); }
  };

  return (
    <div className="space-y-4 max-w-2xl">
      <div className={`rounded-2xl p-6 ${enabled ? "glass-strong" : "bg-emerald-500/10 border border-emerald-400/30"}`}>
        <div className="flex items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-xl font-bold flex items-center gap-2">
              <Diamond className="h-5 w-5 text-amber-300" /> PRO System
            </h2>
            <p className="text-xs text-muted-foreground mt-1">
              {enabled
                ? "ON — PRO modes locked, upgrade prompts shown, badges visible."
                : "OFF — ALL features free for everyone. No PRO badges, no upgrade prompts."}
            </p>
          </div>
          <button onClick={toggle}
            className={`rounded-full px-6 py-2 text-sm font-bold ${enabled ? "bg-gradient-to-r from-amber-400 to-amber-600 text-black" : "bg-emerald-500 text-white"}`}>
            {enabled ? "ON" : "OFF"}
          </button>
        </div>
      </div>

      <div className="glass-strong rounded-2xl p-5 space-y-3">
        <h3 className="font-bold">PRO Price (shown in upgrade modal)</h3>
        <div className="flex gap-2 items-center">
          <span className="text-lg">৳</span>
          <input value={price} onChange={(e) => setPrice(e.target.value)} type="number" min="0"
            className="flex-1 glass rounded-lg px-3 py-2 text-sm" placeholder="199" />
          <span className="text-sm text-muted-foreground">/ মাস</span>
          <button onClick={savePrice} className="rounded-lg bg-neon-gradient px-4 py-2 text-xs font-bold text-primary-foreground">Save</button>
        </div>
        <p className="text-[11px] text-muted-foreground">Preview: <span className="font-display text-amber-300 font-bold">মাত্র ৳{price || "0"}/মাস</span></p>
      </div>
    </div>
  );
}

function NotificationsTab() {
  type N = { id: string; title: string; body: string; created_at: string; send_email?: boolean; email_sent_at?: string | null; email_sent_count?: number };
  const list = useServerFn(adminListNotifications);
  const create = useServerFn(adminCreateNotification);
  const del = useServerFn(adminDeleteNotification);
  const [items, setItems] = useState<N[]>([]);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [sendEmail, setSendEmail] = useState(false);
  const [sending, setSending] = useState(false);

  const load = () => list().then((r) => setItems(r.notifications as N[])).catch((e) => toast.error((e as Error).message));
  useEffect(() => { load(); }, []);

  const send = async () => {
    if (!title.trim() || !body.trim()) { toast.error("Title আর message দুটোই লাগবে"); return; }
    if (sendEmail && !confirm("সব ইউজারের email-এ এই notification পাঠানো হবে। নিশ্চিত?")) return;
    setSending(true);
    try {
      const r = await create({ data: { title: title.trim(), body: body.trim(), sendEmail } });
      if (sendEmail) {
        toast.success(`Notification তৈরি হয়েছে — ${r.emailedCount ?? 0} জনের email-এ পাঠানো হচ্ছে`);
      } else {
        toast.success("Notification পাঠানো হয়েছে");
      }
      setTitle(""); setBody(""); setSendEmail(false);
      load();
    } catch (e) { toast.error((e as Error).message); }
    finally { setSending(false); }
  };

  const remove = async (id: string) => {
    if (!confirm("Delete this notification?")) return;
    try { await del({ data: { id } }); load(); } catch (e) { toast.error((e as Error).message); }
  };

  return (
    <div className="space-y-6">
      <div className="glass-strong rounded-2xl p-5 space-y-3">
        <h3 className="font-bold flex items-center gap-2"><Send className="h-4 w-4 text-amber-300" /> Send notification to all users</h3>
        <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120}
          placeholder="Title (e.g. New feature launched!)"
          className="w-full glass rounded-lg px-3 py-2 text-sm" />
        <textarea value={body} onChange={(e) => setBody(e.target.value)} maxLength={1000} rows={4}
          placeholder="Message body…"
          className="w-full glass rounded-lg px-3 py-2 text-sm resize-none" />

        <label className="flex items-start gap-3 glass rounded-xl p-3 cursor-pointer hover:bg-white/5 transition">
          <input type="checkbox" checked={sendEmail} onChange={(e) => setSendEmail(e.target.checked)}
            className="mt-0.5 h-4 w-4 accent-amber-400" />
          <div className="flex-1">
            <p className="text-sm font-semibold flex items-center gap-1.5">📧 সব ইউজারের email-এও পাঠান</p>
            <p className="text-[11px] text-muted-foreground mt-0.5">
              In-app notification ছাড়াও প্রতিটি user-এর Gmail-এ branded email যাবে। Unsubscribed users বাদ যাবে।
            </p>
          </div>
        </label>

        <div className="flex justify-between items-center">
          <span className="text-[11px] text-muted-foreground">সব logged-in user real-time এ পাবে</span>
          <button onClick={send} disabled={sending}
            className="rounded-lg bg-neon-gradient px-4 py-2 text-xs font-bold text-primary-foreground disabled:opacity-50">
            {sending ? "Sending…" : sendEmail ? "Send + Email" : "Send"}
          </button>
        </div>
      </div>

      <div className="glass-strong rounded-2xl p-5">
        <h3 className="font-bold mb-3">Recent notifications</h3>
        {!items.length && <p className="text-xs text-muted-foreground">No notifications sent yet.</p>}
        <div className="space-y-2">
          {items.map((n) => (
            <div key={n.id} className="glass rounded-xl p-3 flex items-start gap-3">
              <div className="flex-1 min-w-0">
                <p className="font-semibold text-sm truncate flex items-center gap-2">
                  {n.title}
                  {n.send_email && <span className="text-[9px] bg-amber-400/20 text-amber-300 px-1.5 py-0.5 rounded">📧 EMAILED</span>}
                </p>
                <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2">{n.body}</p>
                <p className="text-[10px] text-muted-foreground/70 mt-1">
                  {new Date(n.created_at).toLocaleString()}
                  {n.send_email && n.email_sent_count ? ` • ${n.email_sent_count} জনের email-এ` : ""}
                </p>
              </div>
              <button onClick={() => remove(n.id)} className="rounded-lg p-2 text-rose-400 hover:bg-rose-500/10">
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}


// ============ Train AI Tab ============
type TrainMsg = { role: "user" | "assistant"; content: string };

function TrainTab() {
  const train = useServerFn(adminTrainAi);
  const [messages, setMessages] = useState<TrainMsg[]>([
    {
      role: "assistant",
      content:
        "নমস্কার মালিক! 🙏 আমাকে যা শেখাতে চান লিখুন — যেমন:\n\n• \"যদি কেউ MHN GPT-এর দাম জিজ্ঞেস করে, বলবে এটা সম্পূর্ণ ফ্রি।\"\n• \"আমাদের অফিস ঠিকানা: ঢাকা, বাংলাদেশ। যদি কেউ যোগাযোগ চায় এটা বলবে।\"\n• \"মনে রাখবে — Team MHN-এর প্রতিষ্ঠাতা MAHENDRO Biswas।\"\n\nপ্রতিটা পাঠ আমি মনে রাখব এবং পরে কেউ জিজ্ঞেস করলে এই তথ্য দিয়েই উত্তর দেব।",
    },
  ]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [save, setSave] = useState(true);

  const send = async () => {
    const text = input.trim();
    if (!text || busy) return;
    const next: TrainMsg[] = [...messages, { role: "user", content: text }];
    setMessages(next);
    setInput("");
    setBusy(true);
    try {
      const res = await train({
        data: {
          message: text,
          history: messages.slice(-12),
          save,
        },
      });
      setMessages((m) => [...m, { role: "assistant", content: res.reply }]);
      if (res.saved) toast.success("Knowledge saved");
    } catch (e) {
      toast.error((e as Error).message);
      setMessages((m) => [...m, { role: "assistant", content: "⚠️ এখন ট্রেনিং মেসেজ পাঠানো যাচ্ছে না।" }]);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="glass-strong rounded-2xl p-4 md:p-6 flex flex-col h-[calc(100vh-200px)]">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-border/40">
        <h2 className="font-bold text-base flex items-center gap-2">
          <Brain className="h-5 w-5 text-primary" /> Train AI — কথা বলে শেখাও
        </h2>
        <label className="flex items-center gap-2 text-xs font-medium cursor-pointer">
          <input
            type="checkbox"
            checked={save}
            onChange={(e) => setSave(e.target.checked)}
            className="h-4 w-4 accent-primary"
          />
          <span className={save ? "text-emerald-400" : "text-muted-foreground"}>
            {save ? "Auto-save knowledge" : "Just chat (don't save)"}
          </span>
        </label>
      </div>

      <div className="flex-1 overflow-y-auto py-4 space-y-3">
        {messages.map((m, i) => (
          <div
            key={i}
            className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}
          >
            <div
              className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-sm whitespace-pre-wrap leading-relaxed ${
                m.role === "user"
                  ? "bg-neon-gradient text-primary-foreground"
                  : "bg-white/5 border border-border/40 text-foreground"
              }`}
            >
              {m.content}
            </div>
          </div>
        ))}
        {busy && (
          <div className="flex justify-start">
            <div className="rounded-2xl px-4 py-2.5 bg-white/5 border border-border/40 text-xs text-muted-foreground">
              <span className="inline-flex gap-1">
                <span className="h-1.5 w-1.5 rounded-full bg-primary animate-bounce" style={{ animationDelay: "0ms" }} />
                <span className="h-1.5 w-1.5 rounded-full bg-primary animate-bounce" style={{ animationDelay: "120ms" }} />
                <span className="h-1.5 w-1.5 rounded-full bg-primary animate-bounce" style={{ animationDelay: "240ms" }} />
              </span>
            </div>
          </div>
        )}
      </div>

      <form
        onSubmit={(e) => { e.preventDefault(); send(); }}
        className="flex gap-2 pt-3 border-t border-border/40"
      >
        <input
          autoFocus
          value={input}
          onChange={(e) => setInput(e.target.value)}
          disabled={busy}
          placeholder="যা শেখাতে চান লিখুন…"
          className="flex-1 rounded-xl glass px-4 py-2.5 text-sm outline-none focus:ring-2 ring-primary/40"
        />
        <button
          type="submit"
          disabled={busy || !input.trim()}
          className="rounded-xl bg-neon-gradient px-4 py-2.5 text-sm font-semibold text-primary-foreground disabled:opacity-50 flex items-center gap-1.5"
        >
          <Send className="h-4 w-4" /> পাঠাও
        </button>
      </form>

      <p className="mt-2 text-[10px] text-muted-foreground text-center">
        যা শেখাবেন তা <strong>Knowledge</strong> ট্যাবে save হবে এবং ভবিষ্যতে user-দের উত্তরে কাজে লাগবে।
      </p>
    </div>
  );
}
