import { ArrowRight, TrendingDown, TrendingUp, Minus } from "lucide-react";

import { AlertEvidenceList } from "@/components/alert-evidence";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { alertKindLabel, type Alert, type AlertMetric } from "@/lib/alerts";

function fmtValue(m: AlertMetric, v: number) {
  return m.unit === "percent" ? `${v}%` : v.toLocaleString("fr-FR");
}

function fmtDate(iso?: string) {
  if (!iso) return "—";
  return new Date(iso).toLocaleString("fr-FR", {
    timeZone: "Europe/Paris",
    dateStyle: "short",
    timeStyle: "short",
  });
}

function MetricRow({ m }: { m: AlertMetric }) {
  const delta = m.after - m.before;
  const pct = m.before > 0 ? (delta / m.before) * 100 : 0;
  const Icon = delta > 0 ? TrendingUp : delta < 0 ? TrendingDown : Minus;
  const tone =
    delta > 0 ? "text-success" : delta < 0 ? "text-destructive" : "text-muted-foreground";

  return (
    <div className="flex items-center justify-between gap-3 rounded-xl border border-border/60 bg-background/40 px-3 py-2">
      <p className="min-w-0 flex-1 truncate text-xs text-muted-foreground">{m.label}</p>
      <div className="flex items-center gap-2 text-xs">
        <span className="text-muted-foreground">{fmtValue(m, m.before)}</span>
        <ArrowRight className="size-3 text-muted-foreground/60" />
        <span className="font-semibold">{fmtValue(m, m.after)}</span>
      </div>
      <span className={`flex w-24 shrink-0 items-center justify-end gap-1 text-xs ${tone}`}>
        <Icon className="size-3" />
        {delta === 0
          ? "stable"
          : `${delta > 0 ? "+" : ""}${m.unit === "percent" ? delta.toFixed(1) : delta.toLocaleString("fr-FR")}${
              m.before > 0 ? ` (${pct > 0 ? "+" : ""}${pct.toFixed(0)}%)` : ""
            }`}
      </span>
    </div>
  );
}

export function AlertDetailDialog({ alert }: { alert: Alert }) {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" className="mt-3">
          Voir le détail
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[85vh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="pr-6 text-left text-base">{alert.title}</DialogTitle>
          <DialogDescription className="text-left">{alert.detail}</DialogDescription>
        </DialogHeader>

        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          <Badge variant="outline" className="border-primary/40 text-primary">
            {alertKindLabel[alert.kind] ?? alert.kind}
          </Badge>
          {alert.handle && <span>@{alert.handle}</span>}
          <span>
            Relevé du {fmtDate(alert.since)} au {fmtDate(alert.at)}
          </span>
        </div>

        <div>
          <div className="flex items-center justify-between text-[11px] text-muted-foreground">
            <span>Score de probabilité</span>
            <span className="font-semibold text-foreground">{alert.score ?? 50}%</span>
          </div>
          <Progress value={alert.score ?? 50} className="mt-1 h-1.5" />
        </div>

        {alert.metrics && alert.metrics.length > 0 && (
          <section>
            <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
              Métriques comparées (avant → après)
            </p>
            <div className="mt-2 space-y-1.5">
              {alert.metrics.map((m) => (
                <MetricRow key={m.label} m={m} />
              ))}
            </div>
          </section>
        )}

        <section>
          <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
            Causes probables
          </p>
          <ul className="mt-1 space-y-1 text-xs text-muted-foreground">
            {alert.causes.map((c, i) => (
              <li key={i}>• {c}</li>
            ))}
          </ul>
        </section>

        <section>
          <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
            Vidéos et hashtags responsables
          </p>
          {alert.evidence && alert.evidence.length > 0 ? (
            <AlertEvidenceList evidence={alert.evidence} tags={alert.triggerTags} />
          ) : (
            <p className="mt-2 text-xs text-muted-foreground">
              Aucune vidéo précise identifiée pour cet événement.
            </p>
          )}
        </section>
      </DialogContent>
    </Dialog>
  );
}
