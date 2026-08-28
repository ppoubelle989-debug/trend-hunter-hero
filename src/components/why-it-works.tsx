import { useMemo } from "react";
import { Sparkles } from "lucide-react";

import { buildWhyItWorks, type Factor } from "@/lib/why-it-works";
import type { Report } from "@/lib/report";

const TONE: Record<Factor["status"], string> = {
  fort: "border-emerald-500/40 bg-emerald-500/10 text-emerald-300",
  correct: "border-primary/40 bg-primary/10 text-primary",
  faible: "border-amber-500/40 bg-amber-500/10 text-amber-300",
  indisponible: "border-border/60 bg-secondary/40 text-muted-foreground",
};

const LABEL: Record<Factor["status"], string> = {
  fort: "Point fort",
  correct: "Correct",
  faible: "À améliorer",
  indisponible: "Non disponible",
};

export function WhyItWorksSection({ report }: { report: Report | null }) {
  const data = useMemo(() => buildWhyItWorks(report), [report]);
  if (!data.available) return null;

  return (
    <section className="surface-card surface-card-hover p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 font-semibold">
          <Sparkles className="size-4 text-primary" /> Pourquoi cette vidéo fonctionne ?
        </h2>
        <span className="rounded-full bg-primary/15 px-3 py-1 text-xs font-semibold text-primary">
          {data.score}/100 · {data.verdict}
        </span>
      </div>
      <p className="mt-1 text-sm text-muted-foreground">
        Chaque facteur ci-dessous vient des chiffres publics réellement récupérés. La méthode de
        calcul est indiquée : rien n&apos;est estimé ni inventé.
      </p>

      {data.comparison && (
        <div className="mt-4 rounded-xl border border-border/60 bg-secondary/30 p-3 text-sm">
          <p>{data.comparison.summary}</p>
          <p className="mt-1 text-xs text-muted-foreground">
            Base de comparaison : {data.comparison.sample} vidéos · moyenne{" "}
            {data.comparison.avgViews.toLocaleString("fr-FR")} vues ·{" "}
            {data.comparison.avgEngagement} % d&apos;engagement.
          </p>
        </div>
      )}

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        {data.factors.map((f) => (
          <div key={f.key} className="rounded-xl border border-border/60 bg-secondary/30 p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-sm font-medium">{f.label}</span>
              <span className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${TONE[f.status]}`}>
                {LABEL[f.status]}
              </span>
            </div>
            <div className="mt-1 break-words text-sm font-semibold text-foreground">{f.display}</div>
            <p className="mt-1 text-xs text-muted-foreground">{f.comment}</p>
            <p className="mt-1 text-[11px] text-muted-foreground/80">Calcul : {f.method}</p>
            {f.advice && <p className="mt-2 text-xs text-primary">→ {f.advice}</p>}
          </div>
        ))}
      </div>

      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <div>
          <h3 className="text-sm font-semibold">Ce qui marche</h3>
          {data.strengths.length > 0 ? (
            <ul className="mt-2 space-y-1.5 text-sm text-muted-foreground">
              {data.strengths.map((f) => (
                <li key={f.key} className="flex gap-2">
                  <span className="text-emerald-400">✓</span>
                  {f.label} — {f.display}
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-2 text-sm text-muted-foreground">
              Aucun facteur au-dessus du seuil sur les données disponibles.
            </p>
          )}
        </div>
        <div>
          <h3 className="text-sm font-semibold">Ce qui freine</h3>
          {data.weaknesses.length > 0 ? (
            <ul className="mt-2 space-y-1.5 text-sm text-muted-foreground">
              {data.weaknesses.map((f) => (
                <li key={f.key} className="flex gap-2">
                  <span className="text-amber-400">!</span>
                  {f.label} — {f.display}
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-2 text-sm text-muted-foreground">Aucun point faible détecté.</p>
          )}
        </div>
      </div>

      {data.actions.length > 0 && (
        <div className="mt-5">
          <h3 className="text-sm font-semibold">À faire sur la prochaine vidéo</h3>
          <ul className="mt-2 space-y-1.5 text-sm text-muted-foreground">
            {data.actions.map((a) => (
              <li key={a} className="flex gap-2">
                <span className="text-primary">→</span>
                {a}
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
