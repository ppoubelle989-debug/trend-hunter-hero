import { useState } from "react";
import { Download, Info, Loader2, RefreshCw } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { Fact, Provenance } from "@/lib/data-quality";
import { fetchedAtLabel, freshness } from "@/lib/data-quality";
import type { Report } from "@/lib/report";

const PROVENANCE_LABEL: Record<Provenance, string> = {
  REAL: "Donnée réelle (source)",
  CALCULATED: "Calculée par Trend Spotter",
  AI: "Interprétation IA",
  UNAVAILABLE: "Non disponible",
};

const PROVENANCE_CLASS: Record<Provenance, string> = {
  REAL: "border-success/40 bg-success/10 text-success",
  CALCULATED: "border-primary/40 bg-primary/10 text-primary",
  AI: "border-warning/40 bg-warning/10 text-warning",
  UNAVAILABLE: "border-border bg-secondary/60 text-muted-foreground",
};

const DOT: Record<string, string> = { ok: "🟢", partial: "🟡", down: "🔴" };
const LEVEL_DOT = { complete: "🟢", partial: "🟡", insufficient: "🔴" } as const;

function exportReport(report: Report) {
  const q = report.quality;
  const payload = {
    genere_le: new Date().toISOString(),
    source: { url: report.url, etat: q.source.label, endpoint: q.source.endpoint },
    date_de_recuperation: report.fetchedAt,
    qualite: q.completeness,
    donnees: q.facts.map((f) => ({
      libelle: f.label,
      valeur: f.display,
      statut: f.provenance,
      source: f.source,
      recupere_le: f.fetchedAt,
      donnee_originale: f.raw,
      methode_de_calcul: f.method ?? null,
    })),
    donnees_reelles: {
      compte: report.author,
      video: report.video ?? null,
      videos_recuperees: report.recent ?? [],
    },
    donnees_calculees: {
      agregats: q.aggregates ?? null,
      comparaison: q.comparison ?? null,
      niche: report.niche,
      score_compte: report.account,
    },
    limites: [
      "Analyse basée uniquement sur les données publiques accessibles au moment de la récupération.",
      ...(q.completeness.missing.length
        ? [`Données non disponibles : ${q.completeness.missing.join(", ")}.`]
        : []),
      "Aucune donnée fictive n'est incluse dans ce rapport.",
    ],
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `trend-spotter-${report.author.uniqueId || "rapport"}-${report.fetchedAt.slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(a.href);
}

export function DataQualityPanel({
  report,
  refreshing,
  refreshError,
  fromCache,
  onRefresh,
}: {
  report: Report;
  refreshing: boolean;
  refreshError: string | null;
  fromCache: boolean;
  onRefresh: () => void;
}) {
  const [openFact, setOpenFact] = useState<Fact | null>(null);
  const q = report.quality;
  const agg = q.aggregates;

  return (
    <section className="surface-card p-5 sm:p-6">
      <div className="flex flex-wrap items-center gap-3">
        <span className="inline-flex items-center gap-2 rounded-full border border-border/70 bg-secondary/50 px-3 py-1 text-xs font-medium">
          {DOT[q.source.state]} {q.source.label}
        </span>
        <span className="inline-flex items-center gap-2 rounded-full border border-border/70 bg-secondary/50 px-3 py-1 text-xs font-medium">
          {LEVEL_DOT[q.completeness.level]} {q.completeness.label}
        </span>
        <div className="ml-auto flex items-center gap-2">
          <Button type="button" size="sm" variant="secondary" onClick={() => exportReport(report)}>
            <Download className="mr-1.5 size-3.5" /> Exporter le rapport
          </Button>
          <Button type="button" size="sm" disabled={refreshing} onClick={onRefresh}>
            {refreshing ? (
              <Loader2 className="mr-1.5 size-3.5 animate-spin" />
            ) : (
              <RefreshCw className="mr-1.5 size-3.5" />
            )}
            Actualiser les données
          </Button>
        </div>
      </div>

      <p className="mt-3 text-sm text-muted-foreground">
        {freshness(report.fetchedAt)} · {fetchedAtLabel(report.fetchedAt)}
      </p>
      {fromCache && (
        <p className="mt-1 text-sm text-warning">
          Données sauvegardées — {freshness(report.fetchedAt).toLowerCase().replace("mis à jour ", "récupérées ")}.
        </p>
      )}
      {refreshError && <p className="mt-1 text-sm text-destructive">{refreshError}</p>}
      {q.completeness.missing.length > 0 && (
        <p className="mt-1 text-sm text-muted-foreground">
          Certaines données ne sont pas disponibles : {q.completeness.missing.join(", ")}.
        </p>
      )}

      <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {q.facts.map((f) => (
          <button
            key={f.key}
            type="button"
            onClick={() => setOpenFact(f)}
            className="flex items-center justify-between gap-2 rounded-xl border border-border/60 bg-secondary/40 px-3 py-2 text-left transition hover:border-primary/40"
          >
            <span className="min-w-0">
              <span className="block truncate text-[11px] uppercase tracking-wide text-muted-foreground">
                {f.label}
              </span>
              <span
                className={`block truncate text-sm font-semibold ${f.provenance === "UNAVAILABLE" ? "text-muted-foreground" : "text-foreground"}`}
              >
                {f.display}
              </span>
            </span>
            <span
              className={`shrink-0 rounded-md border px-1.5 py-0.5 text-[10px] font-semibold ${PROVENANCE_CLASS[f.provenance]}`}
            >
              {f.provenance}
            </span>
          </button>
        ))}
      </div>
      <p className="mt-2 flex items-center gap-1.5 text-xs text-muted-foreground">
        <Info className="size-3.5" /> Clique sur une statistique pour voir sa source, sa date de
        récupération et sa méthode de calcul.
      </p>

      {agg && (
        <div className="mt-5 rounded-xl border border-border/60 p-4">
          <p className="text-sm font-semibold">Statistiques du compte</p>
          <p className="text-xs text-muted-foreground">
            Moyenne calculée sur {agg.sample} vidéo{agg.sample > 1 ? "s" : ""} réellement
            récupérée{agg.sample > 1 ? "s" : ""}.
          </p>
          <div className="mt-3 grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-4">
            {[
              ["Moyenne des vues", agg.views.avg],
              ["Médiane des vues", agg.views.median],
              ["Meilleure vidéo", agg.views.best],
              ["Moins bonne performance", agg.views.worst],
              ["Moyenne des J'aime", agg.likes],
              ["Moyenne des commentaires", agg.comments],
              ["Moyenne des partages", agg.shares],
            ].map(([label, value]) => (
              <div key={label as string} className="rounded-lg bg-secondary/40 px-3 py-2">
                <p className="text-[11px] uppercase tracking-wide text-muted-foreground">{label}</p>
                <p className="font-semibold">{(value as number).toLocaleString("fr-FR")}</p>
              </div>
            ))}
            <div className="rounded-lg bg-secondary/40 px-3 py-2">
              <p className="text-[11px] uppercase tracking-wide text-muted-foreground">
                Engagement moyen
              </p>
              <p className="font-semibold">{agg.engagement} %</p>
            </div>
          </div>
        </div>
      )}

      {q.comparison && (
        <div className="mt-4 rounded-xl border border-primary/30 bg-primary/5 p-4 text-sm">
          <p className="font-semibold">{q.comparison.label}</p>
          <p className="mt-1 text-muted-foreground">
            Vidéo actuelle : {q.comparison.videoViews.toLocaleString("fr-FR")} vues · Moyenne des
            vidéos récupérées : {q.comparison.avgViews.toLocaleString("fr-FR")} vues (
            {q.comparison.sample} vidéos).
          </p>
        </div>
      )}

      <Dialog open={!!openFact} onOpenChange={(o) => !o && setOpenFact(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{openFact?.label}</DialogTitle>
            <DialogDescription>
              {openFact ? PROVENANCE_LABEL[openFact.provenance] : ""}
            </DialogDescription>
          </DialogHeader>
          {openFact && (
            <dl className="space-y-2 text-sm">
              <div>
                <dt className="text-xs uppercase text-muted-foreground">Valeur affichée</dt>
                <dd className="font-semibold">{openFact.display}</dd>
              </div>
              <div>
                <dt className="text-xs uppercase text-muted-foreground">Donnée originale</dt>
                <dd className="break-all font-mono text-xs">{openFact.raw}</dd>
              </div>
              <div>
                <dt className="text-xs uppercase text-muted-foreground">Source</dt>
                <dd className="break-all">{openFact.source}</dd>
              </div>
              <div>
                <dt className="text-xs uppercase text-muted-foreground">Date de récupération</dt>
                <dd>{fetchedAtLabel(openFact.fetchedAt)}</dd>
              </div>
              {openFact.method && (
                <div>
                  <dt className="text-xs uppercase text-muted-foreground">Méthode de calcul</dt>
                  <dd>{openFact.method}</dd>
                </div>
              )}
            </dl>
          )}
        </DialogContent>
      </Dialog>
    </section>
  );
}
