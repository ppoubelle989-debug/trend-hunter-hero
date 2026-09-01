import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, ArrowLeft, ArrowUpRight, Bell, Hash, Trash2 } from "lucide-react";

import { AlertDetailDialog } from "@/components/alert-detail";
import { AlertEvidenceList } from "@/components/alert-evidence";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { alertKindLabel, clearAlerts, loadAlerts, type Alert } from "@/lib/alerts";

export const Route = createFileRoute("/alertes")({
  head: () => ({
    meta: [
      { title: "Historique des alertes TikTok — pics, chutes et hashtags | ViralScan" },
      {
        name: "description",
        content:
          "Retrouve toutes les alertes de ton compte TikTok : date, type d'événement, score de probabilité et causes probables de chaque variation.",
      },
      { property: "og:title", content: "Historique des alertes de ton compte TikTok" },
      {
        property: "og:description",
        content:
          "Journal complet des pics d'abonnés, chutes d'engagement et hashtags qui décollent, avec les causes probables.",
      },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "https://trend-hunter-hero.lovable.app/alertes" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "canonical", href: "https://trend-hunter-hero.lovable.app/alertes" }],

  }),
  component: AlertsHistory,
});

const levelStyle: Record<Alert["level"], string> = {
  good: "border-success/40 bg-success/5",
  warn: "border-destructive/40 bg-destructive/5",
  info: "border-primary/40 bg-primary/5",
};

const levelIcon = {
  good: ArrowUpRight,
  warn: AlertTriangle,
  info: Hash,
} as const;

function fmtDate(iso: string) {
  return new Date(iso).toLocaleString("fr-FR", {
    timeZone: "Europe/Paris",
    dateStyle: "short",
    timeStyle: "short",
  });
}

function AlertsHistory() {
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [handle, setHandle] = useState<string>("all");
  const [kind, setKind] = useState<string>("all");

  useEffect(() => {
    setAlerts(loadAlerts());
  }, []);

  const handles = useMemo(
    () => Array.from(new Set(alerts.map((a) => a.handle).filter(Boolean))),
    [alerts],
  );
  const kinds = useMemo(() => Array.from(new Set(alerts.map((a) => a.kind))), [alerts]);

  const filtered = useMemo(
    () =>
      alerts
        .filter((a) => (handle === "all" ? true : a.handle === handle))
        .filter((a) => (kind === "all" ? true : a.kind === kind))
        .sort((a, b) => b.at.localeCompare(a.at)),
    [alerts, handle, kind],
  );

  return (
    <main className="mx-auto w-full max-w-4xl px-4 pb-24 pt-12 sm:px-6">
      <Link
        to="/"
        className="inline-flex items-center gap-2 text-sm text-muted-foreground transition hover:text-foreground"
      >
        <ArrowLeft className="size-4" /> Retour à l&apos;analyse
      </Link>

      <header className="mt-6">
        <h1 className="flex items-center gap-2 text-3xl font-bold sm:text-4xl">
          <Bell className="size-7 text-primary" /> Historique des alertes
        </h1>
        <p className="mt-2 text-muted-foreground">
          Chaque événement détecté sur tes comptes analysés : date, type, score de probabilité et
          causes probables.
        </p>
      </header>

      {alerts.length === 0 ? (
        <p className="mt-10 rounded-2xl border border-border/60 bg-secondary/40 p-6 text-sm text-muted-foreground">
          Aucune alerte enregistrée. Analyse un compte depuis la page d&apos;accueil : dès la
          deuxième analyse, les variations détectées apparaissent ici.
        </p>
      ) : (
        <>
          <div className="mt-6 flex flex-wrap items-center gap-2">
            <FilterChip active={handle === "all"} onClick={() => setHandle("all")}>
              Tous les comptes
            </FilterChip>
            {handles.map((h) => (
              <FilterChip key={h} active={handle === h} onClick={() => setHandle(h)}>
                @{h}
              </FilterChip>
            ))}
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <FilterChip active={kind === "all"} onClick={() => setKind("all")}>
              Tous les types
            </FilterChip>
            {kinds.map((k) => (
              <FilterChip key={k} active={kind === k} onClick={() => setKind(k)}>
                {alertKindLabel[k] ?? k}
              </FilterChip>
            ))}
          </div>

          <p className="mt-4 text-xs text-muted-foreground">
            {filtered.length} événement{filtered.length > 1 ? "s" : ""} affiché
            {filtered.length > 1 ? "s" : ""}
          </p>

          <section aria-labelledby="alerts-list-title">
            <h2 id="alerts-list-title" className="mt-6 text-lg font-semibold">
              Liste des alertes détectées
            </h2>
            <ul className="mt-4 space-y-3">
            {filtered.map((a) => {
              const Icon = levelIcon[a.level];
              return (
                <li key={a.id} className={`rounded-2xl border p-5 ${levelStyle[a.level]}`}>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                    <span>{fmtDate(a.at)}</span>
                    {a.handle && <span>· @{a.handle}</span>}
                    <Badge variant="outline" className="border-primary/40 text-primary">
                      {alertKindLabel[a.kind] ?? a.kind}
                    </Badge>
                  </div>

                  <p className="mt-2 flex items-start gap-2 text-sm font-semibold">
                    <Icon className="mt-0.5 size-4 shrink-0" />
                    {a.title}
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">{a.detail}</p>

                  <div className="mt-3 max-w-xs">
                    <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                      <span>Score de probabilité</span>
                      <span className="font-semibold text-foreground">{a.score ?? 50}%</span>
                    </div>
                    <Progress value={a.score ?? 50} className="mt-1 h-1.5" />
                  </div>

                  <p className="mt-3 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                    Causes probables
                  </p>
                  <ul className="mt-1 space-y-1 text-xs text-muted-foreground">
                    {a.causes.map((c, i) => (
                      <li key={i}>• {c}</li>
                    ))}
                  </ul>

                  <AlertEvidenceList evidence={a.evidence} tags={a.triggerTags} />

                  <AlertDetailDialog alert={a} />

                </li>
              );
            })}
            </ul>
          </section>

          <div className="mt-8 flex justify-center">
            <Button
              variant="outline"
              onClick={() => {
                for (const h of handles) clearAlerts(h);
                setAlerts([]);
              }}
            >
              <Trash2 className="size-4" /> Effacer l&apos;historique
            </Button>
          </div>
        </>
      )}
    </main>
  );
}

function FilterChip({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-full border px-3 py-1 text-xs font-medium transition ${
        active
          ? "border-primary bg-primary/10 text-primary"
          : "border-border/60 text-muted-foreground hover:text-foreground"
      }`}
    >
      {children}
    </button>
  );
}
