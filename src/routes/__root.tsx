import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  Scripts,
} from "@tanstack/react-router";
import { useEffect, useState, type ReactNode } from "react";

import appCss from "../styles.css?url";
import { reportLovableError } from "../lib/lovable-error-reporting";
import { AuthProvider } from "@/lib/auth";
import { ThemeProvider } from "@/lib/theme";
import { supabase } from "@/integrations/supabase/client";
import { AUTH_CALLBACK_PATH, hasOAuthCallbackParams } from "@/lib/oauth-callback";
import logoAsset from "@/assets/team-mhn-logo.png.asset.json";

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="font-display text-7xl font-bold text-neon-gradient">404</h1>
        <h2 className="mt-4 text-xl font-semibold">Page not found</h2>
        <p className="mt-2 text-sm text-muted-foreground">This page drifted into the void.</p>
        <div className="mt-6">
          <Link to="/" className="inline-flex items-center justify-center rounded-xl bg-neon-gradient px-5 py-2.5 text-sm font-semibold text-primary-foreground">
            Back to MHN GPT
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: import("@tanstack/react-router").ErrorComponentProps) {
  const err = error as Error;
  console.error(error);
  const router = useRouter();
  const [recovering, setRecovering] = useState(true);
  useEffect(() => { reportLovableError(error, { boundary: "tanstack_root_error_component" }); }, [error]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    // Redirect away from reserved paths that have no real route (e.g. /index from PWA shortcuts / OAuth).
    const reserved = new Set(["/index", "/index/", "/home", "/home/"]);
    if (reserved.has(window.location.pathname)) {
      window.location.replace("/");
      return;
    }
    const key = `__mhn_recovered__:${err.name}:${err.message}`;
    if (sessionStorage.getItem(key)) return;
    sessionStorage.setItem(key, "1");

    const t = setTimeout(async () => {
      await router.invalidate().catch(() => undefined);
      reset();
      setRecovering(false);
      if (/chunk|module|import|loading|failed/i.test(`${err.name} ${err.message}`)) {
        window.location.reload();
      }
    }, 350);
    const failSafe = setTimeout(() => setRecovering(false), 1800);
    return () => {
      clearTimeout(t);
      clearTimeout(failSafe);
    };
  }, [error, router, reset]);

  const goHome = () => {
    if (typeof window === "undefined") return;
    window.location.replace("/");
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      {recovering ? (
        <div className="h-9 w-9 animate-spin rounded-full border-2 border-primary/25 border-t-primary" aria-label="Loading" />
      ) : (
        <div className="max-w-sm text-center">
          <h1 className="font-display text-2xl font-bold text-foreground">Login could not finish</h1>
          <p className="mt-2 text-sm text-muted-foreground">Please try signing in again.</p>
          <button onClick={goHome} className="mt-6 inline-flex items-center justify-center rounded-xl bg-neon-gradient px-5 py-2.5 text-sm font-semibold text-primary-foreground">
            Back to chat
          </button>
        </div>
      )}
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { name: "theme-color", content: "#0a0a14" },
      { title: "MHN GPT — Powered by MAHENDRO AI" },
      { name: "description", content: "MHN GPT — Powered by MAHENDRO AI. A premium AI chat experience by Team MHN." },
      { property: "og:title", content: "MHN GPT — Powered by MAHENDRO AI" },
      { name: "twitter:title", content: "MHN GPT — Powered by MAHENDRO AI" },
      { property: "og:description", content: "MHN GPT — Powered by MAHENDRO AI. A premium AI chat experience by Team MHN." },
      { name: "twitter:description", content: "MHN GPT — Powered by MAHENDRO AI. A premium AI chat experience by Team MHN." },
      { property: "og:image", content: "https://storage.googleapis.com/gpt-engineer-file-uploads/iNC4ID6i4vXrGS25rBExISqIffc2/social-images/social-1780451753634-45397.webp" },
      { name: "twitter:image", content: "https://storage.googleapis.com/gpt-engineer-file-uploads/iNC4ID6i4vXrGS25rBExISqIffc2/social-images/social-1780451753634-45397.webp" },
      { name: "twitter:card", content: "summary_large_image" },
      { property: "og:type", content: "website" },
    ],
    links: [
      { rel: "stylesheet", href: appCss },
      { rel: "icon", type: "image/png", href: logoAsset.url },
      { rel: "manifest", href: "/manifest.webmanifest" },
      { rel: "apple-touch-icon", href: logoAsset.url },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Instrument+Serif:ital@0;1&family=JetBrains+Mono:wght@400;500&display=swap",
      },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <head><HeadContent /></head>
      <body>
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var h=window.location.hash||"";var s=window.location.search||"";var p=window.location.pathname||"/";var hasOAuth=/#.*(?:access_token|refresh_token|error|error_description|token_type)=/.test(h)||/[?&](?:code|error)=/.test(s);if(hasOAuth&&p!=="/auth/callback"){window.location.replace("/auth/callback"+s+h);}}catch(e){console.error("[auth] Early OAuth redirect failed",e);}})();`,
          }}
        />
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  const router = useRouter();

  useEffect(() => {
    let active = true;
    let subscription: { unsubscribe: () => void } | undefined;
    if (hasOAuthCallbackParams() && window.location.pathname !== AUTH_CALLBACK_PATH) {
      window.location.replace(`${AUTH_CALLBACK_PATH}${window.location.search}${window.location.hash}`);
      return;
    }
    const subscribe = () => {
      if (!active || subscription) return;
      const { data } = supabase.auth.onAuthStateChange((event) => {
        // Only react to identity transitions — TOKEN_REFRESHED / INITIAL_SESSION
        // fire constantly and would thrash the router right after OAuth callback,
        // which is exactly when users were seeing the error screen.
        if (event !== "SIGNED_IN" && event !== "SIGNED_OUT" && event !== "USER_UPDATED") return;
        router.invalidate().catch(() => undefined);
        if (event !== "SIGNED_OUT") queryClient.invalidateQueries();
      });
      subscription = data.subscription;
    };

    supabase.auth.getSession().catch((e) => console.error("[auth] Root session read failed", e)).finally(subscribe);
    return () => {
      active = false;
      subscription?.unsubscribe();
    };
  }, [router, queryClient]);

  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <AuthProvider>
          <Outlet />
        </AuthProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}
