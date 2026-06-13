import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/** Check if a username is available (anonymous, used during signup). */
export const checkUsername = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ username: z.string().min(1).max(30) }).parse(d))
  .handler(async ({ data }) => {
    const u = data.username.toLowerCase().trim();
    if (!/^[a-z0-9_]{3,20}$/.test(u)) {
      return { available: false, reason: "format" as const };
    }
    const { createClient } = await import("@supabase/supabase-js");
    const supabase = createClient(
      process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!,
    );
    const { data: rpc } = await supabase.rpc("username_available", { _username: u });
    return { available: !!rpc, reason: rpc ? "ok" : ("taken" as const) };
  });

/** After signup OTP verification, set username on profile and send welcome email. */
export const finalizeSignup = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({
    username: z.string().regex(/^[a-z0-9_]{3,20}$/i),
    name: z.string().min(1).max(80),
  }).parse(d))
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const uname = data.username.toLowerCase();

    // Check availability one more time server-side
    const { data: avail } = await supabaseAdmin.rpc("username_available", { _username: uname });
    if (!avail) {
      // Already-set username on own profile is OK
      const { data: own } = await supabaseAdmin
        .from("profiles").select("username").eq("id", context.userId).maybeSingle();
      if (own?.username !== uname) throw new Error("Username already taken");
    }

    const { error } = await supabaseAdmin
      .from("profiles")
      .update({ username: uname, name: data.name })
      .eq("id", context.userId);
    if (error) throw new Error(error.message);

    // Trigger welcome email
    const email = (context.claims?.email as string | undefined) ?? "";
    if (email) {
      const { sendWelcomeEmail } = await import("./email-trigger.server");
      sendWelcomeEmail({ email, name: data.name, username: uname }).catch((e) =>
        console.warn("welcome email failed", e),
      );
    }
    return { ok: true };
  });
