import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  Scripts,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";

import appCss from "../styles.css?url";
import { reportLovableError } from "../lib/lovable-error-reporting";
import { CloudSync } from "@/components/cloud-sync";
import { supabase } from "@/integrations/supabase/client";
import { loadSettings } from "@/lib/app-settings";
import { LOCAL_CHANGE_EVENT } from "@/lib/cloud-sync";
import { applyPerfMode, loadPerfMode } from "@/lib/perf-mode";

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">Page not found</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          The page you're looking for doesn't exist or has been moved.
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Go home
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: ErrorComponentProps) {
  console.error(error);
  const router = useRouter();
  useEffect(() => {
    reportLovableError(error instanceof Error ? error : new Error(String(error)), { boundary: "tanstack_root_error_component" });
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          This page didn't load
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Something went wrong on our end. You can try refreshing or head back home.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Try again
          </button>
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
          >
            Go home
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
      {
        name: "google-site-verification",
        content: "ZFWM3POOREfXN6bzsI2MQuen9Nra4SCTOVVNJQQeorY",
      },

      { title: "ViralScan — Analyse de comptes et vidéos TikTok" },
      {
        name: "description",
        content:
          "ViralScan analyse un compte ou une vidéo TikTok à partir d'un simple lien : score de viralité, niche, hashtags et conseils de croissance.",
      },
      { name: "author", content: "ViralScan" },
      { property: "og:site_name", content: "ViralScan" },
      { property: "og:title", content: "ViralScan — Analyse de comptes et vidéos TikTok" },
      {
        property: "og:description",
        content:
          "Colle un lien TikTok et obtiens le score de percée, la niche détectée, les hashtags gagnants et des conseils concrets.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [
      {
        rel: "stylesheet",
        href: appCss,
      },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@500;700&family=DM+Sans:wght@400;500;700&display=swap",
      },
      { rel: "icon", href: "/favicon.ico", type: "image/x-icon" },
    ],
    scripts: [
      {
        type: "application/ld+json",
        children: JSON.stringify({
          "@context": "https://schema.org",
          "@graph": [
            {
              "@type": "Organization",
              name: "ViralScan",
              url: "https://trend-hunter-hero.lovable.app",
              description: "Analyseur de comptes et de vidéos TikTok.",
            },
            {
              "@type": "WebSite",
              name: "ViralScan",
              url: "https://trend-hunter-hero.lovable.app",
              description:
                "Analyse de comptes et de vidéos TikTok : score de viralité, niche, hashtags et conseils de croissance.",
            },
          ],
        }),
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
      <head>
        <HeadContent />
      </head>
      <body>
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
    const { data } = supabase.auth.onAuthStateChange((event) => {
      if (event !== "SIGNED_IN" && event !== "SIGNED_OUT" && event !== "USER_UPDATED") return;
      void router.invalidate();
      if (event !== "SIGNED_OUT") void queryClient.invalidateQueries();
    });
    return () => data.subscription.unsubscribe();
  }, [router, queryClient]);

  useEffect(() => {
    const apply = () => {
      const s = loadSettings();
      document.documentElement.classList.toggle("no-motion", !s.animations);
      document.documentElement.classList.toggle("theme-light", s.theme === "clair");
    };
    apply();
    applyPerfMode(loadPerfMode());
    window.addEventListener(LOCAL_CHANGE_EVENT, apply);
    // TikTok image links expire after a few days: swap broken ones for a neutral placeholder.
    const FALLBACK =
      "data:image/svg+xml;utf8," +
      encodeURIComponent(
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><rect width="48" height="48" fill="#1f2937"/><circle cx="24" cy="19" r="8" fill="#4b5563"/><path d="M8 44c2-9 9-13 16-13s14 4 16 13z" fill="#4b5563"/></svg>',
      );
    const onImgError = (e: Event) => {
      const img = e.target;
      if (img instanceof HTMLImageElement && img.src !== FALLBACK) img.src = FALLBACK;
    };
    document.addEventListener("error", onImgError, true);
    document.querySelectorAll("img").forEach((img) => {
      if (img.complete && img.naturalWidth === 0 && img.src) img.src = FALLBACK;
    });
    return () => {
      window.removeEventListener(LOCAL_CHANGE_EVENT, apply);
      document.removeEventListener("error", onImgError, true);
    };
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      <CloudSync />
      {/* Required: nested routes render here. Removing <Outlet /> breaks all child routes. */}
      <Outlet />
    </QueryClientProvider>
  );
}
