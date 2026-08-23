// Traçabilité des données : provenance, fraîcheur, complétude et agrégats.
// Toutes les valeurs viennent des données réellement récupérées : aucune valeur fictive.

import type { ScrapedAuthor } from "./tiktok.types";

export type Provenance = "REAL" | "CALCULATED" | "AI" | "UNAVAILABLE";
export type SourceState = "ok" | "partial" | "down";

export type Fact = {
  key: string;
  label: string;
  display: string;
  provenance: Provenance;
  source: string;
  fetchedAt: string;
  raw: string;
  method?: string;
};

export type Aggregates = {
  sample: number;
  views: { avg: number; median: number; best: number; worst: number };
  likes: number;
  comments: number;
  shares: number;
  engagement: number;
};

export type QualityBlock = {
  source: { state: SourceState; label: string; endpoint: string; note: string };
  fetchedAt: string;
  completeness: {
    level: "complete" | "partial" | "insufficient";
    available: number;
    total: number;
    label: string;
    missing: string[];
  };
  aggregates?: Aggregates | undefined;
  comparison?:
    | { above: boolean; videoViews: number; avgViews: number; sample: number; label: string }
    | undefined;
  facts: Fact[];
};

type RecentLike = {
  views: number;
  likes: number;
  comments: number;
  shares: number;
  saves: number;
  engagement: number;
  enriched: boolean;
};

const isNum = (v: unknown): v is number =>
  typeof v === "number" && Number.isFinite(v) && !Number.isNaN(v);

/** Valide une valeur avant affichage : sinon "Non disponible". */
export function validNumber(v: unknown): number | null {
  return isNum(v) && v >= 0 ? v : null;
}

export function fr(n: number) {
  return n.toLocaleString("fr-FR");
}

export function displayNumber(v: unknown): string {
  const n = validNumber(v);
  return n === null ? "Non disponible" : fr(n);
}

export function median(values: number[]): number {
  if (values.length === 0) return 0;
  const s = [...values].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid]! : Math.round((s[mid - 1]! + s[mid]!) / 2);
}

export function computeAggregates(recent: RecentLike[]): Aggregates | undefined {
  const usable = recent.filter((r) => r.enriched && validNumber(r.views) !== null && r.views > 0);
  if (usable.length < 2) return undefined;
  const views = usable.map((r) => r.views);
  const avg = (arr: number[]) => Math.round(arr.reduce((a, b) => a + b, 0) / arr.length);
  return {
    sample: usable.length,
    views: {
      avg: avg(views),
      median: median(views),
      best: Math.max(...views),
      worst: Math.min(...views),
    },
    likes: avg(usable.map((r) => r.likes)),
    comments: avg(usable.map((r) => r.comments)),
    shares: avg(usable.map((r) => r.shares)),
    engagement: Number(
      (usable.reduce((a, r) => a + (r.engagement || 0), 0) / usable.length).toFixed(2),
    ),
  };
}

/** "Mis à jour il y a X minutes" — jamais de faux temps réel. */
export function freshness(fetchedAt: string, now = Date.now()) {
  const t = new Date(fetchedAt).getTime();
  if (!Number.isFinite(t)) return "Date de récupération inconnue";
  const min = Math.max(0, Math.round((now - t) / 60000));
  if (min < 1) return "Mis à jour il y a moins d'une minute";
  if (min < 60) return `Mis à jour il y a ${min} minute${min > 1 ? "s" : ""}`;
  const h = Math.round(min / 60);
  if (h < 24) return `Mis à jour il y a ${h} heure${h > 1 ? "s" : ""}`;
  const d = Math.round(h / 24);
  return `Mis à jour il y a ${d} jour${d > 1 ? "s" : ""}`;
}

export function fetchedAtLabel(fetchedAt: string) {
  const d = new Date(fetchedAt);
  if (Number.isNaN(d.getTime())) return "Date de récupération inconnue";
  const f = new Intl.DateTimeFormat("fr-FR", {
    dateStyle: "short",
    timeStyle: "short",
    timeZone: "Europe/Paris",
  }).format(d);
  return `Données récupérées le ${f} (heure de Paris)`;
}

export function buildQuality(params: {
  kind: "video" | "profile";
  url: string;
  fetchedAt: string;
  author: ScrapedAuthor;
  recent: (RecentLike & { desc?: string })[];
  video?: { views: number; likes: number; comments: number; shares: number; saves: number; duration: number; cover: string } | undefined;
  niche: { name: string; confidence: number };
}): QualityBlock {
  const { kind, url, fetchedAt, author, recent, video, niche } = params;
  const aggregates = computeAggregates(recent);

  const fact = (
    key: string,
    label: string,
    value: unknown,
    provenance: Provenance,
    source: string,
    method?: string,
    display?: string,
  ): Fact => {
    const n = validNumber(value);
    const ok = display !== undefined ? display !== "Non disponible" : n !== null;
    return {
      key,
      label,
      display: display ?? (n === null ? "Non disponible" : fr(n)),
      provenance: ok ? provenance : "UNAVAILABLE",
      source,
      fetchedAt,
      raw: display !== undefined ? String(value ?? "—") : n === null ? "—" : String(value),
      ...(method ? { method } : {}),
    };
  };

  const src = `Page publique TikTok — ${url}`;
  const facts: Fact[] = [
    fact("followers", "Abonnés", author.followers, "REAL", src),
    fact("following", "Abonnements", author.following, "REAL", src),
    fact("hearts", "J'aime totaux", author.hearts, "REAL", src),
    fact("videoCount", "Vidéos publiées", author.videoCount, "REAL", src),
  ];

  if (kind === "video" && video) {
    facts.push(
      fact("views", "Vues de la vidéo", video.views, "REAL", src),
      fact("likes", "J'aime de la vidéo", video.likes, "REAL", src),
      fact("comments", "Commentaires", video.comments, "REAL", src),
      fact("shares", "Partages", video.shares, "REAL", src),
      fact("saves", "Enregistrements", video.saves, "REAL", src),
      fact(
        "engagement",
        "Engagement",
        video.views > 0
          ? Number(
              (((video.likes + video.comments + video.shares + video.saves) / video.views) * 100).toFixed(2),
            )
          : null,
        "CALCULATED",
        "Calcul Trend Spotter",
        "(J'aime + commentaires + partages + enregistrements) ÷ vues × 100",
        video.views > 0
          ? `${(((video.likes + video.comments + video.shares + video.saves) / video.views) * 100).toFixed(2)} %`
          : "Non disponible",
      ),
    );
  } else {
    const enriched = recent.filter((r) => r.enriched).length;
    facts.push(
      fact("recent", "Vidéos récupérées", recent.length, "REAL", src),
      fact(
        "enriched",
        "Vidéos avec statistiques complètes",
        enriched,
        "REAL",
        src,
        undefined,
        enriched > 0 ? fr(enriched) : "Non disponible",
      ),
      fact(
        "avgViews",
        "Moyenne des vues",
        aggregates?.views.avg ?? null,
        "CALCULATED",
        "Calcul Trend Spotter",
        `Somme des vues ÷ nombre de vidéos (${aggregates?.sample ?? 0} vidéos)`,
      ),
      fact(
        "medianViews",
        "Médiane des vues",
        aggregates?.views.median ?? null,
        "CALCULATED",
        "Calcul Trend Spotter",
        `Valeur centrale des vues (${aggregates?.sample ?? 0} vidéos)`,
      ),
      fact(
        "avgEngagement",
        "Engagement moyen",
        aggregates?.engagement ?? null,
        "CALCULATED",
        "Calcul Trend Spotter",
        "Moyenne des engagements par vidéo",
        aggregates ? `${aggregates.engagement} %` : "Non disponible",
      ),
    );
  }

  facts.push(
    fact(
      "niche",
      "Niche détectée",
      niche.confidence,
      "CALCULATED",
      "Calcul Trend Spotter",
      "Mots-clés des descriptions et hashtags (au moins 2 signaux requis)",
      niche.name && niche.name !== "Non identifiée"
        ? `${niche.name} (${niche.confidence}%)`
        : "Non disponible",
    ),
  );

  const total = facts.length;
  const missing = facts.filter((f) => f.provenance === "UNAVAILABLE").map((f) => f.label);
  const available = total - missing.length;
  const ratio = available / total;
  const level = ratio >= 0.9 ? "complete" : ratio >= 0.5 ? "partial" : "insufficient";

  const state: SourceState = available === 0 ? "down" : missing.length > 0 ? "partial" : "ok";

  let comparison: QualityBlock["comparison"];
  if (kind === "video" && video && aggregates && validNumber(video.views) !== null) {
    const above = video.views >= aggregates.views.avg;
    comparison = {
      above,
      videoViews: video.views,
      avgViews: aggregates.views.avg,
      sample: aggregates.sample,
      label: above
        ? "Cette vidéo est au-dessus de la moyenne des vidéos récupérées."
        : "Cette vidéo est en dessous de la moyenne des vidéos récupérées.",
    };
  }

  return {
    source: {
      state,
      label:
        state === "ok"
          ? "Source disponible"
          : state === "partial"
            ? "Données partielles"
            : "Source indisponible",
      endpoint: src,
      note:
        state === "partial"
          ? "Certaines informations ne sont pas accessibles publiquement pour ce contenu."
          : state === "down"
            ? "Aucune donnée exploitable n'a pu être récupérée."
            : "Toutes les données attendues ont été récupérées.",
    },
    fetchedAt,
    completeness: {
      level,
      available,
      total,
      label:
        level === "complete"
          ? `Données complètes : ${available} données sur ${total} disponibles.`
          : level === "partial"
            ? `Analyse partielle : ${available} données sur ${total} disponibles.`
            : `Données insuffisantes : ${available} données sur ${total} disponibles.`,
      missing,
    },
    aggregates,
    comparison,
    facts,
  };
}
