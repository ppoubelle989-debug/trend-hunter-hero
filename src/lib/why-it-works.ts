import type { Report } from "@/lib/report";

export type FactorStatus = "fort" | "correct" | "faible" | "indisponible";

export type Factor = {
  key: string;
  label: string;
  status: FactorStatus;
  /** Valeur réelle affichée telle quelle (ou "Non disponible"). */
  display: string;
  /** Comment la valeur a été obtenue (donnée brute ou calcul explicite). */
  method: string;
  /** Lecture factuelle du chiffre, sans invention. */
  comment: string;
  advice?: string;
};

export type WhyItWorks = {
  available: boolean;
  reason?: string;
  score: number;
  verdict: string;
  factors: Factor[];
  strengths: Factor[];
  weaknesses: Factor[];
  actions: string[];
  comparison?: {
    sample: number;
    avgViews: number;
    avgEngagement: number;
    viewsLift: number;
    engagementLift: number;
    summary: string;
  };
};

const NA = "Non disponible";

function pct(n: number) {
  return `${n.toFixed(2)} %`;
}

function num(n: number) {
  return n.toLocaleString("fr-FR");
}

/**
 * Dérive « Pourquoi cette vidéo fonctionne ? » uniquement à partir des données
 * réelles déjà présentes dans le rapport. Aucune donnée simulée.
 */
export function buildWhyItWorks(report: Report | null): WhyItWorks {
  const empty: WhyItWorks = {
    available: false,
    score: 0,
    verdict: NA,
    factors: [],
    strengths: [],
    weaknesses: [],
    actions: [],
  };

  const v = report?.video;
  if (!report || !v) {
    return { ...empty, reason: "Analyse une vidéo TikTok (lien direct) pour obtenir cette section." };
  }

  const factors: Factor[] = [];
  const add = (f: Factor) => factors.push(f);

  // 1. Vues
  add({
    key: "views",
    label: "Vues",
    status: v.views > 0 ? (v.views >= 10000 ? "fort" : v.views >= 1000 ? "correct" : "faible") : "indisponible",
    display: v.views > 0 ? num(v.views) : NA,
    method: "Donnée publique TikTok (playCount)",
    comment:
      v.views > 0
        ? `La vidéo a été vue ${num(v.views)} fois depuis sa publication (${v.publishedAt}).`
        : "Le compteur de vues n'a pas pu être lu sur la page publique.",
  });

  // 2. Likes + taux
  const likeRate = v.views > 0 ? (v.likes / v.views) * 100 : 0;
  add({
    key: "likes",
    label: "J'aime",
    status: v.views === 0 ? "indisponible" : likeRate >= 8 ? "fort" : likeRate >= 4 ? "correct" : "faible",
    display: v.likes > 0 ? `${num(v.likes)} (${pct(likeRate)} des vues)` : NA,
    method: "likes ÷ vues × 100",
    comment:
      v.views > 0
        ? `${pct(likeRate)} des personnes qui ont vu la vidéo l'ont likée.`
        : "Taux impossible à calculer sans le nombre de vues.",
    ...(likeRate < 4 && v.views > 0
      ? { advice: "Renforce la promesse dès la première seconde pour déclencher le like plus tôt." }
      : {}),
  });

  // 3. Commentaires
  const commentRate = v.views > 0 ? (v.comments / v.views) * 100 : 0;
  add({
    key: "comments",
    label: "Commentaires",
    status: v.views === 0 ? "indisponible" : commentRate >= 0.5 ? "fort" : commentRate >= 0.15 ? "correct" : "faible",
    display: v.views > 0 ? `${num(v.comments)} (${pct(commentRate)} des vues)` : NA,
    method: "commentaires ÷ vues × 100",
    comment:
      v.views > 0
        ? `${num(v.comments)} commentaires, soit ${pct(commentRate)} des vues.`
        : "Taux impossible à calculer sans le nombre de vues.",
    ...(commentRate < 0.15 && v.views > 0
      ? { advice: "Termine la vidéo par une question fermée simple pour provoquer la réponse." }
      : {}),
  });

  // 4. Partages
  add({
    key: "shares",
    label: "Partages",
    status: v.views === 0 ? "indisponible" : v.shareRate >= 1 ? "fort" : v.shareRate >= 0.3 ? "correct" : "faible",
    display: v.views > 0 ? `${num(v.shares)} (${pct(v.shareRate)} des vues)` : NA,
    method: "partages ÷ vues × 100",
    comment:
      v.views > 0
        ? `${pct(v.shareRate)} de partages : c'est le signal le plus corrélé à la diffusion élargie.`
        : "Taux impossible à calculer sans le nombre de vues.",
    ...(v.shareRate < 0.3 && v.views > 0
      ? { advice: "Ajoute une info utile ou drôle à envoyer à un proche (« montre ça à… »)." }
      : {}),
  });

  // 5. Enregistrements
  add({
    key: "saves",
    label: "Enregistrements",
    status: v.views === 0 ? "indisponible" : v.saveRate >= 1.5 ? "fort" : v.saveRate >= 0.5 ? "correct" : "faible",
    display: v.views > 0 ? `${num(v.saves)} (${pct(v.saveRate)} des vues)` : NA,
    method: "enregistrements ÷ vues × 100",
    comment:
      v.views > 0
        ? `${num(v.saves)} enregistrements : indique la valeur « à revoir » du contenu.`
        : "Taux impossible à calculer sans le nombre de vues.",
    ...(v.saveRate < 0.5 && v.views > 0
      ? { advice: "Structure la vidéo en liste ou en méthode : on enregistre ce qu'on veut refaire." }
      : {}),
  });

  // 6. Engagement global
  add({
    key: "engagement",
    label: "Engagement total",
    status: v.views === 0 ? "indisponible" : v.engagement >= 10 ? "fort" : v.engagement >= 5 ? "correct" : "faible",
    display: v.views > 0 ? pct(v.engagement) : NA,
    method: "(likes + commentaires + partages + enregistrements) ÷ vues × 100",
    comment:
      v.views > 0
        ? `Engagement mesuré : ${pct(v.engagement)} sur ${num(v.views)} vues.`
        : "Engagement non calculable.",
  });

  // 7. Durée
  add({
    key: "duration",
    label: "Durée",
    status:
      v.duration > 0 ? (v.duration >= 15 && v.duration <= 60 ? "fort" : v.duration < 8 ? "faible" : "correct") : "indisponible",
    display: v.duration > 0 ? `${v.duration} s` : NA,
    method: "Métadonnée publique de la vidéo",
    comment:
      v.duration > 0
        ? v.duration < 8
          ? `${v.duration} s : très court, peu de temps de visionnage cumulé.`
          : v.duration > 60
            ? `${v.duration} s : format long, la rétention doit être tenue jusqu'au bout.`
            : `${v.duration} s : durée dans la zone qui laisse le temps de convaincre.`
        : "Durée absente de la page publique.",
  });

  // 8. Hashtags
  add({
    key: "hashtags",
    label: "Hashtags",
    status:
      v.hashtags.length === 0
        ? "faible"
        : v.hashtags.length >= 3 && v.hashtags.length <= 6
          ? "fort"
          : "correct",
    display: v.hashtags.length > 0 ? `${v.hashtags.length} · ${v.hashtags.slice(0, 6).map((h) => `#${h.replace(/^#/, "")}`).join(" ")}` : NA,
    method: "Extraits de la description publique",
    comment:
      v.hashtags.length === 0
        ? "Aucun hashtag détecté : TikTok a moins d'indices pour classer la vidéo."
        : `${v.hashtags.length} hashtags détectés dans la description.`,
    ...(v.hashtags.length < 3
      ? { advice: "Vise 3 à 5 hashtags : 1 large, 2 de niche, 1 sur le sujet exact." }
      : {}),
  });

  // 9. Description / accroche écrite
  const descLen = v.desc.replace(/#[^\s#]+/g, "").trim().length;
  add({
    key: "desc",
    label: "Description / accroche",
    status: descLen === 0 ? "faible" : descLen >= 25 ? "fort" : "correct",
    display: descLen > 0 ? `${descLen} caractères hors hashtags` : NA,
    method: "Longueur du texte de description, hashtags retirés",
    comment:
      descLen === 0
        ? "Description vide hors hashtags : aucune accroche écrite pour retenir le scroll."
        : `Accroche écrite de ${descLen} caractères.`,
    ...(descLen < 25 ? { advice: "Écris une accroche courte qui pose la promesse ou une question." } : {}),
  });

  // 10. Son
  add({
    key: "music",
    label: "Son utilisé",
    status: v.music ? "correct" : "indisponible",
    display: v.music || NA,
    method: "Métadonnée publique du son",
    comment: v.music ? `Son associé : ${v.music}.` : "Son non lisible sur la page publique.",
  });

  // 11. Portée par rapport aux abonnés
  add({
    key: "reach",
    label: "Portée / abonnés",
    status:
      report.author.followers > 0
        ? v.reach >= 100
          ? "fort"
          : v.reach >= 30
            ? "correct"
            : "faible"
        : "indisponible",
    display: report.author.followers > 0 ? `${v.reach.toFixed(1)} %` : NA,
    method: "vues ÷ abonnés × 100",
    comment:
      report.author.followers > 0
        ? `La vidéo a touché l'équivalent de ${v.reach.toFixed(1)} % de l'audience abonnée (${num(report.author.followers)} abonnés).`
        : "Nombre d'abonnés indisponible.",
  });

  const strengths = factors.filter((f) => f.status === "fort");
  const weaknesses = factors.filter((f) => f.status === "faible");

  const actions = [
    ...weaknesses.map((f) => f.advice).filter((a): a is string => Boolean(a)),
    ...v.advices,
  ].filter((a, i, arr) => arr.indexOf(a) === i).slice(0, 6);

  // Comparaison avec les autres vidéos réellement récupérées
  const others = (report.recent ?? []).filter((r) => r.id !== v.id && r.views > 0);
  let comparison: WhyItWorks["comparison"];
  if (others.length >= 2) {
    const avgViews = Math.round(others.reduce((a, r) => a + r.views, 0) / others.length);
    const avgEngagement = others.reduce((a, r) => a + r.engagement, 0) / others.length;
    const viewsLift = avgViews > 0 ? ((v.views - avgViews) / avgViews) * 100 : 0;
    const engagementLift = avgEngagement > 0 ? ((v.engagement - avgEngagement) / avgEngagement) * 100 : 0;
    comparison = {
      sample: others.length,
      avgViews,
      avgEngagement: Number(avgEngagement.toFixed(2)),
      viewsLift: Number(viewsLift.toFixed(1)),
      engagementLift: Number(engagementLift.toFixed(1)),
      summary:
        viewsLift >= 20
          ? `Cette vidéo fait ${viewsLift.toFixed(0)} % de vues de plus que la moyenne des ${others.length} autres vidéos analysées.`
          : viewsLift <= -20
            ? `Cette vidéo fait ${Math.abs(viewsLift).toFixed(0)} % de vues de moins que la moyenne des ${others.length} autres vidéos analysées.`
            : `Cette vidéo est dans la moyenne des ${others.length} autres vidéos analysées (${viewsLift >= 0 ? "+" : ""}${viewsLift.toFixed(0)} % de vues).`,
    };
  }

  return {
    available: true,
    score: v.score,
    verdict: v.verdict,
    factors,
    strengths,
    weaknesses,
    actions,
    ...(comparison ? { comparison } : {}),
  };
}
