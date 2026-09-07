import { notifyLocalChange } from "@/lib/cloud-sync";
import type { Report } from "./report";

export type AlertKind =
  | "followers-up"
  | "followers-down"
  | "hearts-up"
  | "engagement-down"
  | "engagement-up"
  | "hashtag-new"
  | "hashtag-up"
  | "niche";

export const alertKindLabel: Record<AlertKind, string> = {
  "followers-up": "Pic d'abonnés",
  "followers-down": "Perte d'abonnés",
  "hearts-up": "Pic de J'aime",
  "engagement-down": "Chute d'engagement",
  "engagement-up": "Hausse d'engagement",
  "hashtag-new": "Nouveau hashtag",
  "hashtag-up": "Hashtag en accélération",
  niche: "Changement de niche",
};

/** Post identifié comme déclencheur probable d'une alerte. */
export type AlertEvidence = {
  id: string;
  desc: string;
  cover: string;
  url: string;
  views: number;
  likes: number;
  engagement: number;
  deltaViews: number;
  deltaLikes: number;
  isNew: boolean;
  hashtags: string[];
  share: number; // part du changement attribuée à ce post (%)
  why: string;
};

export type Alert = {
  id: string;
  handle: string;
  kind: AlertKind;
  /** Probabilité que l'événement soit réel et significatif (0-100). */
  score: number;
  level: "good" | "warn" | "info";
  title: string;
  detail: string;
  causes: string[];
  /** Posts précis qui ont le plus probablement déclenché le changement. */
  evidence?: AlertEvidence[];
  /** Hashtags portés par ces posts. */
  triggerTags?: string[];
  /** Métriques comparées avant / après pour cette alerte. */
  metrics?: AlertMetric[];
  /** Date du relevé de référence (avant). */
  since?: string;
  at: string;
};

/** Une métrique comparée entre le relevé précédent et le relevé actuel. */
export type AlertMetric = {
  label: string;
  before: number;
  after: number;
  unit?: "number" | "percent";
};


type MarkVideo = {
  id: string;
  desc: string;
  cover: string;
  url: string;
  views: number;
  likes: number;
  engagement: number;
  hashtags: string[];
  createTime: number;
};

export type Mark = {
  handle: string;
  at: string;
  followers: number;
  hearts: number;
  videoCount: number;
  avgViews: number;
  avgEngagement: number;
  niche: string;
  hashtags: { tag: string; avgViews: number; count: number }[];
  videos: MarkVideo[];
};

const KEY = "viralscan:marks";
const ALERTS_KEY = "viralscan:alerts";
const MAX_ALERTS = 40;

function readJson<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeJson(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* ignore */
  }
}

export function loadAlerts(handle?: string): Alert[] {
  const all = readJson<Record<string, Alert[]>>(ALERTS_KEY, {});
  if (!handle) return Object.values(all).flat().sort((a, b) => b.at.localeCompare(a.at));
  return all[handle] ?? [];
}

export function clearAlerts(handle: string) {
  const all = readJson<Record<string, Alert[]>>(ALERTS_KEY, {});
  delete all[handle];
  writeJson(ALERTS_KEY, all);
  notifyLocalChange();
}

export function loadMarks(): Record<string, Mark> {
  return readJson<Record<string, Mark>>(KEY, {});
}

export function saveMarks(marks: Record<string, Mark>) {
  writeJson(KEY, marks);
  notifyLocalChange();
}

export function saveAlertsMap(map: Record<string, Alert[]>) {
  const trimmed: Record<string, Alert[]> = {};
  for (const [handle, list] of Object.entries(map)) {
    trimmed[handle] = list.slice(0, MAX_ALERTS);
  }
  writeJson(ALERTS_KEY, trimmed);
  notifyLocalChange();
}


function markOf(report: Report): Mark | null {
  if (!report.author?.uniqueId) return null;
  const recent = report.recent ?? [];
  const avgViews = recent.length
    ? Math.round(recent.reduce((s, v) => s + v.views, 0) / recent.length)
    : 0;
  const avgEngagement = recent.length
    ? Number((recent.reduce((s, v) => s + v.engagement, 0) / recent.length).toFixed(2))
    : 0;
  return {
    handle: report.author.uniqueId,
    at: report.fetchedAt,
    followers: report.author.followers,
    hearts: report.author.hearts,
    videoCount: report.author.videoCount,
    avgViews,
    avgEngagement,
    niche: report.niche?.name ?? "",
    hashtags: (report.hashtagStats ?? []).map((h) => ({
      tag: h.tag,
      avgViews: h.avgViews,
      count: h.count,
    })),
    videos: recent.map((v) => ({
      id: v.id,
      desc: v.desc,
      cover: v.cover,
      url: v.url,
      views: v.views,
      likes: v.likes,
      engagement: v.engagement,
      hashtags: v.hashtags,
      createTime: v.createTime,
    })),
  };
}

function clamp(n: number) {
  return Math.max(5, Math.min(99, Math.round(n)));
}

function fmt(n: number) {
  return n.toLocaleString("fr-FR");
}

type Driver = AlertEvidence & { engagementDelta: number };

/** Compare les vidéos du relevé précédent aux actuelles pour trouver les posts moteurs. */
function computeDrivers(prev: Mark, mark: Mark): Driver[] {
  const before = new Map((prev.videos ?? []).map((v) => [v.id, v]));
  const drivers: Driver[] = mark.videos.map((v) => {
    const b = before.get(v.id);
    const isNew = !b;
    return {
      id: v.id,
      desc: v.desc,
      cover: v.cover,
      url: v.url,
      views: v.views,
      likes: v.likes,
      engagement: v.engagement,
      deltaViews: b ? v.views - b.views : v.views,
      deltaLikes: b ? v.likes - b.likes : v.likes,
      engagementDelta: b ? Number((v.engagement - b.engagement).toFixed(2)) : 0,
      isNew,
      hashtags: v.hashtags,
      share: 0,
      why: "",
    };
  });
  return drivers;
}

function topBy(
  drivers: Driver[],
  metric: "deltaViews" | "deltaLikes",
  direction: 1 | -1 = 1,
  limit = 3,
): AlertEvidence[] {
  const filtered = drivers.filter((d) => (direction === 1 ? d[metric] > 0 : d[metric] < 0));
  const total = filtered.reduce((s, d) => s + Math.abs(d[metric]), 0);
  return filtered
    .sort((a, b) => Math.abs(b[metric]) - Math.abs(a[metric]))
    .slice(0, limit)
    .map((d) => {
      const share = total > 0 ? Math.round((Math.abs(d[metric]) / total) * 100) : 0;
      const label = metric === "deltaViews" ? "vues" : "J'aime";
      const gained = `${d[metric] > 0 ? "+" : ""}${fmt(d[metric])} ${label}`;
      return {
        ...d,
        share,
        why: d.isNew
          ? `Nouvelle vidéo : ${fmt(d.views)} vues déjà, ${share}% du mouvement.`
          : `${gained} depuis le dernier relevé (${share}% du mouvement).`,
      };
    });
}

function tagsOf(evidence: AlertEvidence[]): string[] {
  const counts = new Map<string, number>();
  for (const e of evidence) for (const t of e.hashtags) counts.set(t, (counts.get(t) ?? 0) + 1);
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([t]) => t);
}

function evidenceCause(evidence: AlertEvidence[]): string[] {
  if (evidence.length === 0) return [];
  const top = evidence[0]!;
  const title = top.desc ? `« ${top.desc.slice(0, 70)} »` : "une vidéo sans description";
  const tags = tagsOf(evidence);
  const out = [
    `Post moteur : ${title} — ${top.why}`,
  ];
  if (evidence.length > 1) {
    out.push(
      `Autres posts impliqués : ${evidence
        .slice(1)
        .map((e) => (e.desc ? `« ${e.desc.slice(0, 40)}… » (${e.share}%)` : `vidéo ${e.id.slice(-4)} (${e.share}%)`))
        .join(", ")}.`,
    );
  }
  if (tags.length) out.push(`Hashtags portés par ces posts : ${tags.join(" ")}.`);
  return out;
}

/** Métriques du compte comparées entre les deux relevés. */
function baseMetrics(prev: Mark, mark: Mark): AlertMetric[] {
  return [
    { label: "Abonnés", before: prev.followers, after: mark.followers },
    { label: "J'aime cumulés", before: prev.hearts, after: mark.hearts },
    { label: "Vidéos publiées", before: prev.videoCount, after: mark.videoCount },
    { label: "Vues moyennes", before: prev.avgViews, after: mark.avgViews },
    {
      label: "Engagement moyen",
      before: prev.avgEngagement,
      after: mark.avgEngagement,
      unit: "percent",
    },
  ];
}

/** Métriques spécifiques à un hashtag. */
function tagMetrics(
  tag: { tag: string; avgViews: number; count: number },
  before?: { avgViews: number; count: number },
): AlertMetric[] {
  return [
    { label: `Vues moy. ${tag.tag}`, before: before?.avgViews ?? 0, after: tag.avgViews },
    { label: `Vidéos avec ${tag.tag}`, before: before?.count ?? 0, after: tag.count },
  ];
}

/** Vidéos qui utilisent un hashtag donné, triées par vues. */
function videosWithTag(mark: Mark, tag: string, limit = 3): AlertEvidence[] {
  const lower = tag.toLowerCase();
  return mark.videos
    .filter((v) => v.hashtags.some((h) => h.toLowerCase() === lower))
    .sort((a, b) => b.views - a.views)
    .slice(0, limit)
    .map((v) => ({
      id: v.id,
      desc: v.desc,
      cover: v.cover,
      url: v.url,
      views: v.views,
      likes: v.likes,
      engagement: v.engagement,
      deltaViews: 0,
      deltaLikes: 0,
      isNew: false,
      hashtags: v.hashtags,
      share: 0,
      why: `${fmt(v.views)} vues avec ${tag} (engagement ${v.engagement}%).`,
    }));
}

/**
 * Compare le rapport courant au dernier repère enregistré pour ce compte,
 * produit des alertes (pics, chutes, nouveaux hashtags, changement de niche)
 * avec les posts précis qui les ont déclenchées, puis met à jour le repère.
 */
export function detectAlerts(report: Report): Alert[] {
  const mark = markOf(report);
  if (!mark) return [];
  const marks = readJson<Record<string, Mark>>(KEY, {});
  const prev = marks[mark.handle];
  writeJson(KEY, { ...marks, [mark.handle]: mark });
  if (!prev) return [];

  const hours = Math.max(
    0.25,
    (new Date(mark.at).getTime() - new Date(prev.at).getTime()) / 3_600_000,
  );
  if (hours < 0.25) return loadAlerts(mark.handle);

  const fresh: Alert[] = [];
  const stamp = mark.at;
  const newVideos = Math.max(0, mark.videoCount - prev.videoCount);
  const recentCount = report.recent?.length ?? 0;
  const drivers = computeDrivers(prev, mark);
  const viewGainers = topBy(drivers, "deltaViews", 1);
  const likeGainers = topBy(drivers, "deltaLikes", 1);
  const freshPosts = drivers.filter((d) => d.isNew);
  const weakPosts = drivers
    .filter((d) => d.engagement > 0 && d.engagement < prev.avgEngagement * 0.8)
    .sort((a, b) => a.engagement - b.engagement)
    .slice(0, 3)
    .map((d) => ({
      ...d,
      why: `Engagement ${d.engagement}% vs ${prev.avgEngagement}% de moyenne avant : c'est ce post qui tire la moyenne vers le bas.`,
    }));

  // Abonnés
  const dFollowers = mark.followers - prev.followers;
  const followerRate = dFollowers / hours;
  if (dFollowers > 0 && (followerRate >= Math.max(5, prev.followers * 0.002) || dFollowers >= 200)) {
    const ev = viewGainers.length ? viewGainers : freshPosts.slice(0, 2);
    fresh.push({
      id: `${stamp}-followers-up`,
      handle: mark.handle,
      kind: "followers-up",
      score: clamp(45 + (Math.abs(dFollowers) / Math.max(1, prev.followers * 0.01)) * 20 + (ev.length ? 15 : 0)),
      level: "good",
      title: `Pic d'abonnés : +${fmt(dFollowers)}`,
      detail: `Environ +${fmt(Math.round(followerRate))} abonnés/h depuis le dernier relevé.`,
      causes: [
        ...evidenceCause(ev),
        newVideos > 0
          ? `${newVideos} nouvelle(s) vidéo(s) publiée(s) sur la période.`
          : "Aucune nouvelle vidéo : une vidéo déjà en ligne est repartie dans le fil Pour Toi.",
        mark.avgViews > prev.avgViews
          ? `Vues moyennes en hausse (${fmt(prev.avgViews)} → ${fmt(mark.avgViews)}).`
          : "Vues stables : la hausse vient surtout de la conversion vues → abonnés.",
      ],
      evidence: ev,
      triggerTags: tagsOf(ev),
      metrics: baseMetrics(prev, mark),
      since: prev.at,
      at: stamp,
    });
  }
  if (dFollowers < 0 && Math.abs(dFollowers) >= Math.max(10, prev.followers * 0.002)) {
    const ev = weakPosts.length ? weakPosts : freshPosts.slice(0, 2);
    fresh.push({
      id: `${stamp}-followers-down`,
      handle: mark.handle,
      kind: "followers-down",
      score: clamp(40 + (Math.abs(dFollowers) / Math.max(1, prev.followers * 0.01)) * 20),
      level: "warn",
      title: `Perte d'abonnés : ${fmt(dFollowers)}`,
      detail: "Le compte a perdu des abonnés depuis le dernier relevé.",
      causes: [
        ...evidenceCause(ev),
        "Contenu récent hors de la ligne éditoriale habituelle, ou nettoyage de comptes inactifs par TikTok.",
      ],
      evidence: ev,
      triggerTags: tagsOf(ev),
      metrics: baseMetrics(prev, mark),
      since: prev.at,
      at: stamp,
    });
  }

  // J'aime
  const dHearts = mark.hearts - prev.hearts;
  if (dHearts > 0 && dHearts / hours >= Math.max(50, prev.hearts * 0.002)) {
    const ev = likeGainers.length ? likeGainers : viewGainers;
    fresh.push({
      id: `${stamp}-hearts-up`,
      handle: mark.handle,
      kind: "hearts-up",
      score: clamp(45 + (dHearts / Math.max(1, prev.hearts * 0.01)) * 20 + (ev.length ? 10 : 0)),
      level: "good",
      title: `Pic de J'aime : +${fmt(dHearts)}`,
      detail: `+${fmt(Math.round(dHearts / hours))} J'aime/h en moyenne.`,
      causes: [
        ...evidenceCause(ev),
        `Engagement moyen actuel : ${mark.avgEngagement}%.`,
      ],
      evidence: ev,
      triggerTags: tagsOf(ev),
      metrics: baseMetrics(prev, mark),
      since: prev.at,
      at: stamp,
    });
  }

  // Engagement
  if (prev.avgEngagement > 0 && mark.avgEngagement > 0) {
    const change = ((mark.avgEngagement - prev.avgEngagement) / prev.avgEngagement) * 100;
    if (change <= -20) {
      const ev = weakPosts;
      fresh.push({
        id: `${stamp}-engagement-down`,
        handle: mark.handle,
        kind: "engagement-down",
        score: clamp(40 + Math.abs(change) + recentCount * 3),
        level: "warn",
        title: `Chute d'engagement : ${change.toFixed(0)}%`,
        detail: `Taux moyen passé de ${prev.avgEngagement}% à ${mark.avgEngagement}%.`,
        causes: [
          ...evidenceCause(ev),
          "Ces posts touchent une audience froide : plus de vues, moins d'interactions.",
          newVideos === 0
            ? "Pas de nouvelle publication : les vidéos anciennes s'essoufflent."
            : "Format ou durée différents des vidéos qui marchaient.",
        ],
        evidence: ev,
        triggerTags: tagsOf(ev),
        metrics: baseMetrics(prev, mark),
        since: prev.at,
        at: stamp,
      });
    } else if (change >= 25) {
      const ev = drivers
        .filter((d) => d.engagement > prev.avgEngagement)
        .sort((a, b) => b.engagement - a.engagement)
        .slice(0, 3)
        .map((d) => ({
          ...d,
          why: `Engagement ${d.engagement}% (moyenne avant : ${prev.avgEngagement}%).`,
        }));
      fresh.push({
        id: `${stamp}-engagement-up`,
        handle: mark.handle,
        kind: "engagement-up",
        score: clamp(40 + change + recentCount * 3),
        level: "good",
        title: `Engagement en hausse : +${change.toFixed(0)}%`,
        detail: `Taux moyen passé de ${prev.avgEngagement}% à ${mark.avgEngagement}%.`,
        causes: [
          ...evidenceCause(ev),
          "Bon signal : reproduis ce format sur tes prochaines vidéos.",
        ],
        evidence: ev,
        triggerTags: tagsOf(ev),
        metrics: baseMetrics(prev, mark),
        since: prev.at,
        at: stamp,
      });
    }
  }

  // Hashtags
  const prevTags = new Map(prev.hashtags.map((h) => [h.tag, h]));
  for (const tag of mark.hashtags) {
    const before = prevTags.get(tag.tag);
    if (!before && tag.avgViews >= mark.avgViews * 1.2 && tag.count >= 2) {
      const ev = videosWithTag(mark, tag.tag);
      fresh.push({
        id: `${stamp}-tag-new-${tag.tag}`,
        handle: mark.handle,
        kind: "hashtag-new",
        score: clamp(35 + tag.count * 12 + (tag.avgViews / Math.max(1, mark.avgViews)) * 15),
        level: "info",
        title: `Nouveau hashtag qui décolle : ${tag.tag}`,
        detail: `${fmt(tag.avgViews)} vues en moyenne sur ${tag.count} vidéos, au-dessus de ta moyenne (${fmt(mark.avgViews)}).`,
        causes: [
          ev.length
            ? `Posts concernés : ${ev.map((e) => (e.desc ? `« ${e.desc.slice(0, 40)}… »` : `vidéo ${e.id.slice(-4)}`)).join(", ")}.`
            : "Tag repéré sur tes vidéos récentes.",
          "Ce tag t'expose à une audience adjacente encore peu saturée.",
          "À réutiliser sur tes 3 prochaines vidéos pour confirmer la tendance.",
        ],
        evidence: ev,
        triggerTags: [tag.tag],
        metrics: [...tagMetrics(tag, before), ...baseMetrics(prev, mark)],
        since: prev.at,
        at: stamp,
      });
    } else if (before && before.avgViews > 0) {
      const lift = ((tag.avgViews - before.avgViews) / before.avgViews) * 100;
      if (lift >= 40) {
        const ev = videosWithTag(mark, tag.tag);
        fresh.push({
          id: `${stamp}-tag-up-${tag.tag}`,
          handle: mark.handle,
          kind: "hashtag-up",
          score: clamp(35 + lift / 2 + tag.count * 8),
          level: "info",
          title: `${tag.tag} accélère (+${lift.toFixed(0)}%)`,
          detail: `Moyenne passée de ${fmt(before.avgViews)} à ${fmt(tag.avgViews)} vues.`,
          causes: [
            ev.length
              ? `Tirée par ${ev.map((e) => (e.desc ? `« ${e.desc.slice(0, 40)}… »` : `vidéo ${e.id.slice(-4)}`)).join(", ")}.`
              : "Sujet porteur en ce moment sur ce hashtag.",
            "Garde-le tant que la hausse dure.",
          ],
          evidence: ev,
          triggerTags: [tag.tag],
          metrics: [...tagMetrics(tag, before), ...baseMetrics(prev, mark)],
          since: prev.at,
          at: stamp,
        });
      }
    }
  }

  // Niche
  if (prev.niche && mark.niche && prev.niche !== mark.niche) {
    const ev = freshPosts.slice(0, 3).length ? freshPosts.slice(0, 3) : drivers.slice(0, 2);
    fresh.push({
      id: `${stamp}-niche`,
      handle: mark.handle,
      kind: "niche",
      score: clamp(50 + (report.niche?.confidence ?? 0) / 2),
      level: "warn",
      title: `Changement de niche : ${prev.niche} → ${mark.niche}`,
      detail: "Le contenu récent est classé dans une autre catégorie qu'avant.",
      causes: [
        ev.length
          ? `Posts qui ont fait basculer la détection : ${ev.map((e) => (e.desc ? `« ${e.desc.slice(0, 45)}… »` : `vidéo ${e.id.slice(-4)}`)).join(", ")}.`
          : "Tes dernières vidéos abordent un autre sujet.",
        "L'algo doit retester une nouvelle audience : attends-toi à des vues instables pendant 5 à 10 vidéos.",
      ],
      evidence: ev,
      triggerTags: tagsOf(ev),
      metrics: baseMetrics(prev, mark),
      since: prev.at,
      at: stamp,
    });
  }

  if (fresh.length === 0) return loadAlerts(mark.handle);

  const all = readJson<Record<string, Alert[]>>(ALERTS_KEY, {});
  const existing = all[mark.handle] ?? [];
  const seen = new Set(existing.map((a) => a.id));
  const merged = [...fresh.filter((a) => !seen.has(a.id)), ...existing].slice(0, MAX_ALERTS);
  writeJson(ALERTS_KEY, { ...all, [mark.handle]: merged });
  return merged;
}
