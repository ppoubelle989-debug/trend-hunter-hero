import type { Report } from "@/lib/report";

export type Suggestion = string;

const START: Suggestion[] = [
  "📈 Analyse mes stats",
  "🔥 Ma vidéo peut-elle encore percer ?",
  "💡 Donne-moi une idée de vidéo",
  "🎯 Quels hashtags utiliser ?",
];

type Pool = { match: RegExp; items: Suggestion[] };

const POOLS: Pool[] = [
  {
    match: /stat|analyse|chiffre|performance|résultat|resultat/i,
    items: [
      "🔥 Ma vidéo peut-elle encore percer ?",
      "📈 Comment augmenter mes vues ?",
      "🎯 Qu'est-ce que je dois améliorer en priorité ?",
      "💡 Donne-moi 5 idées de vidéos",
      "🏷️ Quels hashtags utiliser ?",
      "⏰ Quand publier ?",
    ],
  },
  {
    match: /percer|viral|explos|décoll|decoll|portée|portee/i,
    items: [
      "🔥 Qu'est-ce qui peut faire exploser cette vidéo ?",
      "📈 Comment relancer ses vues ?",
      "🎯 Quel est son principal point faible ?",
      "💡 Quelle vidéo devrais-je publier ensuite ?",
      "🏷️ Quels hashtags tester ?",
      "❓ Pose une autre question",
    ],
  },
  {
    match: /idée|idee|concept|script|sujet/i,
    items: [
      "✍️ Écris-moi le script de la meilleure idée",
      "🎬 Donne-moi une accroche de 3 secondes",
      "⏱️ Quelle durée idéale pour cette vidéo ?",
      "🏷️ Quels hashtags pour ce format ?",
      "📅 À quelle fréquence publier ?",
      "🔁 Quel format je peux répéter en série ?",
    ],
  },
  {
    match: /hashtag|tag|#/i,
    items: [
      "🏷️ Combien de hashtags mettre par vidéo ?",
      "📊 Quels hashtags marchent le mieux chez moi ?",
      "🧪 Comment tester de nouveaux hashtags ?",
      "🎯 Quels hashtags éviter ?",
      "💡 Donne-moi une idée de vidéo pour ces hashtags",
      "⏰ Quand publier ?",
    ],
  },
  {
    match: /heure|quand publier|timing|jour|fréquence|frequence/i,
    items: [
      "📅 Combien de vidéos par semaine ?",
      "⏰ Quel est mon meilleur créneau ?",
      "📈 Comment augmenter mes vues ?",
      "💡 Donne-moi 5 idées de vidéos",
      "🎯 Qu'est-ce que je dois améliorer ?",
      "❓ Pose une autre question",
    ],
  },
  {
    match: /abonn|10k|monétis|monetis|follower/i,
    items: [
      "🚀 Comment atteindre 10k abonnés plus vite ?",
      "💰 Quelles options de monétisation pour moi ?",
      "📈 Comment convertir mes vues en abonnés ?",
      "🎯 Qu'est-ce qui bloque ma croissance ?",
      "💡 Donne-moi 5 idées de vidéos",
      "🏷️ Quels hashtags utiliser ?",
    ],
  },
  {
    match: /niche|audience|cible|positionnement/i,
    items: [
      "🎯 Ma niche est-elle assez précise ?",
      "👥 Qui est mon audience type ?",
      "💡 3 idées de vidéos pour cette niche",
      "🏷️ Quels hashtags de niche utiliser ?",
      "📈 Comment me démarquer des concurrents ?",
      "❓ Pose une autre question",
    ],
  },
  {
    match: /vue|engagement|like|commentaire|partage|faible|baisse|chute/i,
    items: [
      "🎯 Quel est mon principal point faible ?",
      "🎬 Comment améliorer mes 3 premières secondes ?",
      "💬 Comment obtenir plus de commentaires ?",
      "📈 Comment relancer mes vues ?",
      "⏰ Quand publier ?",
      "💡 Donne-moi 5 idées de vidéos",
    ],
  },
];

const GENERIC: Suggestion[] = [
  "📈 Comment augmenter mes vues ?",
  "🎯 Qu'est-ce que je dois améliorer ?",
  "💡 Donne-moi 5 idées de vidéos",
  "🏷️ Quels hashtags utiliser ?",
  "⏰ Quand publier ?",
  "❓ Pose une autre question",
];

/**
 * Suggestions contextuelles : basées sur la dernière question, la dernière
 * réponse, le rapport TikTok chargé et l'historique déjà posé.
 */
export function nextSuggestions(opts: {
  lastUser?: string | undefined;
  lastAssistant?: string | undefined;
  report?: Report | null | undefined;
  asked?: string[] | undefined;
}): Suggestion[] {
  const { lastUser = "", lastAssistant = "", report = null, asked = [] } = opts;
  if (!lastUser && !lastAssistant) return START;

  const basis = `${lastUser}\n${lastAssistant}`;
  const out: Suggestion[] = [];
  const push = (s: Suggestion) => {
    if (!out.includes(s)) out.push(s);
  };

  for (const pool of POOLS) {
    if (pool.match.test(basis)) pool.items.forEach(push);
  }

  // Suggestions liées aux données réellement disponibles
  if (report) {
    const pseudo = report.author?.uniqueId;
    if (pseudo) push(`👤 Que changer sur le compte @${pseudo} ?`);
    if (report.video) {
      push("🎬 Pourquoi cette vidéo fonctionne ?");
      push("📊 Quel facteur a le plus joué ?");
      push("🚀 Comment reproduire ce résultat ?");
      push("⚠️ Qu'est-ce qui a freiné cette vidéo ?");
      push("🆚 Compare-la à mes autres vidéos");
    }
    if (report.recent?.length) push("🏆 Quelle est ma meilleure vidéo et pourquoi ?");
    if (report.niche?.name) push(`🎯 Comment progresser dans la niche ${report.niche.name} ?`);
  }


  GENERIC.forEach(push);

  const askedSet = new Set(asked.map((a) => a.toLowerCase().trim()));
  const fresh = out.filter((s) => !askedSet.has(s.toLowerCase().trim()));
  const list = fresh.length >= 4 ? fresh : out;
  return list.slice(0, 6);
}

export const START_SUGGESTIONS = START;
