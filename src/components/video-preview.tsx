import { useEffect, useMemo, useRef, useState } from "react";
import { ExternalLink, Maximize2, Play, Video as VideoIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import type { Report } from "@/lib/report";
import {
  NO_TIME as NO_TIME_VALUE,
  PUBLISH_TZ,
  hasPublishTime,
  publishDate,
  publishTime,
  publishedAgo,
} from "@/lib/publish-time";

type Clip = {
  id: string;
  url: string;
  desc: string;
  cover: string;
  publishedAt: string;
  views: number;
  likes: number;
  comments: number;
  shares: number;
  engagement: number;
  score: number;
  duration: number | null;
  createTime: number;
};

const NA = "Non disponible";

function fmtNum(n: number | null | undefined) {
  if (n === null || n === undefined || !Number.isFinite(n) || n < 0) return NA;
  return n.toLocaleString("fr-FR");
}

function fmtDuration(d: number | null) {
  if (!d || d <= 0) return NA;
  const m = Math.floor(d / 60);
  const s = d % 60;
  return m > 0 ? `${m} min ${String(s).padStart(2, "0")}s` : `${s}s`;
}

function fmtDate(iso: string) {
  if (!iso) return NA;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return NA;
  return d.toLocaleDateString("fr-FR", { day: "2-digit", month: "long", year: "numeric" });
}

function toClips(report: Report | null): Clip[] {
  if (!report) return [];
  if (report.kind === "video" && report.video) {
    const v = report.video;
    return [
      {
        id: v.id,
        url: report.url,
        desc: v.desc,
        cover: v.cover,
        publishedAt: v.publishedAt,
        views: v.views,
        likes: v.likes,
        comments: v.comments,
        shares: v.shares,
        engagement: v.engagement,
        score: v.score,
        duration: v.duration || null,
        createTime: v.createTime ?? 0,
      },
    ];
  }
  return (report.recent ?? []).map((r) => ({
    id: r.id,
    url: r.url,
    desc: r.desc,
    cover: r.cover,
    publishedAt: r.publishedAt,
    views: r.views,
    likes: r.likes,
    comments: r.comments,
    shares: r.shares,
    engagement: r.engagement,
    score: r.score,
    duration: null,
    createTime: r.createTime ?? 0,
  }));
}

export function VideoPreview({ report }: { report: Report | null }) {
  const clips = useMemo(() => toClips(report), [report]);
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const frameRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setIndex(0);
    setPlaying(false);
  }, [report?.url, report?.fetchedAt]);

  const clip = clips[index] ?? null;

  const goFullscreen = () => {
    const el = frameRef.current;
    if (!el) return;
    if (document.fullscreenElement) void document.exitFullscreen();
    else void el.requestFullscreen?.();
  };

  return (
    <section className="rise-in mt-10 text-left">
      <h2 className="section-title mb-3">
        <VideoIcon className="size-4 text-primary" /> Aperçu de la vidéo
      </h2>

      <div className="surface-card grid gap-6 p-4 sm:p-6 lg:grid-cols-[minmax(0,300px)_1fr]">
        {/* Lecteur */}
        <div
          ref={frameRef}
          className="relative mx-auto aspect-[9/16] w-full max-w-[300px] overflow-hidden rounded-2xl border border-border/70 bg-black"
        >
          {clip && playing && clip.id ? (
            <iframe
              key={clip.id}
              title={clip.desc || "Vidéo TikTok"}
              src={`https://www.tiktok.com/embed/v2/${clip.id}`}
              className="h-full w-full"
              allow="autoplay; encrypted-media; fullscreen; picture-in-picture"
              allowFullScreen
            />
          ) : clip ? (
            <button
              type="button"
              onClick={() => setPlaying(true)}
              className="group relative h-full w-full"
              aria-label="Lire la vidéo"
            >
              {clip.cover ? (
                <img
                  src={clip.cover}
                  alt={clip.desc || "Miniature de la vidéo TikTok"}
                  loading="lazy"
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover opacity-80 transition group-hover:opacity-100"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center bg-secondary/40 text-xs text-muted-foreground">
                  Miniature {NA.toLowerCase()}
                </div>
              )}
              <span className="glow absolute left-1/2 top-1/2 flex size-16 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-primary/90 text-primary-foreground transition group-hover:scale-105">
                <Play className="size-7 fill-current" />
              </span>
            </button>
          ) : (
            <div className="flex h-full w-full flex-col items-center justify-center gap-3 px-6 text-center">
              <span className="flex size-14 items-center justify-center rounded-2xl border border-primary/40 bg-primary/10 text-primary">
                <VideoIcon className="size-7" />
              </span>
              <p className="text-sm font-semibold">Ton aperçu vidéo apparaîtra ici</p>
              <p className="text-xs text-muted-foreground">
                Colle un lien TikTok ci-dessus pour commencer l&apos;analyse.
              </p>
            </div>
          )}
        </div>

        {/* Infos */}
        <div className="space-y-4">
          {clip ? (
            <>
              <p className="line-clamp-3 text-sm">{clip.desc || "Description non disponible"}</p>
              {hasPublishTime(clip.createTime) && (
                <p className="text-xs text-muted-foreground">{publishedAgo(clip.createTime)}</p>
              )}
              <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {[
                  ["Vues", fmtNum(clip.views)],
                  ["Likes", fmtNum(clip.likes)],
                  ["Commentaires", fmtNum(clip.comments)],
                  ["Partages", fmtNum(clip.shares)],
                  ["Durée", fmtDuration(clip.duration)],
                  [
                    "Date de publication",
                    hasPublishTime(clip.createTime)
                      ? publishDate(clip.createTime)
                      : fmtDate(clip.publishedAt),
                  ],
                  ["🕐 Heure de publication", publishTime(clip.createTime)],
                  [
                    "Fuseau horaire",
                    hasPublishTime(clip.createTime) ? PUBLISH_TZ : NO_TIME_VALUE,
                  ],
                  [
                    "Engagement",
                    Number.isFinite(clip.engagement) ? `${clip.engagement.toFixed(2)} %` : NA,
                  ],
                  ["Score de potentiel", Number.isFinite(clip.score) ? `${clip.score}/100` : NA],
                ].map(([label, value]) => (
                  <div key={label} className="rounded-xl border border-border/60 bg-card/40 p-3">
                    <dt className="text-[11px] uppercase tracking-wide text-muted-foreground">
                      {label}
                    </dt>
                    <dd className="mt-1 text-sm font-semibold">{value}</dd>
                  </div>
                ))}
              </dl>

              <div className="flex flex-wrap gap-2">
                <Button type="button" size="sm" variant="secondary" onClick={goFullscreen}>
                  <Maximize2 className="size-4" /> Plein écran
                </Button>
                <a
                  href={clip.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 rounded-md border border-border px-3 py-1.5 text-sm transition hover:border-primary/50 hover:text-primary"
                >
                  <ExternalLink className="size-4" /> Ouvrir sur TikTok
                </a>
              </div>

              {clips.length > 1 && (
                <div className="flex gap-2 overflow-x-auto pb-1">
                  {clips.map((c, i) => (
                    <button
                      key={c.id || i}
                      type="button"
                      onClick={() => {
                        setIndex(i);
                        setPlaying(false);
                      }}
                      className={`h-20 w-12 shrink-0 overflow-hidden rounded-md border ${
                        i === index ? "border-primary" : "border-border/60 opacity-70"
                      }`}
                      aria-label={`Vidéo ${i + 1}`}
                    >
                      {c.cover ? (
                        <img
                          src={c.cover}
                          alt=""
                          referrerPolicy="no-referrer"
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <span className="flex h-full w-full items-center justify-center bg-secondary/50 text-[10px]">
                          {i + 1}
                        </span>
                      )}
                    </button>
                  ))}
                </div>
              )}

              <p className="text-[11px] text-muted-foreground">
                Lecture assurée par le lecteur officiel TikTok (progression, volume et plein écran
                intégrés). Les données affichées proviennent uniquement des informations publiques
                récupérées.
              </p>
            </>
          ) : (
            <div className="flex h-full flex-col justify-center gap-2 text-sm text-muted-foreground">
              <p className="font-medium text-foreground">Aucune vidéo analysée pour le moment</p>
              <p>
                Les vues, likes, commentaires, partages, durée, date de publication, engagement et
                score de potentiel s&apos;afficheront ici après une analyse. Toute donnée absente
                sera indiquée « {NA} ».
              </p>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
