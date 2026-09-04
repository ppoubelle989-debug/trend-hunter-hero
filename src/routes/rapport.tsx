import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, Check, Copy, Download, FileText, Printer } from "lucide-react";
import { useEffect, useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { loadLastReport } from "@/lib/last-report";
import { formatNumber, reportToMarkdown } from "@/lib/report-share";
import type { Report } from "@/lib/report";

export const Route = createFileRoute("/rapport")({
  head: () => ({
    meta: [
      { title: "Rapport TikTok partageable — ViralScan" },
      {
        name: "description",
        content:
          "Transforme ta dernière analyse TikTok en rapport propre à imprimer, exporter en Markdown ou copier pour un client ou un collaborateur.",
      },
      { property: "og:title", content: "Ton rapport TikTok, prêt à partager" },
      {
        property: "og:description",
        content:
          "Score de percée, santé du compte, niche, hashtags et conseils réunis dans un rapport imprimable et exportable.",
      },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "https://trend-hunter-hero.lovable.app/rapport" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "canonical", href: "https://trend-hunter-hero.lovable.app/rapport" }],
  }),
  component: SharePage,
});

function SharePage() {
  const [report, setReport] = useState<Report | null>(null);
  const [ready, setReady] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setReport(loadLastReport());
    setReady(true);
  }, []);

  const markdown = report ? reportToMarkdown(report) : "";

  const copy = async () => {
    await navigator.clipboard.writeText(markdown);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const download = () => {
    if (!report) return;
    const blob = new Blob([markdown], { type: "text/markdown;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `viralscan-rapport-${report.author.uniqueId}.md`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  return (
    <main className="mx-auto w-full max-w-4xl px-4 pb-24 pt-12 sm:px-6">
      <Link
        to="/"
        className="inline-flex items-center gap-2 text-sm text-muted-foreground transition hover:text-foreground print:hidden"
      >
        <ArrowLeft className="size-4" /> Retour à l&apos;analyse
      </Link>

      <header className="mt-6">
        <h1 className="flex items-center gap-2 text-3xl font-bold sm:text-4xl">
          <FileText className="size-7 text-primary" /> Rapport partageable
        </h1>
        <p className="mt-2 text-muted-foreground">
          Ta dernière analyse mise en page proprement : à imprimer, enregistrer en PDF ou copier pour
          un client, un collaborateur ou une marque.
        </p>
      </header>

      {!ready ? null : !report ? (
        <div className="mt-10 rounded-2xl border border-border/60 bg-secondary/40 p-6 text-sm text-muted-foreground">
          Aucune analyse enregistrée. Analyse d&apos;abord un compte ou une vidéo depuis la page
          d&apos;accueil : le rapport se construit automatiquement à partir des données récupérées.
        </div>
      ) : (
        <>
          <div className="surface-card mt-8 flex flex-wrap items-center justify-between gap-4 p-5 print:hidden">
            <div className="text-sm">
              <p className="font-semibold">@{report.author.uniqueId}</p>
              <p className="mt-1 text-muted-foreground">
                Analysé le{" "}
                {new Date(report.fetchedAt).toLocaleString("fr-FR", {
                  dateStyle: "long",
                  timeStyle: "short",
                  timeZone: "Europe/Paris",
                })}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="outline" onClick={copy}>
                {copied ? <Check className="size-4" /> : <Copy className="size-4" />}
                {copied ? "Copié" : "Copier le rapport"}
              </Button>
              <Button size="sm" variant="outline" onClick={download}>
                <Download className="size-4" /> Export Markdown
              </Button>
              <Button size="sm" variant="outline" onClick={() => window.print()}>
                <Printer className="size-4" /> Imprimer / PDF
              </Button>
            </div>
          </div>

          <section aria-labelledby="report-summary-title">
            <h2 id="report-summary-title" className="mt-8 text-lg font-semibold">
              Résumé du compte
            </h2>
            <dl className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {[
                { label: "Abonnés", value: formatNumber(report.author.followers) },
                { label: "Likes cumulés", value: formatNumber(report.author.hearts) },
                { label: "Vidéos", value: formatNumber(report.author.videoCount) },
                {
                  label: "Likes / vidéo",
                  value: formatNumber(report.account.avgLikesPerVideo),
                },
              ].map((s) => (
                <div key={s.label} className="surface-card rounded-2xl p-4">
                  <dt className="text-xs text-muted-foreground">{s.label}</dt>
                  <dd className="mt-1 text-xl font-bold">{s.value}</dd>
                </div>
              ))}
            </dl>
            <p className="mt-3 text-sm text-muted-foreground">
              État général : <span className="font-medium text-foreground">{report.account.grade}</span>{" "}
              · Niche : {report.niche.name} ({report.niche.confidence}% de confiance)
              {report.timing?.best ? ` · Meilleur créneau : ${report.timing.best}` : ""}
            </p>
            {report.suggestedHashtags?.length ? (
              <div className="mt-3 flex flex-wrap gap-2">
                {report.suggestedHashtags.map((t) => (
                  <Badge key={t} variant="outline" className="border-primary/40 text-primary">
                    #{t.replace(/^#/, "")}
                  </Badge>
                ))}
              </div>
            ) : null}
          </section>

          {report.video && (
            <section aria-labelledby="report-video-title">
              <h2 id="report-video-title" className="mt-8 text-lg font-semibold">
                Vidéo analysée
              </h2>
              <div className="surface-card mt-4 p-5 text-sm">
                <p className="font-semibold">
                  Score de percée : {report.video.score}/100 — {report.video.verdict}
                </p>
                <p className="mt-2 text-muted-foreground">
                  {formatNumber(report.video.views)} vues · {formatNumber(report.video.likes)} likes ·{" "}
                  {formatNumber(report.video.comments)} commentaires ·{" "}
                  {formatNumber(report.video.shares)} partages ·{" "}
                  {(report.video.engagement * 100).toFixed(2)} % d&apos;engagement
                </p>
              </div>
            </section>
          )}

          <section aria-labelledby="report-actions-title">
            <h2 id="report-actions-title" className="mt-8 text-lg font-semibold">
              Constats et conseils
            </h2>
            <ul className="mt-4 space-y-2 text-sm text-muted-foreground">
              {[...(report.account.insights ?? []), ...(report.tips ?? [])].map((line, i) => (
                <li key={i} className="surface-card rounded-2xl p-4">
                  {line}
                </li>
              ))}
            </ul>
          </section>

          <section aria-labelledby="report-markdown-title" className="print:hidden">
            <h2 id="report-markdown-title" className="mt-8 text-lg font-semibold">
              Version texte (Markdown)
            </h2>
            <pre className="surface-card mt-4 overflow-x-auto whitespace-pre-wrap p-5 text-xs leading-relaxed text-muted-foreground">
              {markdown}
            </pre>
          </section>
        </>
      )}
    </main>
  );
}
