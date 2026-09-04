import { createFileRoute, Link } from "@tanstack/react-router";
import { CalendarCheck, CalendarDays, Download, RefreshCw, Trash2 } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import { ArrowLeft } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  generatePlan,
  loadPlan,
  planToCsv,
  savePlan,
  toggleItemDone,
  type CalendarPlan,
} from "@/lib/content-calendar";
import { loadLastReport } from "@/lib/last-report";

export const Route = createFileRoute("/calendrier")({
  head: () => ({
    meta: [
      { title: "Calendrier de contenu TikTok — plan de 7 jours | ViralScan" },
      {
        name: "description",
        content:
          "Génère un plan de publication sur 7 jours pour ton compte TikTok : idées, accroches, hashtags et heure optimale de publication, à partir de ta dernière analyse.",
      },
      { property: "og:title", content: "Ton calendrier de contenu TikTok sur 7 jours" },
      {
        property: "og:description",
        content:
          "Idées de vidéos, accroches, hashtags et créneau horaire optimal pour la semaine, générés à partir de l'analyse réelle de ton compte.",
      },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "https://trend-hunter-hero.lovable.app/calendrier" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "canonical", href: "https://trend-hunter-hero.lovable.app/calendrier" }],
  }),
  component: CalendarPage,
});

function CalendarPage() {
  const [plan, setPlan] = useState<CalendarPlan | null>(null);
  const [reportPseudo, setReportPseudo] = useState<string | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const report = loadLastReport();
    setReportPseudo(report?.author?.uniqueId ?? null);
    let current = loadPlan();
    // Génération automatique : si une analyse existe mais aucun plan (ou un plan
    // d'un autre compte), on crée le plan de la semaine immédiatement.
    if (report && (!current || current.pseudo !== (report.author?.uniqueId ?? "compte"))) {
      current = generatePlan(report, Date.now());
      savePlan(current);
    }
    setPlan(current);
    setReady(true);
  }, []);

  const stats = useMemo(() => {
    if (!plan) return { done: 0, total: 0 };
    return { done: plan.items.filter((i) => i.done).length, total: plan.items.length };
  }, [plan]);

  const regenerate = () => {
    const report = loadLastReport();
    if (!report) return;
    const next = generatePlan(report, Date.now());
    savePlan(next);
    setPlan(next);
  };

  const exportCsv = () => {
    if (!plan) return;
    const blob = new Blob([planToCsv(plan)], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `viralscan-calendrier-${plan.pseudo}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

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
          <CalendarDays className="size-7 text-primary" /> Calendrier de contenu
        </h1>
        <p className="mt-2 text-muted-foreground">
          Un plan de publication sur 7 jours généré à partir de ta dernière analyse : niche, formats
          gagnants, hashtags et créneau horaire réel.
        </p>
      </header>

      {!ready ? null : !plan ? (
        <div className="mt-10 rounded-2xl border border-border/60 bg-secondary/40 p-6 text-sm text-muted-foreground">
          Aucun calendrier pour l&apos;instant. Analyse ton compte TikTok depuis la page
          d&apos;accueil : le plan de la semaine est généré automatiquement à partir du rapport
          (niche détectée, meilleure vidéo, créneau horaire avec le plus de vues, hashtags gagnants).
        </div>
      ) : (
        <>
          <div className="surface-card mt-8 flex flex-wrap items-center justify-between gap-4 p-5">
            <div className="text-sm">
              <p className="font-semibold">
                @{plan.pseudo} <span className="text-muted-foreground">· {plan.niche}</span>
              </p>
              <p className="mt-1 text-muted-foreground">
                {stats.done}/{stats.total} vidéos publiées · Créneau conseillé : {plan.items[0]?.slot}{" "}
                à {plan.items[0]?.time} (Europe/Paris)
              </p>
              <p className="mt-0.5 text-[11px] text-muted-foreground">
                Généré le{" "}
                {new Date(plan.createdAt).toLocaleString("fr-FR", {
                  dateStyle: "long",
                  timeStyle: "short",
                  timeZone: "Europe/Paris",
                })}
                {reportPseudo && reportPseudo !== plan.pseudo
                  ? ` · dernière analyse : @${reportPseudo}`
                  : ""}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="outline" onClick={regenerate}>
                <RefreshCw className="size-4" /> Régénérer
              </Button>
              <Button size="sm" variant="outline" onClick={exportCsv}>
                <Download className="size-4" /> Export CSV
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => {
                  window.localStorage.removeItem("viralscan:calendar");
                  setPlan(null);
                }}
              >
                <Trash2 className="size-4" /> Supprimer
              </Button>
            </div>
          </div>

          <section aria-labelledby="calendar-plan-title">
            <h2 id="calendar-plan-title" className="mt-8 text-lg font-semibold">
              Plan de la semaine
            </h2>
            <ul className="mt-4 space-y-3">
              {plan.items.map((it) => (
                <li
                  key={it.id}
                  className={`surface-card-hover rounded-2xl border p-5 ${
                    it.done ? "border-success/40 bg-success/5" : "border-border/60"
                  }`}
                >
                  <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                    <span className="font-semibold text-foreground">{it.dayLabel}</span>
                    <span>· {it.time}</span>
                    <Badge variant="outline" className="border-primary/40 text-primary">
                      {it.duration} s conseillées
                    </Badge>
                    {it.done && (
                      <Badge variant="outline" className="border-success/40 text-success">
                        Publié
                      </Badge>
                    )}
                  </div>

                  <p
                    className={`mt-2 text-sm font-semibold ${it.done ? "line-through decoration-success/50" : ""}`}
                  >
                    {it.idea}
                  </p>

                  <p className="mt-2 text-xs text-muted-foreground">
                    <span className="font-medium text-foreground">Accroche :</span> « {it.hook} »
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    <span className="font-medium text-foreground">Appel à l&apos;action :</span>{" "}
                    {it.cta}
                  </p>
                  <p className="mt-1 text-xs text-primary">
                    {it.hashtags.map((t) => `#${t}`).join(" ")}
                  </p>

                  <div className="mt-3">
                    <Button
                      size="sm"
                      variant={it.done ? "ghost" : "outline"}
                      onClick={() => setPlan(toggleItemDone(it.id))}
                      aria-label={`Marquer la vidéo du ${it.dayLabel} comme publiée`}
                    >
                      <CalendarCheck className="size-4" />
                      {it.done ? "Marquer non publiée" : "Marquer comme publiée"}
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          </section>

          <p className="mt-6 text-[11px] leading-relaxed text-muted-foreground">
            Traçabilité : chaque plan part de la dernière analyse chargée (niche, créneau horaire
            calculé sur les heures de publication réelles, hashtags avec le meilleur lift de vues,
            durée des vidéos les plus vues). La régénération change uniquement l&apos;ordre des idées,
            jamais les données de départ.
          </p>
        </>
      )}
    </main>
  );
}
