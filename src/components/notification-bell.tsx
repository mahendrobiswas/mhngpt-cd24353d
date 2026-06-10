import { useEffect, useRef, useState } from "react";
import { Bell } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";

type Notification = { id: string; title: string; body: string; created_at: string };

export function NotificationBell() {
  const { user } = useAuth();
  const [items, setItems] = useState<Notification[]>([]);
  const [readIds, setReadIds] = useState<Set<string>>(new Set());
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  // Load notifications + read state
  useEffect(() => {
    if (!user) { setItems([]); setReadIds(new Set()); return; }
    let cancelled = false;
    (async () => {
      const [{ data: nots }, { data: reads }] = await Promise.all([
        supabase.from("notifications").select("id,title,body,created_at").order("created_at", { ascending: false }).limit(50),
        supabase.from("notification_reads").select("notification_id").eq("user_id", user.id),
      ]);
      if (cancelled) return;
      setItems((nots ?? []) as Notification[]);
      setReadIds(new Set((reads ?? []).map((r) => r.notification_id as string)));
    })();
    return () => { cancelled = true; };
  }, [user?.id]);

  // Realtime subscription
  useEffect(() => {
    if (!user) return;
    const channel = supabase
      .channel("notifications-feed")
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "notifications" }, (payload) => {
        setItems((prev) => [payload.new as Notification, ...prev].slice(0, 50));
      })
      .on("postgres_changes", { event: "DELETE", schema: "public", table: "notifications" }, (payload) => {
        setItems((prev) => prev.filter((n) => n.id !== (payload.old as { id: string }).id));
      })
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [user?.id]);

  // Close on outside click
  useEffect(() => {
    if (!open) return;
    const onClick = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, [open]);

  if (!user) return null;

  const unread = items.filter((n) => !readIds.has(n.id));

  const markAllRead = async () => {
    if (!unread.length) return;
    const rows = unread.map((n) => ({ user_id: user.id, notification_id: n.id }));
    setReadIds((prev) => { const next = new Set(prev); rows.forEach((r) => next.add(r.notification_id)); return next; });
    await supabase.from("notification_reads").upsert(rows, { onConflict: "user_id,notification_id" });
  };

  return (
    <div ref={rootRef} className="relative">
      <button
        onClick={() => { setOpen((o) => !o); if (!open) setTimeout(markAllRead, 600); }}
        className="relative rounded-lg p-2 text-muted-foreground hover:bg-white/5"
        aria-label="Notifications"
      >
        <Bell className="h-4 w-4" />
        {unread.length > 0 && (
          <span className="absolute -top-0.5 -right-0.5 inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white">
            {unread.length > 9 ? "9+" : unread.length}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 top-full mt-2 w-80 max-w-[calc(100vw-2rem)] glass-strong rounded-2xl border border-border/40 shadow-2xl z-50 overflow-hidden">
          <div className="px-4 py-3 border-b border-border/40 flex items-center justify-between">
            <h3 className="font-display font-bold text-sm text-neon-gradient">Notifications</h3>
            {unread.length > 0 && (
              <button onClick={markAllRead} className="text-[10px] text-muted-foreground hover:text-foreground">
                Mark all read
              </button>
            )}
          </div>
          <div className="max-h-96 overflow-y-auto">
            {!items.length && (
              <p className="p-6 text-center text-xs text-muted-foreground">No notifications yet.</p>
            )}
            {items.map((n) => {
              const isUnread = !readIds.has(n.id);
              return (
                <div key={n.id} className={`px-4 py-3 border-b border-border/20 last:border-0 ${isUnread ? "bg-amber-500/5" : ""}`}>
                  <div className="flex items-start gap-2">
                    {isUnread && <span className="mt-1.5 h-2 w-2 rounded-full bg-amber-400 shrink-0" />}
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold">{n.title}</p>
                      <p className="text-xs text-muted-foreground mt-0.5 whitespace-pre-wrap">{n.body}</p>
                      <p className="text-[10px] text-muted-foreground/70 mt-1">
                        {new Date(n.created_at).toLocaleString()}
                      </p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
