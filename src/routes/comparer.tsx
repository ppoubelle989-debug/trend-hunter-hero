import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { ArrowLeft, Loader2, Swords } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { analyzeTikTok } from "@/lib/tiktok.functions";
import type { Report } from "@/lib/report";
import {
  buildComparison,
  formatMetric,
  gapLabel,
  sideOf,
  takeaways,
  winnerOf,
  type CompareSide,
} from "@/lib/compare";

export const Route = createFileRoute("/comparer")({
  head: () => ({
    meta: [
      { title: "Comparer deux comptes TikTok — ViralScan" },
      {
        name: "description",
        content:
          "Compare deux comptes TikTok côte à côte : abonnés, vues moyennes, engagement, rythme de publication et niche détectée.",
      },
      { property: "og:title", content: "Comparer deux comptes TikTok — ViralScan" },
      {
        property: "og:description",
        content:
          "Analyse deux comptes TikTok en parallèle et vois qui performe le mieux, métrique par métrique.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ComparePage,
});

function SideCard({ side, tag }: { side: CompareSide; tag: string }) {
  return (
    <div className="flex items-center gap-3">
      {side.avatar ? (
        <img
          src={side.avatar}
          alt=""
          loading="lazy"
          decoding="async"
          className="size-11 shrink-0 rounded-full object-cover"
        />
      ) : (
        <div className="size-11 shrink-0 rounded-full bg-secondary" />
      )}
      <div className="min-w-0">
        <p className="truncate text-sm font-semibold">{side.nickname}</p>
        <p className="truncate text-xs text-muted-foreground">
          {tag} · @{side.handle} · {side.niche}
        </p>
      </div>
    </div>
  );
}

function ComparePage() {
  const analyze = useServerFn(analyzeTikTok);
  const [urlA, setUrlA] = useState("");
  const [urlB, setUrlB] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pair, setPair] = useState<{ a: Report; b: Report } | null>(null);

  async function run(e: React.FormEvent) {
    e.preventDefault();
    if (!urlA.trim() || !urlB.trim()) return;
    setLoading(true);
    setError(null);
    try {
      const [ra, rb] = await Promise.all([
        analyze({ data: { url: urlA.trim() } }),
        analyze({ data: { url: urlB.trim() } }),
      ]);
      if (!ra.report) throw new Error(`Compte 1 : ${ra.error ?? "analyse impossible."}`);
      if (!rb.report) throw new Error(`Compte 2 : ${rb.error ?? "analyse impossible."}`);
      setPair({ a: ra.report, b: rb.report });
    } catch (err) {
      setPair(null);
      setError(err instanceof Error ? err.message : "Comparaison impossible pour le moment.");
    } finally {
      setLoading(false);
    }
  }

  const sideA = pair ? sideOf(pair.a) : null;
  const sideB = pair ? sideOf(pair.b) : null;
  const metrics = pair ? buildComparison(pair.a, pair.b) : [];
  const notes = sideA && sideB ? takeaways(sideA, sideB, metrics) : [];

  return (
    <main className="mx-auto w-full max-w-4xl px-4 py-10">
      <Link
        to="/"
        className="inline-flex items-center gap-2 rounded-full border border-border px-3 py-1.5 text-xs font-semibold text-muted-foreground transition hover:border-primary/50 hover:text-primary"
      >
        <ArrowLeft className="size-3.5" /> Retour à l&apos;accueil
      </Link>

      <h1 className="mt-6 flex items-center gap-2 text-2xl font-bold">
        <Swords className="size-6 text-primary" /> Comparateur de comptes
      </h1>
      <p className="mt-2 text-sm text-muted-foreground">
        Colle deux liens ou pseudos TikTok (ex. @nomducompte). Toutes les valeurs affichées sont
        récupérées publiquement ; rien n&apos;est inventé.
      </p>

      <form onSubmit={run} className="surface-card mt-6 grid gap-3 p-4 sm:grid-cols-2">
        <Input
          value={urlA}
          onChange={(e) => setUrlA(e.target.value)}
          placeholder="Compte 1 — @pseudo ou lien"
          aria-label="Premier compte TikTok"
        />
        <Input
          value={urlB}
          onChange={(e) => setUrlB(e.target.value)}
          placeholder="Compte 2 — @pseudo ou lien"
          aria-label="Deuxième compte TikTok"
        />
        <div className="sm:col-span-2">
          <Button type="submit" disabled={loading || !urlA.trim() || !urlB.trim()}>
            {loading ? (
              <>
                <Loader2 className="mr-2 size-4 animate-spin" /> Analyse des deux comptes…
              </>
            ) : (
              "Comparer"
            )}
          </Button>
        </div>
      </form>

      {error && (
        <p className="mt-4 rounded-xl border border-orange-500/40 bg-orange-500/10 px-4 py-3 text-sm text-orange-200">
          {error}
        </p>
      )}

      {sideA && sideB && (
        <section className="mt-8 space-y-4">
          <div className="surface-card grid gap-4 p-4 sm:grid-cols-2">
            <SideCard side={sideA} tag="Compte 1" />
            <SideCard side={sideB} tag="Compte 2" />
          </div>

          <div className="surface-card overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border/60 text-left text-xs text-muted-foreground">
                  <th className="px-4 py-3 font-medium">Métrique</th>
                  <th className="px-4 py-3 font-medium">@{sideA.handle}</th>
                  <th className="px-4 py-3 font-medium">@{sideB.handle}</th>
                  <th className="px-4 py-3 font-medium">Écart</th>
                </tr>
              </thead>
              <tbody>
                {metrics.map((m) => {
                  const w = winnerOf(m);
                  const win = "font-semibold text-primary";
                  return (
                    <tr key={m.label} className="border-b border-border/40 last:border-0">
                      <td className="px-4 py-3">
                        <span>{m.label}</span>
                        {m.hint && (
                          <span className="block text-[11px] text-muted-foreground">{m.hint}</span>
                        )}
                      </td>
                      <td className={`px-4 py-3 tabular-nums ${w === "a" ? win : ""}`}>
                        {formatMetric(m.a, m.format)}
                      </td>
                      <td className={`px-4 py-3 tabular-nums ${w === "b" ? win : ""}`}>
                        {formatMetric(m.b, m.format)}
                      </td>
                      <td className="px-4 py-3 text-xs text-muted-foreground">
                        {gapLabel(m) ?? "—"}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {notes.length > 0 && (
            <div className="surface-card p-4">
              <h2 className="text-sm font-semibold">Ce qu&apos;il faut retenir</h2>
              <ul className="mt-2 space-y-1.5 text-sm text-muted-foreground">
                {notes.map((n, i) => (
                  <li key={i}>• {n}</li>
                ))}
              </ul>
            </div>
          )}

          <p className="text-xs text-muted-foreground">
            Données extraites le{" "}
            {new Date(pair!.a.fetchedAt).toLocaleString("fr-FR", { timeZone: "Europe/Paris" })} ·
            échantillon : {sideA.videosSample} et {sideB.videosSample} vidéos récentes.
          </p>
        </section>
      )}
    </main>
  );
}
