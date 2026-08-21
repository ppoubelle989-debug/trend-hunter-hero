// Assistant local (sans IA payante) : répond à partir du contexte d'analyse TikTok.

type Ctx = {
  compte?: {
    pseudo?: string;
    abonnes?: number;
    likesTotaux?: number;
    nombreVideos?: number;
  };
  niche?: { name?: string; confidence?: number };
  hashtagsSuggeres?: string[];
  santeCompte?: { grade?: string; insights?: string[]; avgLikesPerVideo?: number };
  dernieresVideos?: {
    desc?: string;
    publieLe?: string;
    vues?: number;
    likes?: number;
    commentaires?: number;
    partages?: number;
    engagement?: number;
    verdict?: string;
    hashtags?: string[];
  }[];
  timing?: { best?: string };
  monetisation?: { missing?: number; steps?: string[]; followers?: number };
};

const n = (v?: number) => (typeof v === "number" ? v.toLocaleString("fr-FR") : "n/a");

function parse(context?: string): Ctx | null {
  if (!context) return null;
  try {
    return JSON.parse(context) as Ctx;
  } catch {
    return null;
  }
}

const IDEAS = [
  "Une série numérotée « Ep. 1, 2, 3… » sur ton sujet principal : c'est ce qui crée l'abonnement.",
  "Un format « avant / après » de 15 s avec le résultat visible dès la 1re seconde.",
  "Une réponse en vidéo à ton commentaire le plus populaire.",
  "Un top 3 rapide (3 plans, 3 textes) sur une question que ton audience se pose.",
  "Un « ce que personne ne te dit sur… » avec une accroche choc en 3 mots.",
];

const HOOKS = [
  "Arrête de scroller 3 secondes.",
  "Personne ne te dira ça, mais…",
  "J'ai testé pendant 7 jours, voilà le résultat.",
  "Si tu fais ça, tu perds des vues.",
  "La vérité sur…",
];

export function localAnswer(question: string, context?: string): string {
  const q = question.toLowerCase();
  const c = parse(context);
  const vids = c?.dernieresVideos ?? [];
  const best = [...vids].sort((a, b) => (b.vues ?? 0) - (a.vues ?? 0))[0];

  if (/(idée|idee|contenu|poster|publier)/.test(q)) {
    return ["Idées de vidéos :", ...IDEAS.map((i) => `- ${i}`)].join("\n");
  }

  if (/(accroche|hook|phrase)/.test(q)) {
    return ["Accroches à tester :", ...HOOKS.map((h) => `- « ${h} »`)].join("\n");
  }

  if (!c && /(mes stat|mon compte|ma niche|mes vidéos|mes videos|mes abonn|ma vidéo|ma video)/.test(q)) {
    return "Aucune analyse n'est chargée. Colle le lien de ton compte ou d'une vidéo sur l'accueil, puis reviens me poser la question.";
  }

  if (/(stat|analyse|performance|résum|resum)/.test(q) && c) {
    const lines = [
      `**@${c.compte?.pseudo ?? "compte"}** — ${n(c.compte?.abonnes)} abonnés, ${n(c.compte?.likesTotaux)} J'aime, ${n(c.compte?.nombreVideos)} vidéos.`,
      c.santeCompte?.grade ? `État : ${c.santeCompte.grade}.` : "",
      vids.length
        ? `Sur ${vids.length} vidéos récentes : ${n(Math.round(vids.reduce((s, v) => s + (v.vues ?? 0), 0) / vids.length))} vues en moyenne, engagement moyen ${(vids.reduce((s, v) => s + (v.engagement ?? 0), 0) / vids.length).toFixed(1)}%.`
        : "",
      best ? `Meilleure vidéo : « ${best.desc ?? "sans titre"} » — ${n(best.vues)} vues.` : "",
      ...(c.santeCompte?.insights ?? []).map((i) => `- ${i}`),
    ];
    return lines.filter(Boolean).join("\n");
  }

  if (/(percer|perce|potentiel|marche|décoll|decoll)/.test(q) && best) {
    return [
      `Dernière vidéo la plus forte : ${n(best.vues)} vues, ${n(best.likes)} likes, engagement ${best.engagement?.toFixed(1)}%.`,
      best.verdict ? `Verdict calculé : ${best.verdict}.` : "",
      "Une vidéo continue souvent d'être poussée pendant 48-72 h. Ces chiffres ne permettent pas de conclure à une limitation de TikTok.",
    ]
      .filter(Boolean)
      .join("\n");
  }

  if (/(idée|idee|contenu|poster|publier)/.test(q)) {
    return ["Idées de vidéos :", ...IDEAS.map((i) => `- ${i}`)].join("\n");
  }

  if (/(accroche|hook|phrase)/.test(q)) {
    return ["Accroches à tester :", ...HOOKS.map((h) => `- « ${h} »`)].join("\n");
  }

  if (/hashtag/.test(q)) {
    const tags = c?.hashtagsSuggeres ?? ["#pourtoi", "#fyp", "#viral"];
    return `Hashtags conseillés : ${tags.join(" ")}\nMélange 2 tags larges + 2 tags de niche par vidéo.`;
  }

  if (/niche/.test(q)) {
    return c?.niche?.name && c.niche.name !== "Non identifiée"
      ? `Niche détectée : ${c.niche.name} (confiance ${c.niche.confidence ?? 0}%).`
      : "La niche n'est pas identifiable avec les descriptions actuelles : ajoute des mots-clés explicites dans tes légendes.";
  }

  if (/(heure|moment|quand)/.test(q) && c?.timing?.best) return c.timing.best;

  if (/(monéti|moneti|10k|argent|gagner)/.test(q) && c?.monetisation) {
    return [
      `Il te manque ${n(c.monetisation.missing)} abonnés pour atteindre 10 000.`,
      ...(c.monetisation.steps ?? []).map((s) => `- ${s}`),
    ].join("\n");
  }

  return [
    "L'assistant avancé est indisponible pour le moment, je réponds en mode local (basé sur ton analyse TikTok).",
    "Je peux t'aider sur : tes stats, le potentiel d'une vidéo, des idées de contenu, des accroches, les hashtags, ta niche, le meilleur moment de publication et la route vers 10k abonnés.",
  ].join("\n");
}
