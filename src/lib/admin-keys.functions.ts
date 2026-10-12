import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

async function checkPassword(pw: string) {
  const expected = process.env.ADMIN_PANEL_PASSWORD ?? "";
  const enc = new TextEncoder();
  const [a, b] = await Promise.all([
    crypto.subtle.digest("SHA-256", enc.encode(pw)),
    crypto.subtle.digest("SHA-256", enc.encode(expected)),
  ]);
  const x = new Uint8Array(a), y = new Uint8Array(b);
  let diff = expected ? 0 : 1;
  for (let i = 0; i < x.length; i++) diff |= x[i] ^ y[i];
  if (diff !== 0) throw new Error("Wrong password");
}

async function admin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

const Pw = z.object({ password: z.string().min(1).max(200) });

export const adminLogin = createServerFn({ method: "POST" })
  .inputValidator((d) => Pw.parse(d))
  .handler(async ({ data }) => {
    await checkPassword(data.password);
    return { ok: true };
  });

export const listKeys = createServerFn({ method: "POST" })
  .inputValidator((d) => Pw.parse(d))
  .handler(async ({ data }) => {
    await checkPassword(data.password);
    const db = await admin();
    const { data: rows, error } = await db.from("api_keys").select("*").order("created_at", { ascending: false });
    if (error) throw new Error(error.message);
    return rows ?? [];
  });

export const createKey = createServerFn({ method: "POST" })
  .inputValidator((d) =>
    Pw.extend({
      label: z.string().max(100),
      days: z.number().int().min(1).max(36500).nullable(), // null = never expires
      requestLimit: z.number().int().min(1).nullable(), // null = unlimited
    }).parse(d),
  )
  .handler(async ({ data }) => {
    await checkPassword(data.password);
    const bytes = crypto.getRandomValues(new Uint8Array(20));
    const key = "mhn_" + Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
    const expires_at = data.days ? new Date(Date.now() + data.days * 86400_000).toISOString() : null;
    const db = await admin();
    const { error } = await db.from("api_keys").insert({
      key, label: data.label, expires_at, request_limit: data.requestLimit,
    });
    if (error) throw new Error(error.message);
    return { key };
  });

export const updateKey = createServerFn({ method: "POST" })
  .inputValidator((d) =>
    Pw.extend({ id: z.string().uuid(), action: z.enum(["toggle", "delete", "reset"]) }).parse(d),
  )
  .handler(async ({ data }) => {
    await checkPassword(data.password);
    const db = await admin();
    if (data.action === "delete") {
      await db.from("api_keys").delete().eq("id", data.id);
    } else if (data.action === "reset") {
      await db.from("api_keys").update({ used_count: 0 }).eq("id", data.id);
    } else {
      const { data: row } = await db.from("api_keys").select("active").eq("id", data.id).single();
      await db.from("api_keys").update({ active: !row?.active }).eq("id", data.id);
    }
    return { ok: true };
  });
