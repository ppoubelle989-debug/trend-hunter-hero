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
  at: string;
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
  };
}

function clamp(n: number) {
  return Math.max(5, Math.min(99, Math.round(n)));
}

function fmt(n: number) {
  return n.toLocaleString("fr-FR");
}

/**
 * Compare le rapport courant au dernier repère enregistré pour ce compte,
 * produit des alertes (pics, chutes, nouveaux hashtags, changement de niche)
 * puis met à jour le repère.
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

  // Abonnés
  const dFollowers = mark.followers - prev.followers;
  const followerRate = dFollowers / hours;
  if (dFollowers > 0 && (followerRate >= Math.max(5, prev.followers * 0.002) || dFollowers >= 200)) {
    fresh.push({
      id: `${stamp}-followers-up`,
      handle: mark.handle,
      kind: "followers-up",
      score: clamp(45 + Math.abs(dFollowers) / Math.max(1, prev.followers * 0.01) * 20 + (newVideos > 0 ? 15 : 0)),
      level: "good",
      title: `Pic d'abonnés : +${fmt(dFollowers)}`,
      detail: `Environ +${fmt(Math.round(followerRate))} abonnés/h depuis le dernier relevé.`,
      causes: [
        newVideos > 0
          ? `${newVideos} nouvelle(s) vidéo(s) publiée(s) : l'une d'elles est probablement poussée par l'algo.`
          : "Aucune nouvelle vidéo : une vidéo ancienne est repartie dans le fil Pour Toi.",
        mark.avgViews > prev.avgViews
          ? `Vues moyennes en hausse (${fmt(prev.avgViews)} → ${fmt(mark.avgViews)}).`
          : "Les vues restent stables : la hausse vient surtout du taux de conversion vues → abonnés.",
      ],
      at: stamp,
    });
  }
  if (dFollowers < 0 && Math.abs(dFollowers) >= Math.max(10, prev.followers * 0.002)) {
    fresh.push({
      id: `${stamp}-followers-down`,
      handle: mark.handle,
      kind: "followers-down",
      score: clamp(40 + Math.abs(dFollowers) / Math.max(1, prev.followers * 0.01) * 20),
      level: "warn",
      title: `Perte d'abonnés : ${fmt(dFollowers)}`,
      detail: "Le compte a perdu des abonnés depuis le dernier relevé.",
      causes: [
        "Contenu récent hors de la ligne éditoriale habituelle (les abonnés ne reconnaissent plus le compte).",
        "Nettoyage de comptes inactifs par TikTok.",
      ],
      at: stamp,
    });
  }

  // J'aime
  const dHearts = mark.hearts - prev.hearts;
  if (dHearts > 0 && dHearts / hours >= Math.max(50, prev.hearts * 0.002)) {
    fresh.push({
      id: `${stamp}-hearts-up`,
      handle: mark.handle,
      kind: "hearts-up",
      score: clamp(45 + dHearts / Math.max(1, prev.hearts * 0.01) * 20 + (newVideos > 0 ? 10 : 0)),
      level: "good",
      title: `Pic de J'aime : +${fmt(dHearts)}`,
      detail: `+${fmt(Math.round(dHearts / hours))} J'aime/h en moyenne.`,
      causes: [
        newVideos > 0
          ? "Une vidéo récente accroche fort dès les premières secondes."
          : "Une vidéo du catalogue est relancée par l'algorithme.",
        `Engagement moyen actuel : ${mark.avgEngagement}%.`,
      ],
      at: stamp,
    });
  }

  // Engagement
  if (prev.avgEngagement > 0 && mark.avgEngagement > 0) {
    const change = ((mark.avgEngagement - prev.avgEngagement) / prev.avgEngagement) * 100;
    if (change <= -20) {
      fresh.push({
        id: `${stamp}-engagement-down`,
      handle: mark.handle,
      kind: "engagement-down",
      score: clamp(40 + Math.abs(change) + recentCount * 3),
        level: "warn",
        title: `Chute d'engagement : ${change.toFixed(0)}%`,
        detail: `Taux moyen passé de ${prev.avgEngagement}% à ${mark.avgEngagement}%.`,
        causes: [
          "Les dernières vidéos touchent une audience froide (plus de vues, moins d'interactions).",
          "Accroche moins forte : la rétention chute avant l'appel à l'action.",
          newVideos === 0
            ? "Pas de nouvelle publication : les vidéos anciennes s'essoufflent."
            : "Format ou durée différents des vidéos qui marchaient.",
        ],
        at: stamp,
      });
    } else if (change >= 25) {
      fresh.push({
        id: `${stamp}-engagement-up`,
      handle: mark.handle,
      kind: "engagement-up",
      score: clamp(40 + change + recentCount * 3),
        level: "good",
        title: `Engagement en hausse : +${change.toFixed(0)}%`,
        detail: `Taux moyen passé de ${prev.avgEngagement}% à ${mark.avgEngagement}%.`,
        causes: [
          "Les dernières vidéos parlent mieux à ton audience cible.",
          "Bon signal pour publier davantage sur le même format.",
        ],
        at: stamp,
      });
    }
  }

  // Hashtags
  const prevTags = new Map(prev.hashtags.map((h) => [h.tag, h]));
  for (const tag of mark.hashtags) {
    const before = prevTags.get(tag.tag);
    if (!before && tag.avgViews >= mark.avgViews * 1.2 && tag.count >= 2) {
      fresh.push({
        id: `${stamp}-tag-new-${tag.tag}`,
      handle: mark.handle,
      kind: "hashtag-new",
      score: clamp(35 + tag.count * 12 + (tag.avgViews / Math.max(1, mark.avgViews)) * 15),
        level: "info",
        title: `Nouveau hashtag qui décolle : ${tag.tag}`,
        detail: `${fmt(tag.avgViews)} vues en moyenne sur ${tag.count} vidéos, au-dessus de ta moyenne (${fmt(mark.avgViews)}).`,
        causes: [
          "Ce tag t'expose à une audience adjacente encore peu saturée.",
          "À réutiliser sur tes 3 prochaines vidéos pour confirmer la tendance.",
        ],
        at: stamp,
      });
    } else if (before && before.avgViews > 0) {
      const lift = ((tag.avgViews - before.avgViews) / before.avgViews) * 100;
      if (lift >= 40) {
        fresh.push({
          id: `${stamp}-tag-up-${tag.tag}`,
      handle: mark.handle,
      kind: "hashtag-up",
      score: clamp(35 + lift / 2 + tag.count * 8),
          level: "info",
          title: `${tag.tag} accélère (+${lift.toFixed(0)}%)`,
          detail: `Moyenne passée de ${fmt(before.avgViews)} à ${fmt(tag.avgViews)} vues.`,
          causes: ["Sujet porteur en ce moment sur ce hashtag.", "Garde-le tant que la hausse dure."],
          at: stamp,
        });
      }
    }
  }

  // Niche
  if (prev.niche && mark.niche && prev.niche !== mark.niche) {
    fresh.push({
      id: `${stamp}-niche`,
      handle: mark.handle,
      kind: "niche",
      score: clamp(50 + (report.niche?.confidence ?? 0) / 2),
      level: "warn",
      title: `Changement de niche : ${prev.niche} → ${mark.niche}`,
      detail: "Le contenu récent est classé dans une autre catégorie qu'avant.",
      causes: [
        "Tes dernières vidéos abordent un autre sujet : l'algo doit retester une nouvelle audience.",
        "Attends-toi à des vues instables pendant 5 à 10 vidéos.",
      ],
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
