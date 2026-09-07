import { notifyLocalChange } from "@/lib/cloud-sync";
import type { Report } from "@/lib/report";

const KEY = "viralscan:analyses";
const MAX = 12;

export type SavedAnalysis = {
  id: string;
  url: string;
  kind: "video" | "profile";
  handle: string;
  nickname: string;
  cover: string;
  analyzedAt: string;
  publishedAt: string;
  views: number | null;
  likes: number | null;
  comments: number | null;
  shares: number | null;
  score: number | null;
  quality: "complete" | "partial" | "insufficient";
  report: Report;
};

function summarize(report: Report): SavedAnalysis {
  const v = report.video;
  const first = report.recent?.[0];
  return {
    id: `${report.url}#${report.fetchedAt}`,
    url: report.url,
    kind: report.kind,
    handle: report.author.uniqueId,
    nickname: report.author.nickname,
    cover: v?.cover ?? first?.cover ?? report.author.avatar ?? "",
    analyzedAt: report.fetchedAt,
    publishedAt: v?.publishedAt ?? first?.publishedAt ?? "",
    views: v ? v.views : (report.quality.aggregates?.views.avg ?? null),
    likes: v ? v.likes : (report.quality.aggregates?.likes ?? null),
    comments: v ? v.comments : (report.quality.aggregates?.comments ?? null),
    shares: v ? v.shares : (report.quality.aggregates?.shares ?? null),
    score: v ? v.score : null,
    quality: report.quality.completeness.level,
    report,
  };
}

export function loadAnalyses(): SavedAnalysis[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(KEY);
    const list = raw ? (JSON.parse(raw) as SavedAnalysis[]) : [];
    return list.filter((a) => a && a.report && a.report.quality);
  } catch {
    return [];
  }
}

export function saveAnalysis(report: Report): SavedAnalysis[] {
  if (typeof window === "undefined") return [];
  const entry = summarize(report);
  const next = [entry, ...loadAnalyses().filter((a) => a.url !== entry.url)].slice(0, MAX);
  try {
    window.localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    /* stockage plein */
  }
  notifyLocalChange();
  return next;
}

export function setAnalyses(list: SavedAnalysis[]): SavedAnalysis[] {
  if (typeof window === "undefined") return [];
  const next = list.slice(0, MAX);
  try {
    window.localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    /* stockage plein */
  }
  notifyLocalChange();
  return next;
}

export function clearAnalyses(): SavedAnalysis[] {
  if (typeof window !== "undefined") window.localStorage.removeItem(KEY);
  notifyLocalChange();
  return [];
}

