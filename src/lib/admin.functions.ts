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
      .select("id,title,body,created_at,send_email,email_sent_at,email_sent_count")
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
    sendEmail: z.boolean().optional().default(false),
  }).parse(d))
  .handler(async ({ data, context }) => {
    await ensureAdmin(context.userId, context.claims?.email as string | undefined);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: inserted, error } = await supabaseAdmin
      .from("notifications")
      .insert({
        title: data.title,
        body: data.body,
        created_by: context.userId,
        send_email: data.sendEmail,
      })
      .select("id")
      .single();
    if (error) throw new Error(error.message);

    let emailedCount = 0;
    if (data.sendEmail) {
      const { broadcastNotificationEmail } = await import("./notifications.server");
      emailedCount = await broadcastNotificationEmail({
        notificationId: inserted.id,
        title: data.title,
        body: data.body,
      });
    }
    return { ok: true, emailedCount };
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

// ============ AI Training ============
// Admin chats with AI to teach it. Each turn:
//  - AI responds conversationally (in Bangla) confirming what it learned
//  - AI extracts a structured knowledge entry (title, keywords, content, priority)
//    which is saved into `knowledge` and injected into future user responses.
export const adminTrainAi = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({
    message: z.string().min(1).max(4000),
    history: z.array(z.object({
      role: z.enum(["user", "assistant"]),
      content: z.string().min(1).max(4000),
    })).max(20).optional(),
    save: z.boolean().optional(), // if false → just chat, don't store knowledge
  }).parse(d))
  .handler(async ({ data, context }) => {
    await ensureAdmin(context.userId, context.claims?.email as string | undefined);
    const apiKey = process.env.LOVABLE_API_KEY;
    if (!apiKey) throw new Error("AI key missing");

    const shouldSave = data.save !== false;

    const TRAINER_SYSTEM = `তুমি MHN AI-এর Training Mode-এ আছো। তোমার মালিক MAHENDRO তোমাকে নতুন কিছু শেখাচ্ছেন।

নিয়ম:
1. সবসময় বাংলায় উত্তর দাও, সংক্ষিপ্ত ও বন্ধুসুলভভাবে।
2. মালিক যা বলবে তা মন দিয়ে শোনো এবং কী শিখলে সেটা confirm করো।
3. যদি তথ্যটা পরিষ্কার না হয়, প্রশ্ন করো।
4. প্রতিটা উত্তরের শেষে একটা special JSON block যোগ করবে এই format-এ (markdown code block):
\`\`\`knowledge
{"save": true|false, "title": "...", "keywords": ["...", "..."], "content": "...", "priority": "high|medium|low"}
\`\`\`
- "save": true শুধুমাত্র তখন দিবে যখন মালিক স্পষ্টভাবে কোনো তথ্য/নিয়ম শেখাচ্ছেন (যেমন "মনে রাখো", "যদি কেউ X জিজ্ঞেস করে, Y বলবে", "এটা জানিয়ে রাখি"). শুধু গল্প বা প্রশ্ন হলে save: false দিবে।
- "title": ৬-৮ শব্দে topic
- "keywords": ৩-৭টা trigger word (বাংলা/ইংরেজি, যেগুলো future user question-এ থাকলে এই knowledge inject হবে)
- "content": পরিষ্কার সম্পূর্ণ instruction/তথ্য, future user response-এ কাজে লাগানোর মত (১-৩ বাক্য)
- "priority": গুরুত্ব অনুযায়ী
5. JSON block ছাড়া উত্তর দিও না।`;

    const messages = [
      { role: "system", content: TRAINER_SYSTEM },
      ...(data.history ?? []),
      { role: "user", content: data.message },
    ];

    const res = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({
        model: "google/gemini-3-flash-preview",
        messages,
        temperature: 0.4,
        max_tokens: 1200,
      }),
    });
    if (!res.ok) {
      const t = await res.text();
      throw new Error(`AI failed: ${res.status} ${t.slice(0, 200)}`);
    }
    const j = await res.json();
    const full: string = j?.choices?.[0]?.message?.content ?? "";

    // Extract ```knowledge ...``` block
    const m = full.match(/```knowledge\s*([\s\S]*?)```/i);
    let reply = full.replace(/```knowledge[\s\S]*?```/i, "").trim();
    let saved: null | { id: string; title: string; keywords: string[]; content: string; priority: string } = null;
    let savedNote = "";

    if (m && shouldSave) {
      try {
        const parsed = JSON.parse(m[1].trim());
        if (parsed?.save && typeof parsed.content === "string" && parsed.content.trim().length > 0) {
          const kws: string[] = Array.isArray(parsed.keywords)
            ? parsed.keywords.map((s: unknown) => String(s).trim()).filter(Boolean).slice(0, 15)
            : [];
          const row = {
            title: String(parsed.title ?? "").slice(0, 180) || parsed.content.slice(0, 60),
            keyword: kws[0] ?? "",
            keywords: kws,
            content: String(parsed.content).slice(0, 4000),
            priority: ["high", "medium", "low"].includes(parsed.priority) ? parsed.priority : "medium",
          };
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          const { data: ins, error } = await supabaseAdmin
            .from("knowledge")
            .insert(row)
            .select("id,title,keywords,content,priority")
            .maybeSingle();
          if (!error && ins) {
            saved = ins as unknown as typeof saved;
            savedNote = `\n\n✅ মনে রেখেছি — "${row.title}"`;
          } else if (error) {
            savedNote = `\n\n⚠️ Save failed: ${error.message}`;
          }
        }
      } catch {
        // bad JSON — ignore, just chat reply
      }
    }

    if (!reply) reply = "ঠিক আছে।";
    return { reply: reply + savedNote, saved };
  });

