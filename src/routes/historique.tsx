import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, History, Trash2, Users } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { clearAnalyses, loadAnalyses, type SavedAnalysis } from "@/lib/analyses-history";
import { setPendingAnalysis } from "@/lib/pending-open";

export const Route = createFileRoute("/historique")({
  head: () => ({
    meta: [
      { title: "Historique des analyses TikTok — ViralScan" },
      {
        name: "description",
        content:
          "Retrouve toutes tes analyses TikTok réellement récupérées : vues, likes, commentaires, partages, engagement calculé et statut des données.",
      },
      { property: "og:title", content: "Historique des analyses TikTok — ViralScan" },
      {
        property: "og:description",
        content: "Rouvre une analyse enregistrée sans réinventer la moindre statistique.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: HistoriquePage,
});

const nf = (n: number | null) => (n === null || Number.isNaN(n) ? "Non disponible" : n.toLocaleString("fr-FR"));

function fmt(iso: string) {
  if (!iso) return "Non disponible";
  const d = new Date(iso);
  return Number.isNaN(d.getTime())
    ? "Non disponible"
    : d.toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" });
}

function engagement(a: SavedAnalysis) {
  if (!a.views || a.likes === null || a.comments === null || a.shares === null) return "Non disponible";
  return `${(((a.likes + a.comments + a.shares) / a.views) * 100).toFixed(2)} %`;
}

type AccountGroup = {
  handle: string;
  nickname: string;
  avatar: string;
  count: number;
  lastAt: string;
  followers: number | null;
  followersDelta: number | null;
  hearts: number | null;
  heartsDelta: number | null;
  videos: number | null;
  videosDelta: number | null;
};

function groupByAccount(items: SavedAnalysis[]): AccountGroup[] {
  const map = new Map<string, SavedAnalysis[]>();
  for (const a of items) {
    if (!a.handle) continue;
    const list = map.get(a.handle) ?? [];
    list.push(a);
    map.set(a.handle, list);
  }
  const groups: AccountGroup[] = [];
  for (const [handle, list] of map) {
    const sorted = [...list].sort(
      (x, y) => new Date(y.analyzedAt).getTime() - new Date(x.analyzedAt).getTime(),
    );
    const last = sorted[0];
    if (!last) continue;
    const prev = sorted[1];
    const a = last.report.author;
    const p = prev?.report.author;
    const delta = (now?: number, before?: number) =>
      typeof now === "number" && typeof before === "number" ? now - before : null;
    groups.push({
      handle,
      nickname: last.nickname,
      avatar: a?.avatar ?? "",
      count: sorted.length,
      lastAt: last.analyzedAt,
      followers: typeof a?.followers === "number" ? a.followers : null,
      followersDelta: delta(a?.followers, p?.followers),
      hearts: typeof a?.hearts === "number" ? a.hearts : null,
      heartsDelta: delta(a?.hearts, p?.hearts),
      videos: typeof a?.videoCount === "number" ? a.videoCount : null,
      videosDelta: delta(a?.videoCount, p?.videoCount),
    });
  }
  return groups.sort((x, y) => new Date(y.lastAt).getTime() - new Date(x.lastAt).getTime());
}

function DeltaBadge({ value }: { value: number | null }) {
  if (value === null) return <span className="text-[10px] text-muted-foreground">1re analyse</span>;
  if (value === 0) return <span className="text-[10px] text-muted-foreground">stable</span>;
  const up = value > 0;
  return (
    <span
      className={`text-[10px] font-semibold ${up ? "text-emerald-500" : "text-destructive"}`}
    >
      {up ? "+" : "−"}
      {Math.abs(value).toLocaleString("fr-FR")}
    </span>
  );
}

function HistoriquePage() {
  const [items, setItems] = useState<SavedAnalysis[]>([]);
  const [confirm, setConfirm] = useState(false);
  const [query, setQuery] = useState("");
  const navigate = useNavigate();

  useEffect(() => {
    setItems(loadAnalyses());
  }, []);

  const groups = useMemo(() => groupByAccount(items), [items]);
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase().replace(/^@/, "");
    if (!q) return items;
    return items.filter(
      (a) =>
        a.handle.toLowerCase().includes(q) || (a.nickname ?? "").toLowerCase().includes(q),
    );
  }, [items, query]);

  const open = (a: SavedAnalysis) => {
    setPendingAnalysis(a.id);
    void navigate({ to: "/" });
  };

  return (
    <main className="mx-auto w-full max-w-4xl px-4 py-8">
      <div className="flex flex-wrap items-center gap-3">
        <Link
          to="/"
          className="inline-flex items-center gap-2 rounded-full border border-border px-3 py-1.5 text-xs font-semibold text-muted-foreground transition hover:border-primary/50 hover:text-primary"
        >
          <ArrowLeft className="size-3.5" /> Retour à l&apos;accueil
        </Link>
        <h1 className="flex items-center gap-2 text-lg font-semibold">
          <History className="size-5 text-primary" /> Historique des analyses
        </h1>
        {items.length > 0 && (
          <Button
            size="sm"
            variant="ghost"
            className="ml-auto"
            onClick={() => {
              if (!confirm) {
                setConfirm(true);
                return;
              }
              setItems(clearAnalyses());
              setConfirm(false);
            }}
          >
            <Trash2 className="mr-2 size-3.5" />
            {confirm ? "Confirmer la suppression" : "Vider l'historique"}
          </Button>
        )}
      </div>

      <p className="mt-3 text-sm text-muted-foreground">
        {items.length === 0
          ? "Aucune analyse enregistrée pour l'instant. Lance une analyse depuis l'accueil : rien n'est généré automatiquement."
          : `${items.length} analyse${items.length > 1 ? "s" : ""} stockée${items.length > 1 ? "s" : ""} sur cet appareil — uniquement des données réellement récupérées.`}
      </p>

      {groups.length > 0 && (
        <section className="mt-6">
          <h2 className="flex items-center gap-2 text-sm font-semibold">
            <Users className="size-4 text-primary" /> Comptes analysés ({groups.length})
          </h2>
          <p className="mt-1 text-xs text-muted-foreground">
            Évolution mesurée entre les deux dernières analyses enregistrées de chaque compte.
          </p>
          <ul className="mt-3 grid gap-3 sm:grid-cols-2">
            {groups.map((g) => (
              <li key={g.handle} className="surface-card p-4">
                <div className="flex items-center gap-3">
                  {g.avatar ? (
                    <img
                      src={g.avatar}
                      alt={`Avatar de @${g.handle}`}
                      className="size-10 shrink-0 rounded-full object-cover"
                      loading="lazy"
                      decoding="async"
                    />
                  ) : (
                    <div className="size-10 shrink-0 rounded-full bg-secondary/60" />
                  )}
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold">{g.nickname || `@${g.handle}`}</p>
                    <p className="truncate text-xs text-muted-foreground">
                      @{g.handle} · {g.count} analyse{g.count > 1 ? "s" : ""} · {fmt(g.lastAt)}
                    </p>
                  </div>
                </div>
                <div className="mt-3 grid grid-cols-3 gap-2 text-center">
                  {[
                    ["Abonnés", g.followers, g.followersDelta],
                    ["J'aime", g.hearts, g.heartsDelta],
                    ["Vidéos", g.videos, g.videosDelta],
                  ].map(([label, value, d]) => (
                    <div key={label as string} className="rounded-lg bg-secondary/40 p-2">
                      <p className="text-[10px] text-muted-foreground">{label as string}</p>
                      <p className="text-sm font-semibold">{nf(value as number | null)}</p>
                      <DeltaBadge value={d as number | null} />
                    </div>
                  ))}
                </div>
                <Button
                  size="sm"
                  variant="secondary"
                  className="mt-3 w-full"
                  onClick={() => setQuery(g.handle)}
                >
                  Voir ses analyses
                </Button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {items.length > 0 && (
        <div className="mt-6 flex items-center gap-2">
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filtrer par compte (@pseudo)"
            className="h-9"
          />
          {query && (
            <Button size="sm" variant="ghost" onClick={() => setQuery("")}>
              Effacer
            </Button>
          )}
        </div>
      )}

      <ul className="mt-4 grid gap-3 sm:grid-cols-2">
        {filtered.map((a) => (
          <li key={a.id} className="surface-card overflow-hidden p-4">
            <div className="flex gap-3">
              {a.cover ? (
                <img
                  src={a.cover}
                  alt={`Miniature de @${a.handle}`}
                  className="h-24 w-[54px] shrink-0 rounded-lg object-cover"
                  loading="lazy"
                />
              ) : (
                <div className="flex h-24 w-[54px] shrink-0 items-center justify-center rounded-lg bg-secondary/60 text-[10px] text-muted-foreground">
                  Non dispo.
                </div>
              )}
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold">
                  {a.nickname || "Non disponible"}{" "}
                  <span className="text-xs">
                    {a.quality === "complete" ? "🟢" : a.quality === "partial" ? "🟡" : "🔴"}
                  </span>
                </p>
                <p className="truncate text-xs text-muted-foreground">
                  @{a.handle} · {a.kind === "video" ? "vidéo" : "compte"}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">Analysée le {fmt(a.analyzedAt)}</p>
                <p className="text-xs text-muted-foreground">
                  Publiée le {a.publishedAt ? fmt(a.publishedAt) : "Non disponible"}
                </p>
              </div>
            </div>

            <dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-1 text-xs">
              {[
                ["Vues", nf(a.views)],
                ["Likes", nf(a.likes)],
                ["Commentaires", nf(a.comments)],
                ["Partages", nf(a.shares)],
                ["Engagement (calculé)", engagement(a)],
                ["Score (calculé)", a.score === null ? "Non disponible" : `${a.score}/100`],
              ].map(([k, v]) => (
                <div key={k} className="flex justify-between gap-2">
                  <dt className="text-muted-foreground">{k}</dt>
                  <dd className="font-medium">{v}</dd>
                </div>
              ))}
            </dl>

            <Button size="sm" className="mt-3 w-full" onClick={() => open(a)}>
              Voir l&apos;analyse
            </Button>
          </li>
        ))}
      </ul>
    </main>
  );
}
