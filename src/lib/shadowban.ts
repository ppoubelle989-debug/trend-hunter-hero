import type { ScrapedAuthor } from "./tiktok.types";

export type ShadowbanVideo = {
  id: string;
  desc: string;
  cover: string;
  views: number;
  engagement: number;
  reach: number; // vues / abonnés en %
  publishedAt: string;
  flagged: boolean;
  note: string;
};

export type ShadowbanSignal = {
  label: string;
  detail: string;
  hit: boolean;
  weight: number;
};

export type ShadowbanBlock = {
  risk: number; // 0-100
  level: "ok" | "watch" | "risk";
  verdict: string;
  summary: string;
  signals: ShadowbanSignal[];
  videos: ShadowbanVideo[];
  medianViews: number;
  recentAvgViews: number;
  baselineAvgViews: number;
  actions: string[];
};

function median(list: number[]) {
  if (!list.length) return 0;
  const s = [...list].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid]! : Math.round((s[mid - 1]! + s[mid]!) / 2);
}

function avg(list: number[]) {
  return list.length ? Math.round(list.reduce((a, b) => a + b, 0) / list.length) : 0;
}

function fmt(n: number) {
  return n.toLocaleString("fr-FR");
}

type Vid = {
  id: string;
  desc: string;
  cover: string;
  views: number;
  likes: number;
  comments: number;
  engagement: number;
  publishedAt: string;
  createTime: number;
};

/**
 * Estime un risque de shadowban (bridage de distribution) à partir des données publiques :
 * effondrement des vues récentes, portée très faible face aux abonnés, engagement fort
 * mais vues faibles, commentaires quasi nuls, vidéos isolées sous la médiane.
 * Ce n'est pas un statut officiel TikTok : c'est une probabilité basée sur les signaux visibles.
 */
export function detectShadowban(author: ScrapedAuthor, videos: Vid[]): ShadowbanBlock | undefined {
  const vids = [...videos].sort((a, b) => (b.createTime ?? 0) - (a.createTime ?? 0));
  if (vids.length < 3) return undefined;

  const views = vids.map((v) => v.views);
  const med = median(views);
  const recentSlice = vids.slice(0, Math.max(2, Math.floor(vids.length / 3)));
  const baseSlice = vids.slice(recentSlice.length);
  const recentAvg = avg(recentSlice.map((v) => v.views));
  const baseAvg = avg(baseSlice.map((v) => v.views));
  const followers = Math.max(1, author.followers);
  const reachPct = (recentAvg / followers) * 100;
  const engagementAvg =
    vids.reduce((s, v) => s + v.engagement, 0) / Math.max(1, vids.length);
  const commentRate =
    vids.reduce((s, v) => s + v.comments / Math.max(1, v.views), 0) / Math.max(1, vids.length) * 100;

  const drop = baseAvg > 0 ? ((recentAvg - baseAvg) / baseAvg) * 100 : 0;

  const signals: ShadowbanSignal[] = [
    {
      label: "Effondrement des vues récentes",
      detail:
        baseAvg > 0
          ? `${fmt(recentAvg)} vues en moyenne sur les ${recentSlice.length} dernières vidéos contre ${fmt(baseAvg)} avant (${drop >= 0 ? "+" : ""}${drop.toFixed(0)}%).`
          : "Pas assez d'historique pour comparer.",
      hit: baseAvg > 0 && drop <= -60,
      weight: 30,
    },
    {
      label: "Portée très faible face aux abonnés",
      detail: `Les vidéos récentes touchent ${reachPct.toFixed(1)}% de tes ${fmt(author.followers)} abonnés. En dessous de 10%, la distribution est probablement limitée.`,
      hit: author.followers >= 1000 && reachPct < 10,
      weight: 25,
    },
    {
      label: "Bon engagement mais peu de vues",
      detail: `Engagement moyen ${engagementAvg.toFixed(1)}% pour seulement ${fmt(recentAvg)} vues : le contenu plaît mais n'est pas poussé dans le fil Pour Toi.`,
      hit: engagementAvg >= 6 && reachPct < 20 && author.followers >= 500,
      weight: 20,
    },
    {
      label: "Commentaires quasi inexistants",
      detail: `Taux de commentaires ${commentRate.toFixed(2)}% des vues. Un taux proche de zéro peut signaler des commentaires filtrés ou une audience non ciblée.`,
      hit: commentRate < 0.05,
      weight: 10,
    },
    {
      label: "Vidéos bloquées sous la médiane",
      detail: `${vids.filter((v) => med > 0 && v.views < med * 0.3).length} vidéo(s) sur ${vids.length} font moins de 30% de la médiane (${fmt(med)} vues).`,
      hit: med > 0 && vids.filter((v) => v.views < med * 0.3).length >= Math.ceil(vids.length / 3),
      weight: 15,
    },
  ];

  const risk = Math.min(
    99,
    signals.reduce((s, sig) => s + (sig.hit ? sig.weight : 0), 0),
  );
  const level: ShadowbanBlock["level"] = risk >= 55 ? "risk" : risk >= 30 ? "watch" : "ok";

  const shadowVideos: ShadowbanVideo[] = vids.slice(0, 8).map((v) => {
    const reach = (v.views / followers) * 100;
    const flagged = med > 0 && v.views < med * 0.3;
    return {
      id: v.id,
      desc: v.desc,
      cover: v.cover,
      views: v.views,
      engagement: v.engagement,
      reach: Number(reach.toFixed(1)),
      publishedAt: v.publishedAt,
      flagged,
      note: flagged
        ? `Bridée : ${fmt(v.views)} vues, soit ${reach.toFixed(1)}% de tes abonnés (médiane ${fmt(med)}).`
        : `${fmt(v.views)} vues — ${reach.toFixed(1)}% de tes abonnés, distribution normale.`,
    };
  });

  const actions =
    level === "ok"
      ? [
          "Aucune limitation visible : continue ton rythme de publication.",
          "Surveille la portée après chaque nouvelle vidéo pour repérer une baisse anormale.",
        ]
      : [
          "Arrête 48 h les hashtags génériques (#fyp, #pourtoi, #viral) : ils sont souvent associés au spam.",
          "Vérifie l'onglet Paramètres > Compte > Statut du compte sur TikTok pour toute violation signalée.",
          "Supprime la dernière vidéo qui a chuté si elle contient un lien, une marque ou un son protégé.",
          "Publie 3 vidéos originales (sans repost, sans texte collé, sans watermark) et compare la portée.",
        ];

  const verdict =
    level === "risk"
      ? "Forte probabilité de bridage"
      : level === "watch"
        ? "Signaux à surveiller"
        : "Aucun signe de shadowban";

  return {
    risk,
    level,
    verdict,
    summary:
      level === "ok"
        ? `Portée moyenne de ${reachPct.toFixed(1)}% des abonnés : la distribution semble normale.`
        : `${signals.filter((s) => s.hit).length} signal(s) détecté(s) — portée à ${reachPct.toFixed(1)}% des abonnés sur les dernières vidéos.`,
    signals,
    videos: shadowVideos,
    medianViews: med,
    recentAvgViews: recentAvg,
    baselineAvgViews: baseAvg,
    actions,
  };
}
