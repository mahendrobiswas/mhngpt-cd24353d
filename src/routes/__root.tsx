import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  Scripts,
} from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";

import appCss from "../styles.css?url";
import { reportLovableError } from "../lib/lovable-error-reporting";
import { AuthProvider } from "@/lib/auth";
import { ThemeProvider } from "@/lib/theme";
import { supabase } from "@/integrations/supabase/client";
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

function ErrorComponent({ error, reset }: { error: Error; reset: () => void }) {
  console.error(error);
  const router = useRouter();
  useEffect(() => { reportLovableError(error, { boundary: "tanstack_root_error_component" }); }, [error]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    // Redirect away from reserved paths that have no real route (e.g. /index from PWA shortcuts / OAuth).
    const reserved = new Set(["/index", "/index/", "/home", "/home/"]);
    if (reserved.has(window.location.pathname)) {
      window.location.replace("/");
      return;
    }
    const key = `__mhn_recovered__:${error.name}:${error.message}`;
    if (sessionStorage.getItem(key)) return;
    sessionStorage.setItem(key, "1");

    const t = setTimeout(async () => {
      await router.invalidate().catch(() => undefined);
      reset();
      if (/chunk|module|import|loading|failed/i.test(`${error.name} ${error.message}`)) {
        window.location.reload();
      }
    }, 350);
    return () => clearTimeout(t);
  }, [error, router, reset]);

  const retry = async () => {
    if (typeof window !== "undefined") {
      Object.keys(sessionStorage)
        .filter((key) => key.startsWith("__mhn_recovered__:"))
        .forEach((key) => sessionStorage.removeItem(key));
    }
    await router.invalidate().catch(() => undefined);
    reset();
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight">একটু সমস্যা হয়েছে</h1>
        <p className="mt-2 text-sm text-muted-foreground">অ্যাপটি নিজে থেকেই আবার চেষ্টা করছে। না হলে আবার চেষ্টা করুন।</p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button onClick={retry}
            className="inline-flex items-center justify-center rounded-xl bg-neon-gradient px-5 py-2.5 text-sm font-semibold text-primary-foreground">
            আবার চেষ্টা করুন
          </button>
          <a href="/" className="inline-flex items-center justify-center rounded-xl border border-border bg-background px-5 py-2.5 text-sm font-medium text-foreground hover:bg-accent/20">
            হোমে যান
          </a>
        </div>
      </div>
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
      <body>{children}<Scripts /></body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  const router = useRouter();

  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange(() => {
      router.invalidate();
      queryClient.invalidateQueries();
    });
    return () => subscription.unsubscribe();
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
