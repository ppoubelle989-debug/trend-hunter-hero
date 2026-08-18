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
  fixes: string[];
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
  shares?: number;
  saves?: number;
  duration?: number;
  hashtags?: string[];
};

/**
 * Estime un risque de shadowban (bridage de distribution) à partir des données publiques :
 * effondrement des vues récentes, portée très faible face aux abonnés, engagement fort
 * mais vues faibles, commentaires quasi nuls, vidéos isolées sous la médiane.
 * Ce n'est pas un statut officiel TikTok : c'est une probabilité basée sur les signaux visibles.
 */
const GENERIC_TAGS = ["#fyp", "#pourtoi", "#foryou", "#viral", "#tiktok", "#trend"];

/** Conseils concrets d'amélioration pour une vidéo donnée. */
function videoFixes(
  v: Vid,
  ctx: { med: number; reach: number; engagementAvg: number },
): string[] {
  const out: string[] = [];
  const views = Math.max(1, v.views);
  const likeRate = (v.likes / views) * 100;
  const commentRate = (v.comments / views) * 100;
  const shareRate = ((v.shares ?? 0) / views) * 100;
  const saveRate = ((v.saves ?? 0) / views) * 100;
  const tags = v.hashtags ?? [];
  const generic = tags.filter((t) => GENERIC_TAGS.includes(t.toLowerCase()));
  const desc = (v.desc ?? "").trim();

  if (ctx.med > 0 && v.views < ctx.med * 0.3) {
    out.push("Tester une nouvelle accroche et améliorer les premières secondes.");
  }

  if (likeRate < 5) {
    out.push(`Seulement ${likeRate.toFixed(1)}% de likes sur les vues : les 3 premières secondes ne créent pas d'accroche, commence directement par le résultat ou le conflit.`);
  }
  if (commentRate < 0.3) {
    out.push("Presque pas de commentaires : termine par une question directe ou une affirmation clivante à la fin de la vidéo.");
  }
  if (shareRate < 0.5) {
    out.push("Peu de partages : ajoute une info ou une punchline que les gens ont envie d'envoyer à un ami.");
  }
  if (saveRate < 0.5) {
    out.push("Peu d'enregistrements : transforme le contenu en valeur utile (liste, tuto, astuce à retenir).");
  }
  if ((v.duration ?? 0) > 0 && (v.duration ?? 0) < 7) {
    out.push(`Vidéo trop courte (${v.duration}s) : vise 15-25s pour laisser le temps de rewatch et de commenter.`);
  }
  if ((v.duration ?? 0) > 60) {
    out.push(`Vidéo longue (${v.duration}s) : coupe le gras, garde le rythme sous 45s tant que la rétention n'est pas prouvée.`);
  }
  if (!desc || desc.replace(/#[\p{L}\p{N}_]+/gu, "").trim().length < 15) {
    out.push("Description vide ou uniquement des hashtags : écris une phrase avec les mots-clés de ton sujet, TikTok s'en sert pour le classement.");
  }
  if (tags.length === 0) {
    out.push("Aucun hashtag : mets-en 4 (1 large, 2 de niche, 1 de tendance).");
  } else if (generic.length >= 3) {
    out.push(`Trop de hashtags génériques (${generic.join(" ")}) : remplace-les par des hashtags de niche plus précis.`);
  } else if (tags.length > 8) {
    out.push("Trop de hashtags : garde-en 5 maximum, bien ciblés.");
  }
  if (!out.length) {
    out.push("Rien à corriger : reproduis ce format (même accroche, même durée, mêmes hashtags) sur ton prochain post.");
  }
  return out.slice(0, 4);
}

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
      label: "Baisse des vues récentes",
      detail:
        baseAvg > 0
          ? `${fmt(recentAvg)} vues en moyenne sur les ${recentSlice.length} dernières vidéos contre ${fmt(baseAvg)} avant (${drop >= 0 ? "+" : ""}${drop.toFixed(0)}%).`
          : "Pas assez d'historique pour comparer.",
      hit: baseAvg > 0 && drop <= -60,
      weight: 30,
    },
    {
      label: "Portée faible face aux abonnés",
      detail: `Les vidéos récentes touchent ${reachPct.toFixed(1)}% de tes ${fmt(author.followers)} abonnés.`,
      hit: author.followers >= 1000 && reachPct < 10,
      weight: 25,
    },
    {
      label: "Bon engagement mais peu de vues",
      detail: `Engagement moyen ${engagementAvg.toFixed(1)}% pour ${fmt(recentAvg)} vues : le contenu plaît, la diffusion reste limitée pour l'instant.`,
      hit: engagementAvg >= 6 && reachPct < 20 && author.followers >= 500,
      weight: 20,
    },
    {
      label: "Peu de commentaires",
      detail: `Taux de commentaires ${commentRate.toFixed(2)}% des vues.`,
      hit: commentRate < 0.05,
      weight: 10,
    },
    {
      label: "Vidéos sous la médiane",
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

  const nowSec = Date.now() / 1000;
  const DISCLAIMER =
    "Estimation basée sur les statistiques disponibles. Cela ne constitue pas une preuve d'une limitation TikTok.";

  const shadowVideos: ShadowbanVideo[] = vids.slice(0, 8).map((v) => {
    const reach = (v.views / followers) * 100;
    const views = Math.max(1, v.views);
    const ageH = v.createTime ? Math.max(0, (nowSec - v.createTime) / 3600) : 999;
    const eng =
      ((v.likes + v.comments + (v.shares ?? 0) + (v.saves ?? 0)) / views) * 100;
    const belowMed = med > 0 && v.views < med * 0.5;

    let label: string;
    let explain: string;
    if (v.views < 200 && ageH < 24) {
      label = "🟡 Données insuffisantes";
      explain = "la vidéo est trop récente pour tirer une conclusion, laisse-lui 24 à 48 h.";
    } else if (eng >= 8 && belowMed) {
      label = "🟠 Démarrage lent";
      explain = "la diffusion est actuellement faible, mais les signaux d'engagement sont encourageants.";
    } else if (eng >= 6) {
      label = "🟢 Signaux encourageants";
      explain = `l'engagement est bon (${eng.toFixed(1)}%), le format fonctionne auprès de ceux qui la voient.`;
    } else if (eng < 3) {
      label = "🔴 Performance faible";
      explain = `l'engagement est faible (${eng.toFixed(1)}%) : l'accroche et le sujet sont à retravailler.`;
    } else {
      label = "🟠 Démarrage lent";
      explain = "la diffusion et l'engagement démarrent doucement, il faut renforcer les premières secondes.";
    }

    return {
      fixes: videoFixes(v, { med, reach, engagementAvg }),
      id: v.id,
      desc: v.desc,
      cover: v.cover,
      views: v.views,
      engagement: v.engagement,
      reach: Number(reach.toFixed(1)),
      publishedAt: v.publishedAt,
      flagged: label.includes("Performance faible"),
      note: `${label} — ${explain} ${fmt(v.views)} vues, soit ${reach.toFixed(1)}% de tes abonnés. ${DISCLAIMER}`,
    };
  });

  const actions =
    level === "ok"
      ? [
          "Continue ton rythme de publication, la diffusion suit ton historique.",
          "Surveille la portée après chaque nouvelle vidéo pour repérer une baisse anormale.",
        ]
      : [
          "Tester une nouvelle accroche et améliorer les premières secondes.",
          "Varie les hashtags : 1 large, 2 de niche, 1 de tendance, plutôt que des tags trop génériques.",
          "Publie 3 vidéos originales (sans repost, sans watermark) et compare la portée obtenue.",
          "Vérifie l'onglet Paramètres > Compte > Statut du compte sur TikTok pour toute information officielle.",
        ];

  const verdict =
    level === "risk"
      ? "Diffusion en baisse"
      : level === "watch"
        ? "Signaux à surveiller"
        : "Diffusion normale";

  return {
    risk,
    level,
    verdict,
    summary:
      level === "ok"
        ? `Portée moyenne de ${reachPct.toFixed(1)}% des abonnés : la distribution suit ton historique.`
        : `${signals.filter((s) => s.hit).length} signal(s) détecté(s) — portée à ${reachPct.toFixed(1)}% des abonnés sur les dernières vidéos. ${DISCLAIMER}`,
    signals,
    videos: shadowVideos,
    medianViews: med,
    recentAvgViews: recentAvg,
    baselineAvgViews: baseAvg,
    actions,
  };
}

