import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { ArrowLeft, Heart, TrendingUp, Trash2, Users, Video as VideoIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  byDay,
  clearSnapshots,
  growthSince,
  handlesOf,
  loadSnapshots,
  type Snapshot,
} from "@/lib/snapshots";

export const Route = createFileRoute("/evolution")({
  head: () => ({
    meta: [
      { title: "Évolution du compte TikTok — abonnés, J'aime et vidéos | ViralScan" },
      {
        name: "description",
        content:
          "Suis l'historique de tes abonnés, de tes J'aime et du nombre de vidéos jour après jour, avec les gains sur 7 et 30 jours.",
      },
      { property: "og:title", content: "Évolution de ton compte TikTok — ViralScan" },
      {
        property: "og:description",
        content: "Historique jour par jour des abonnés, J'aime et vidéos de ton compte TikTok.",
      },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "https://trend-hunter-hero.lovable.app/evolution" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "canonical", href: "https://trend-hunter-hero.lovable.app/evolution" }],

  }),
  component: Evolution,
});

const fullNum = (n: number) => n.toLocaleString("fr-FR");
const signed = (n: number) => `${n > 0 ? "+" : ""}${n.toLocaleString("fr-FR")}`;

function fmtDateTime(iso: string) {
  return new Intl.DateTimeFormat("fr-FR", {
    dateStyle: "short",
    timeStyle: "short",
    timeZone: "Europe/Paris",
  }).format(new Date(iso));
}

function GrowthCard({
  icon,
  label,
  value,
  d7,
  d30,
}: {
  icon: React.ReactNode;
  label: string;
  value: number;
  d7: number | null;
  d30: number | null;
}) {
  return (
    <div className="surface-card p-4">
      <div className="flex items-center gap-2 text-xs text-muted-foreground">
        <span className="text-primary">{icon}</span>
        {label}
      </div>
      <p className="mt-1 text-2xl font-bold">{fullNum(value)}</p>
      <div className="mt-2 flex flex-wrap gap-2 text-[11px]">
        <span
          className={`rounded-md px-1.5 py-0.5 ${d7 && d7 > 0 ? "bg-primary/15 text-primary" : "bg-secondary text-muted-foreground"}`}
        >
          7 j : {d7 === null ? "—" : signed(d7)}
        </span>
        <span
          className={`rounded-md px-1.5 py-0.5 ${d30 && d30 > 0 ? "bg-primary/15 text-primary" : "bg-secondary text-muted-foreground"}`}
        >
          30 j : {d30 === null ? "—" : signed(d30)}
        </span>
      </div>
    </div>
  );
}

function Chart({
  data,
  dataKey,
  color,
  name,
}: {
  data: { label: string; [k: string]: number | string }[];
  dataKey: string;
  color: string;
  name: string;
}) {
  return (
    <div className="surface-card p-4">
      <p className="mb-3 text-sm font-semibold">{name}</p>
      <div className="h-56 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{ top: 5, right: 8, left: -12, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" opacity={0.4} />
            <XAxis dataKey="label" tick={{ fontSize: 11 }} stroke="currentColor" opacity={0.5} />
            <YAxis
              tick={{ fontSize: 11 }}
              stroke="currentColor"
              opacity={0.5}
              width={64}
              tickFormatter={(v: number) => v.toLocaleString("fr-FR")}
            />
            <Tooltip
              formatter={(v: number) => [fullNum(v), name]}
              contentStyle={{
                background: "hsl(var(--card))",
                border: "1px solid hsl(var(--border))",
                borderRadius: 12,
                fontSize: 12,
              }}
            />
            <Line
              type="monotone"
              dataKey={dataKey}
              stroke={color}
              strokeWidth={2.5}
              dot={{ r: 3 }}
              activeDot={{ r: 5 }}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

function Evolution() {
  const [snapshots, setSnapshots] = useState<Snapshot[]>([]);
  const [handle, setHandle] = useState<string>("");

  useEffect(() => {
    const list = loadSnapshots();
    setSnapshots(list);
    const hs = handlesOf(list);
    if (hs.length > 0) setHandle(hs[hs.length - 1]!);
  }, []);

  const handles = handlesOf(snapshots);
  const mine = useMemo(
    () => snapshots.filter((s) => s.handle === handle).sort((a, b) => a.at.localeCompare(b.at)),
    [snapshots, handle],
  );
  const points = useMemo(() => byDay(mine), [mine]);
  const last = mine[mine.length - 1];
  const g7 = growthSince(points, 7);
  const g30 = growthSince(points, 30);

  return (
    <main className="mx-auto w-full max-w-5xl px-4 pb-24 pt-12 sm:px-6">
      <Link
        to="/"
        className="inline-flex items-center gap-2 text-sm text-muted-foreground transition hover:text-primary"
      >
        <ArrowLeft className="size-4" /> Retour à l&apos;analyse
      </Link>

      <header className="mt-6">
        <Badge variant="outline" className="mb-3 border-primary/40 text-primary">
          Historique
        </Badge>
        <h1 className="text-3xl font-bold sm:text-4xl">Évolution de ton compte</h1>
        <p className="mt-3 max-w-2xl text-muted-foreground">
          Chaque analyse enregistre un point : abonnés, J&apos;aime et nombre de vidéos. Reviens
          analyser ton compte régulièrement pour voir la courbe se construire jour après jour.
        </p>
      </header>

      {handles.length === 0 ? (
        <section className="surface-card mt-10 p-8 text-center">
          <TrendingUp className="mx-auto size-8 text-primary" />
          <p className="mt-3 font-semibold">Aucun historique pour le moment</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Analyse un compte TikTok depuis l&apos;accueil : le premier point sera enregistré
            automatiquement.
          </p>
          <Button asChild className="glow mt-5">
            <Link to="/">Analyser un compte</Link>
          </Button>
        </section>
      ) : (
        <>
          <div className="mt-8 flex flex-wrap items-center gap-2">
            {handles.map((h) => (
              <button
                key={h}
                type="button"
                onClick={() => setHandle(h)}
                className={`rounded-full border px-3 py-1 text-xs transition ${
                  h === handle
                    ? "border-primary/60 bg-primary/10 text-primary"
                    : "border-border text-muted-foreground hover:border-primary/40"
                }`}
              >
                @{h}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setSnapshots(clearSnapshots(handle))}
              className="ml-auto inline-flex items-center gap-1 rounded-full border border-border px-3 py-1 text-xs text-muted-foreground transition hover:border-destructive/50 hover:text-destructive"
            >
              <Trash2 className="size-3" /> Effacer cet historique
            </button>
          </div>

          {last && (
            <p className="mt-3 text-xs text-muted-foreground">
              {mine.length} relevé(s) · dernier le {fmtDateTime(last.at)} (heure de Paris)
            </p>
          )}

          <section className="mt-5" aria-labelledby="growth-stats-title">
            <h2 id="growth-stats-title" className="text-lg font-semibold">
              Statistiques de croissance
            </h2>
            <div className="mt-3 grid gap-4 sm:grid-cols-3">
              <GrowthCard
                icon={<Users className="size-4" />}
                label="Abonnés"
                value={last?.followers ?? 0}
                d7={g7?.followers ?? null}
                d30={g30?.followers ?? null}
              />
              <GrowthCard
                icon={<Heart className="size-4" />}
                label="J'aime"
                value={last?.hearts ?? 0}
                d7={g7?.hearts ?? null}
                d30={g30?.hearts ?? null}
              />
              <GrowthCard
                icon={<VideoIcon className="size-4" />}
                label="Vidéos"
                value={last?.videoCount ?? 0}
                d7={g7?.videoCount ?? null}
                d30={g30?.videoCount ?? null}
              />
            </div>
          </section>

          {points.length < 2 ? (
            <p className="surface-card mt-6 p-5 text-sm text-muted-foreground">
              Il n&apos;y a qu&apos;un seul relevé pour @{handle}. Relance l&apos;analyse demain :
              les courbes apparaîtront dès le deuxième jour.
            </p>
          ) : (
            <section className="mt-6 grid gap-4" aria-labelledby="charts-title">
              <h2 id="charts-title" className="text-lg font-semibold">
                Graphiques de performance
              </h2>
              <Chart data={points} dataKey="followers" color="hsl(var(--primary))" name="Abonnés" />
              <Chart data={points} dataKey="hearts" color="#ff3b6b" name="J'aime" />
              <Chart data={points} dataKey="videoCount" color="#3ba7ff" name="Vidéos publiées" />
            </section>
          )}

          <section className="surface-card mt-6 overflow-x-auto p-4" aria-labelledby="table-title">
            <h2 id="table-title" className="mb-3 text-sm font-semibold">
              Relevés jour par jour
            </h2>
            <table className="w-full text-left text-sm">
              <thead className="text-xs uppercase text-muted-foreground">
                <tr>
                  <th className="py-2 pr-4">Jour</th>
                  <th className="py-2 pr-4">Abonnés</th>
                  <th className="py-2 pr-4">J&apos;aime</th>
                  <th className="py-2">Vidéos</th>
                </tr>
              </thead>
              <tbody>
                {[...points].reverse().map((p, i, arr) => {
                  const prev = arr[i + 1];
                  const df = prev ? p.followers - prev.followers : null;
                  return (
                    <tr key={p.at} className="border-t border-border/60">
                      <td className="py-2 pr-4">{p.label}</td>
                      <td className="py-2 pr-4">
                        {fullNum(p.followers)}
                        {df !== null && df !== 0 && (
                          <span
                            className={`ml-2 text-xs ${df > 0 ? "text-primary" : "text-destructive"}`}
                          >
                            {signed(df)}
                          </span>
                        )}
                      </td>
                      <td className="py-2 pr-4">{fullNum(p.hearts)}</td>
                      <td className="py-2">{fullNum(p.videoCount)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </section>
        </>
      )}
    </main>
  );
}
