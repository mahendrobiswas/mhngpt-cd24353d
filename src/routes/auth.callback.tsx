import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";

import { AuroraBackground } from "@/components/aurora-background";
import { MhnLogo } from "@/components/mhn-logo";
import { supabase } from "@/integrations/supabase/client";
import { cleanOAuthUrl, completeOAuthCallback } from "@/lib/oauth-callback";

export const Route = createFileRoute("/auth/callback")({
  ssr: false,
  head: () => ({ meta: [{ title: "Signing in — MHN GPT" }] }),
  component: AuthCallbackPage,
});

function AuthCallbackPage() {
  const navigate = useNavigate();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    let settled = false;

    const timeout = setTimeout(() => {
      if (!active || settled) return;
      const message = "Google sign-in timed out. Please try again.";
      console.error("[auth] OAuth callback timeout");
      setError(message);
    }, 12_000);

    const finishLogin = async () => {
      try {
        const callbackSession = await completeOAuthCallback();
        const { data, error: sessionError } = await supabase.auth.getSession();
        if (sessionError) throw sessionError;

        const session = data.session ?? callbackSession;
        if (!session?.user) throw new Error("No authenticated session found after Google sign-in.");

        console.info("[auth] OAuth callback completed", { userId: session.user.id });
        cleanOAuthUrl();
        settled = true;
        if (active) navigate({ to: "/", replace: true });
      } catch (e) {
        settled = true;
        const message = e instanceof Error ? e.message : "Google sign-in failed.";
        console.error("[auth] OAuth callback failed", e);
        cleanOAuthUrl();
        if (active) setError(message);
      } finally {
        clearTimeout(timeout);
      }
    };

    finishLogin();
    return () => {
      active = false;
      clearTimeout(timeout);
    };
  }, [navigate]);

  return (
    <div className="relative flex min-h-screen items-center justify-center bg-background px-4">
      <AuroraBackground />
      <div className="glass-strong relative z-10 w-full max-w-sm rounded-3xl p-8 text-center">
        <MhnLogo size={64} animated={!error} />
        <h1 className="font-display mt-5 text-2xl font-bold text-foreground">
          {error ? "Login could not finish" : "Signing you in"}
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {error || "Please wait while your Google session is saved."}
        </p>
        {!error ? (
          <div className="mx-auto mt-6 h-9 w-9 animate-spin rounded-full border-2 border-primary/25 border-t-primary" aria-label="Loading" />
        ) : (
          <div className="mt-6 flex flex-col gap-3">
            <Link to="/auth" className="rounded-xl bg-neon-gradient px-5 py-3 text-sm font-semibold text-primary-foreground">
              Try again
            </Link>
            <Link to="/" className="text-sm text-muted-foreground hover:text-foreground">
              Back to chat
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}