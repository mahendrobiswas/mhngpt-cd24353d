import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const ADMIN_EMAIL = "mahendrobiswas2009@gmail.com";

async function ensureAdmin(userId: string, email: string | undefined) {
  if (email !== ADMIN_EMAIL) throw new Error("Access denied");
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data } = await supabaseAdmin
    .from("user_roles").select("role").eq("user_id", userId).eq("role", "admin").maybeSingle();
  if (!data) throw new Error("Not an admin");
}

// ---------- USER ----------

export const submitProRequest = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({
    name: z.string().trim().min(1).max(120),
    phone: z.string().trim().min(5).max(30),
    email: z.string().trim().email().max(255),
    message: z.string().trim().max(1000).optional(),
  }).parse(d))
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    // Prevent spam: don't allow more than 1 pending request per user
    const { data: existing } = await supabaseAdmin
      .from("pro_requests").select("id").eq("user_id", context.userId).eq("status", "pending").maybeSingle();
    if (existing) throw new Error("You already have a pending request");
    const { error } = await supabaseAdmin.from("pro_requests").insert({
      user_id: context.userId,
      name: data.name, phone: data.phone, email: data.email,
      message: data.message ?? null, status: "pending",
    });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

// ---------- ADMIN ----------

export const adminListProRequests = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await ensureAdmin(context.userId, context.claims?.email as string | undefined);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data } = await supabaseAdmin.from("pro_requests").select("*").order("created_at", { ascending: false }).limit(500);
    const pending = (data ?? []).filter((r) => r.status === "pending").length;
    return { requests: data ?? [], pending };
  });

export const adminPendingProCount = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await ensureAdmin(context.userId, context.claims?.email as string | undefined);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { count } = await supabaseAdmin
      .from("pro_requests").select("*", { count: "exact", head: true }).eq("status", "pending");
    return { count: count ?? 0 };
  });

const DURATIONS = ["7d", "1m", "3m", "6m", "1y", "lifetime", "custom"] as const;

function computeExpiry(duration: string, customDate?: string): string | null {
  if (duration === "lifetime") return null;
  if (duration === "custom") {
    if (!customDate) throw new Error("Custom date required");
    const d = new Date(customDate);
    if (Number.isNaN(d.getTime())) throw new Error("Invalid date");
    return d.toISOString();
  }
  const now = new Date();
  const map: Record<string, number> = { "7d": 7, "1m": 30, "3m": 90, "6m": 180, "1y": 365 };
  const days = map[duration];
  if (!days) throw new Error("Invalid duration");
  now.setUTCDate(now.getUTCDate() + days);
  return now.toISOString();
}

export const adminGrantPro = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({
    userId: z.string().uuid(),
    duration: z.enum(DURATIONS),
    customDate: z.string().optional(),
  }).parse(d))
  .handler(async ({ data, context }) => {
    await ensureAdmin(context.userId, context.claims?.email as string | undefined);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const expires = computeExpiry(data.duration, data.customDate);
    const { error } = await supabaseAdmin.from("profiles")
      .update({ is_pro: true, pro_expires_at: expires } as never)
      .eq("id", data.userId);
    if (error) throw new Error(error.message);
    return { ok: true, expires };
  });

export const adminRevokePro = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ userId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    await ensureAdmin(context.userId, context.claims?.email as string | undefined);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("profiles")
      .update({ is_pro: false, pro_expires_at: null } as never)
      .eq("id", data.userId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const adminApproveProRequest = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({
    requestId: z.string().uuid(),
    duration: z.enum(DURATIONS),
    customDate: z.string().optional(),
  }).parse(d))
  .handler(async ({ data, context }) => {
    await ensureAdmin(context.userId, context.claims?.email as string | undefined);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: req, error: reqErr } = await supabaseAdmin
      .from("pro_requests").select("*").eq("id", data.requestId).maybeSingle();
    if (reqErr || !req) throw new Error("Request not found");
    const expires = computeExpiry(data.duration, data.customDate);
    const { error: pErr } = await supabaseAdmin.from("profiles")
      .update({ is_pro: true, pro_expires_at: expires } as never)
      .eq("id", req.user_id);
    if (pErr) throw new Error(pErr.message);
    await supabaseAdmin.from("pro_requests").update({
      status: "approved", updated_at: new Date().toISOString(),
    }).eq("id", data.requestId);
    return { ok: true };
  });

export const adminRejectProRequest = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({
    requestId: z.string().uuid(),
    reason: z.string().max(500).optional(),
  }).parse(d))
  .handler(async ({ data, context }) => {
    await ensureAdmin(context.userId, context.claims?.email as string | undefined);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("pro_requests").update({
      status: "rejected", admin_note: data.reason ?? null, updated_at: new Date().toISOString(),
    }).eq("id", data.requestId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const adminDeleteProRequest = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ requestId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    await ensureAdmin(context.userId, context.claims?.email as string | undefined);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("pro_requests").delete().eq("id", data.requestId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });
