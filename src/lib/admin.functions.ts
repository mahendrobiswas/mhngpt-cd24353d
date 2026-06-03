import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const ADMIN_EMAIL = "mahendrobiswas2009@gmail.com";

async function ensureAdmin(userId: string, email: string | undefined, password: string) {
  if (email !== ADMIN_EMAIL) throw new Error("Access denied");
  const expected = process.env.ADMIN_PASSWORD;
  if (!expected) throw new Error("Admin password not configured");
  if (password !== expected) throw new Error("Wrong password");
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data } = await supabaseAdmin.from("user_roles").select("role").eq("user_id", userId).eq("role", "admin").maybeSingle();
  if (!data) throw new Error("Not an admin role");
}

export const verifyAdmin = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ password: z.string().min(1).max(200) }).parse(d))
  .handler(async ({ data, context }) => {
    await ensureAdmin(context.userId, context.claims?.email as string | undefined, data.password);
    return { ok: true };
  });

export const adminGetStats = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ password: z.string() }).parse(d))
  .handler(async ({ data, context }) => {
    await ensureAdmin(context.userId, context.claims?.email as string | undefined, data.password);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const since = new Date(Date.now() - 24 * 3600_000).toISOString();
    const [u, c, m] = await Promise.all([
      supabaseAdmin.from("profiles").select("*", { count: "exact", head: true }),
      supabaseAdmin.from("chats").select("*", { count: "exact", head: true }),
      supabaseAdmin.from("messages").select("*", { count: "exact", head: true }).gte("created_at", since),
    ]);
    return { users: u.count ?? 0, chats: c.count ?? 0, messagesToday: m.count ?? 0 };
  });

export const adminGetUsers = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ password: z.string() }).parse(d))
  .handler(async ({ data, context }) => {
    await ensureAdmin(context.userId, context.claims?.email as string | undefined, data.password);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: rows } = await supabaseAdmin.from("profiles").select("*").order("created_at", { ascending: false }).limit(500);
    return { users: rows ?? [] };
  });

export const adminUpdateUser = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({
    password: z.string(),
    userId: z.string().uuid(),
    is_pro: z.boolean().optional(),
    is_banned: z.boolean().optional(),
  }).parse(d))
  .handler(async ({ data, context }) => {
    await ensureAdmin(context.userId, context.claims?.email as string | undefined, data.password);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const patch: { is_pro?: boolean; is_banned?: boolean } = {};
    if (typeof data.is_pro === "boolean") patch.is_pro = data.is_pro;
    if (typeof data.is_banned === "boolean") patch.is_banned = data.is_banned;
    const { error } = await supabaseAdmin.from("profiles").update(patch).eq("id", data.userId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const adminUpsertMode = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({
    password: z.string(),
    id: z.string().uuid().optional(),
    name: z.string().min(1).max(80),
    emoji: z.string().min(1).max(8),
    system_prompt: z.string().min(1).max(4000),
    is_pro: z.boolean(),
    order: z.number().int().min(0).max(999),
    active: z.boolean(),
  }).parse(d))
  .handler(async ({ data, context }) => {
    await ensureAdmin(context.userId, context.claims?.email as string | undefined, data.password);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const row = { name: data.name, emoji: data.emoji, system_prompt: data.system_prompt, is_pro: data.is_pro, order: data.order, active: data.active };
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
  .inputValidator((d: unknown) => z.object({ password: z.string(), id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    await ensureAdmin(context.userId, context.claims?.email as string | undefined, data.password);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("modes").delete().eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const adminUpsertKnowledge = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({
    password: z.string(),
    id: z.string().uuid().optional(),
    keyword: z.string().min(1).max(120),
    content: z.string().min(1).max(2000),
  }).parse(d))
  .handler(async ({ data, context }) => {
    await ensureAdmin(context.userId, context.claims?.email as string | undefined, data.password);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    if (data.id) {
      const { error } = await supabaseAdmin.from("knowledge").update({ keyword: data.keyword, content: data.content }).eq("id", data.id);
      if (error) throw new Error(error.message);
    } else {
      const { error } = await supabaseAdmin.from("knowledge").insert({ keyword: data.keyword, content: data.content });
      if (error) throw new Error(error.message);
    }
    return { ok: true };
  });

export const adminDeleteKnowledge = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ password: z.string(), id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    await ensureAdmin(context.userId, context.claims?.email as string | undefined, data.password);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("knowledge").delete().eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const adminSetAnnouncement = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ password: z.string(), value: z.string().max(500) }).parse(d))
  .handler(async ({ data, context }) => {
    await ensureAdmin(context.userId, context.claims?.email as string | undefined, data.password);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("settings").upsert({ key: "announcement", value: data.value, updated_at: new Date().toISOString() });
    if (error) throw new Error(error.message);
    return { ok: true };
  });
