import { notifyLocalChange } from "@/lib/cloud-sync";
import type { Report } from "@/lib/report";

const KEY = "viralscan:watchlist";
const MAX = 12;

/** Un compte surveillé en continu, avec son dernier relevé connu. */
export type WatchedAccount = {
  handle: string;
  nickname: string;
  avatar: string;
  niche: string;
  followers: number;
  hearts: number;
  videoCount: number;
  avgViews: number;
  avgEngagement: number;
  checkedAt: string;
  /** Relevé précédent, pour afficher les variations. */
  previous?:
    | {
        followers: number;
        hearts: number;
        videoCount: number;
        avgViews: number;
        avgEngagement: number;
        checkedAt: string;
      }
    | undefined;
};

function read(): WatchedAccount[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(KEY);
    const list = raw ? (JSON.parse(raw) as WatchedAccount[]) : [];
    return Array.isArray(list) ? list.filter((a) => a && a.handle) : [];
  } catch {
    return [];
  }
}

function write(list: WatchedAccount[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(list.slice(0, MAX)));
  } catch {
    /* ignore */
  }
  notifyLocalChange();
}

export function loadWatchlist(): WatchedAccount[] {
  return read();
}

export function removeWatched(handle: string): WatchedAccount[] {
  const next = read().filter((a) => a.handle !== handle);
  write(next);
  return next;
}

/** Construit un relevé à partir d'un rapport d'analyse. */
export function watchedFrom(report: Report): WatchedAccount | null {
  const handle = report.author?.uniqueId;
  if (!handle) return null;
  const recent = (report.recent ?? []).filter((v) => v.views > 0);
  const avgViews = recent.length
    ? Math.round(recent.reduce((s, v) => s + v.views, 0) / recent.length)
    : 0;
  const avgEngagement = recent.length
    ? Number((recent.reduce((s, v) => s + v.engagement, 0) / recent.length).toFixed(2))
    : 0;
  return {
    handle,
    nickname: report.author.nickname || handle,
    avatar: report.author.avatar ?? "",
    niche: report.niche?.name ?? "",
    followers: report.author.followers,
    hearts: report.author.hearts,
    videoCount: report.author.videoCount,
    avgViews,
    avgEngagement,
    checkedAt: report.fetchedAt,
  };
}

/** Ajoute ou met à jour un compte surveillé en conservant le relevé précédent. */
export function upsertWatched(report: Report): WatchedAccount[] {
  const next = watchedFrom(report);
  if (!next) return read();
  const list = read();
  const old = list.find((a) => a.handle === next.handle);
  if (old) {
    const changed =
      old.followers !== next.followers ||
      old.hearts !== next.hearts ||
      old.videoCount !== next.videoCount;
    next.previous = changed
      ? {
          followers: old.followers,
          hearts: old.hearts,
          videoCount: old.videoCount,
          avgViews: old.avgViews,
          avgEngagement: old.avgEngagement,
          checkedAt: old.checkedAt,
        }
      : old.previous;
  }
  const merged = [next, ...list.filter((a) => a.handle !== next.handle)];
  write(merged);
  return merged;
}

export type WatchDelta = {
  followers: number;
  hearts: number;
  videoCount: number;
  avgViews: number;
  avgEngagement: number;
  since: string;
} | null;

export function deltaOf(a: WatchedAccount): WatchDelta {
  if (!a.previous) return null;
  return {
    followers: a.followers - a.previous.followers,
    hearts: a.hearts - a.previous.hearts,
    videoCount: a.videoCount - a.previous.videoCount,
    avgViews: a.avgViews - a.previous.avgViews,
    avgEngagement: Number((a.avgEngagement - a.previous.avgEngagement).toFixed(2)),
    since: a.previous.checkedAt,
  };
}

/** Normalise une saisie (@pseudo, URL, pseudo) en URL de profil TikTok. */
export function profileUrlOf(input: string): string | null {
  const raw = input.trim();
  if (!raw) return null;
  if (/^https?:\/\//i.test(raw)) return raw;
  const handle = raw.replace(/^@/, "").split(/[/?\s]/)[0];
  if (!handle) return null;
  return `https://www.tiktok.com/@${handle}`;
}
