import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const ADMIN_EMAIL = "mahendrobiswas2009@gmail.com";

// Gate: must be the admin email AND have admin role. No password — Google login is the auth.
async function ensureAdmin(userId: string, email: string | undefined) {
  if (email !== ADMIN_EMAIL) throw new Error("Access denied");
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data } = await supabaseAdmin
    .from("user_roles")
    .select("role")
    .eq("user_id", userId)
    .eq("role", "admin")
    .maybeSingle();
  if (!data) throw new Error("Not an admin");
}

export const verifyAdmin = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await ensureAdmin(context.userId, context.claims?.email as string | undefined);
    return { ok: true };
  });

export const adminGetStats = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await ensureAdmin(context.userId, context.claims?.email as string | undefined);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const dayAgo = new Date(Date.now() - 24 * 3600_000).toISOString();
    const weekAgo = new Date(Date.now() - 7 * 24 * 3600_000).toISOString();

    const [usersCnt, chatsCnt, msgsToday, msgsWeek, msgsAll, activeToday, modeChats, modesList] = await Promise.all([
      supabaseAdmin.from("profiles").select("*", { count: "exact", head: true }),
      supabaseAdmin.from("chats").select("*", { count: "exact", head: true }),
      supabaseAdmin.from("messages").select("*", { count: "exact", head: true }).gte("created_at", dayAgo),
      supabaseAdmin.from("messages").select("*", { count: "exact", head: true }).gte("created_at", weekAgo),
      supabaseAdmin.from("messages").select("*", { count: "exact", head: true }),
      supabaseAdmin.from("chats").select("user_id").gte("updated_at", dayAgo),
      supabaseAdmin.from("chats").select("mode_id").not("mode_id", "is", null).limit(5000),
      supabaseAdmin.from("modes").select("id,name,emoji"),
    ]);

    const uniqueActive = new Set((activeToday.data ?? []).map((r) => r.user_id)).size;
    const modeMeta = new Map((modesList.data ?? []).map((m) => [m.id, m]));
    const counts = new Map<string, number>();
    for (const row of (modeChats.data ?? []) as Array<{ mode_id: string }>) {
      counts.set(row.mode_id, (counts.get(row.mode_id) ?? 0) + 1);
    }
    const topModes = Array.from(counts.entries())
      .map(([id, count]) => {
        const m = modeMeta.get(id);
        return m ? { name: m.name, emoji: m.emoji, count } : null;
      })
      .filter((x): x is { name: string; emoji: string; count: number } => !!x)
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);

    return {
      users: usersCnt.count ?? 0,
      chats: chatsCnt.count ?? 0,
      messagesToday: msgsToday.count ?? 0,
      messagesWeek: msgsWeek.count ?? 0,
      messagesAll: msgsAll.count ?? 0,
      activeToday: uniqueActive,
      topModes,
    };
  });

export const adminGetUsers = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await ensureAdmin(context.userId, context.claims?.email as string | undefined);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: rows } = await supabaseAdmin.from("profiles").select("*").order("created_at", { ascending: false }).limit(500);
    return { users: rows ?? [] };
  });

export const adminUpdateUser = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({
    userId: z.string().uuid(),
    is_pro: z.boolean().optional(),
    is_banned: z.boolean().optional(),
  }).parse(d))
  .handler(async ({ data, context }) => {
    await ensureAdmin(context.userId, context.claims?.email as string | undefined);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const patch: { is_pro?: boolean; is_banned?: boolean } = {};
    if (typeof data.is_pro === "boolean") patch.is_pro = data.is_pro;
    if (typeof data.is_banned === "boolean") patch.is_banned = data.is_banned;
    const { error } = await supabaseAdmin.from("profiles").update(patch).eq("id", data.userId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const adminDeleteUser = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ userId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    await ensureAdmin(context.userId, context.claims?.email as string | undefined);
    if (data.userId === context.userId) throw new Error("Cannot delete yourself");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    // Delete auth user + cascade related rows
    const { error: authErr } = await supabaseAdmin.auth.admin.deleteUser(data.userId);
    if (authErr && !/not.?found/i.test(authErr.message)) throw new Error(authErr.message);
    await supabaseAdmin.from("user_roles").delete().eq("user_id", data.userId);
    await supabaseAdmin.from("profiles").delete().eq("id", data.userId);
    return { ok: true };
  });

export const adminListModes = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await ensureAdmin(context.userId, context.claims?.email as string | undefined);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data, error } = await supabaseAdmin
      .from("modes")
      .select("*")
      .order("order", { ascending: true });
    if (error) throw new Error(error.message);
    return { modes: data ?? [] };
  });

export const adminUpsertMode = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({
    id: z.string().uuid().optional(),
    name: z.string().min(1).max(80),
    emoji: z.string().min(1).max(8),
    system_prompt: z.string().min(1).max(4000),
    description: z.string().max(300).optional(),
    placeholder: z.string().max(200).optional(),
    is_pro: z.boolean(),
    order: z.number().int().min(0).max(999),
    active: z.boolean(),
  }).parse(d))
  .handler(async ({ data, context }) => {
    await ensureAdmin(context.userId, context.claims?.email as string | undefined);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const row = {
      name: data.name,
      emoji: data.emoji,
      system_prompt: data.system_prompt,
      description: data.description ?? null,
      placeholder: data.placeholder ?? null,
      is_pro: data.is_pro,
      order: data.order,
      active: data.active,
    };
    if (data.id) {
      const { error } = await supabaseAdmin.from("modes").update(row).eq("id", data.id);
      if (error) throw new Error(error.message);
    } else {
      const { error } = await supabaseAdmin.from("modes").insert(row);
      if (error) throw new Error(error.message);
    }
    return { ok: true };
  });

export const adminDeleteMode = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    await ensureAdmin(context.userId, context.claims?.email as string | undefined);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("modes").delete().eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const adminUpsertKnowledge = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({
    id: z.string().uuid().optional(),
    title: z.string().max(200).optional().nullable(),
    keywords: z.array(z.string().min(1).max(120)).max(30).optional(),
    content: z.string().min(1).max(4000),
    priority: z.enum(["high", "medium", "low"]).optional(),
  }).parse(d))
  .handler(async ({ data, context }) => {
    await ensureAdmin(context.userId, context.claims?.email as string | undefined);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const autoTitle = (data.title && data.title.trim()) || data.content.trim().split(/\n|\.|।/)[0].slice(0, 80) || "Untitled";
    const kws = data.keywords ?? [];
    const row = {
      title: autoTitle,
      keyword: kws[0] ?? "",
      keywords: kws,
      content: data.content,
      priority: data.priority ?? "medium",
    };
    if (data.id) {
      const { error } = await supabaseAdmin.from("knowledge").update(row).eq("id", data.id);
      if (error) throw new Error(error.message);
    } else {
      const { error } = await supabaseAdmin.from("knowledge").insert(row);
      if (error) throw new Error(error.message);
    }
    return { ok: true };
  });

export const adminDeleteKnowledge = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    await ensureAdmin(context.userId, context.claims?.email as string | undefined);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("knowledge").delete().eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

// Generic settings upsert — used for announcement, color, maintenance, etc.
export const adminSetSetting = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({
    key: z.string().min(1).max(80).regex(/^[a-z0-9_]+$/),
    value: z.string().max(2000),
  }).parse(d))
  .handler(async ({ data, context }) => {
    await ensureAdmin(context.userId, context.claims?.email as string | undefined);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("settings").upsert({
      key: data.key,
      value: data.value,
      updated_at: new Date().toISOString(),
    });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

// ============ Notifications ============
export const adminListNotifications = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await ensureAdmin(context.userId, context.claims?.email as string | undefined);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data, error } = await supabaseAdmin
      .from("notifications")
      .select("id,title,body,created_at")
      .order("created_at", { ascending: false })
      .limit(100);
    if (error) throw new Error(error.message);
    return { notifications: data ?? [] };
  });

export const adminCreateNotification = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({
    title: z.string().min(1).max(120),
    body: z.string().min(1).max(1000),
  }).parse(d))
  .handler(async ({ data, context }) => {
    await ensureAdmin(context.userId, context.claims?.email as string | undefined);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("notifications").insert({
      title: data.title,
      body: data.body,
      created_by: context.userId,
    });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const adminDeleteNotification = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    await ensureAdmin(context.userId, context.claims?.email as string | undefined);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("notifications").delete().eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });
