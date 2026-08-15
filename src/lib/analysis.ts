export type VideoEntry = {
  id: string;
  title: string;
  url?: string;
  description: string;
  date: string; // yyyy-mm-dd
  views: number;
  likes: number;
  comments: number;
  shares: number;
  saves: number;
  followers: number; // abonnés au moment de la publi
};

export type Scored = VideoEntry & {
  engagement: number; // %
  reach: number; // vues / abonnés
  shareRate: number;
  saveRate: number;
  score: number; // 0-100
  verdict: string;
  hashtags: string[];
  advices: string[];
};

const clamp = (n: number, min = 0, max = 100) => Math.max(min, Math.min(max, n));

export function extractHashtags(text: string): string[] {
  return Array.from(
    new Set((text.match(/#[\p{L}\p{N}_]+/gu) ?? []).map((h) => h.toLowerCase())),
  );
}

export const NICHES: { name: string; keywords: string[] }[] = [
  { name: "Humour / Sketch", keywords: ["drole", "drôle", "humour", "sketch", "blague", "rire", "fyp", "comedie", "comédie"] },
  { name: "Fitness / Sport", keywords: ["fitness", "muscu", "sport", "gym", "workout", "abdos", "running", "proteine", "protéine"] },
  { name: "Beauté / Mode", keywords: ["makeup", "maquillage", "beaute", "beauté", "skincare", "mode", "outfit", "ootd", "coiffure"] },
  { name: "Business / Argent", keywords: ["business", "argent", "money", "entrepreneur", "ecommerce", "dropshipping", "freelance", "investir", "finance"] },
  { name: "Tech / IA", keywords: ["tech", "ia", "ai", "code", "dev", "iphone", "app", "logiciel", "chatgpt"] },
  { name: "Cuisine / Food", keywords: ["cuisine", "recette", "food", "resto", "manger", "gateau", "gâteau", "chef"] },
  { name: "Voyage / Lifestyle", keywords: ["voyage", "travel", "vlog", "lifestyle", "routine", "hotel", "plage", "aventure"] },
  { name: "Gaming", keywords: ["gaming", "game", "fortnite", "minecraft", "gta", "jeu", "twitch", "setup"] },
  { name: "Éducation / Astuces", keywords: ["astuce", "tuto", "apprendre", "conseil", "savoir", "explication", "etude", "école", "ecole"] },
  { name: "Musique / Danse", keywords: ["musique", "music", "danse", "dance", "chanson", "son", "beat", "rap"] },
];

export const HASHTAG_BANK: Record<string, string[]> = {
  "Humour / Sketch": ["#humour", "#sketch", "#pourtoi", "#drole", "#fyp"],
  "Fitness / Sport": ["#fitness", "#muscu", "#transformation", "#gymtok", "#motivation"],
  "Beauté / Mode": ["#makeup", "#skincare", "#ootd", "#beautytok", "#modefemme"],
  "Business / Argent": ["#business", "#entrepreneur", "#argentenligne", "#mindset", "#ecommerce"],
  "Tech / IA": ["#tech", "#ia", "#astucetech", "#apps", "#techtok"],
  "Cuisine / Food": ["#recette", "#foodtok", "#cuisinefacile", "#gourmand", "#food"],
  "Voyage / Lifestyle": ["#voyage", "#travel", "#vlog", "#lifestyle", "#roadtrip"],
  Gaming: ["#gaming", "#gamertok", "#gameplay", "#setup", "#jeuxvideo"],
  "Éducation / Astuces": ["#astuce", "#tuto", "#apprendresurtiktok", "#conseil", "#savoir"],
  "Musique / Danse": ["#musique", "#danse", "#dancechallenge", "#son", "#coverchallenge"],
  Générique: ["#pourtoi", "#fyp", "#viral", "#tiktokfrance", "#tendance"],
};

export function detectNiche(videos: VideoEntry[]) {
  const text = videos.map((v) => `${v.title} ${v.description}`).join(" ").toLowerCase();
  const scores = NICHES.map((n) => ({
    name: n.name,
    hits: n.keywords.reduce((acc, k) => acc + (text.includes(k) ? 1 : 0), 0),
  })).sort((a, b) => b.hits - a.hits);
  const total = scores.reduce((a, b) => a + b.hits, 0) || 1;
  const top = scores[0];
  return {
    name: top && top.hits > 0 ? top.name : "Non identifiée",
    confidence: Math.round(((top?.hits ?? 0) / total) * 100),
    ranking: scores.filter((s) => s.hits > 0).slice(0, 3),
  };
}

export function scoreVideo(v: VideoEntry): Scored {
  const views = Math.max(v.views, 1);
  const engagement = ((v.likes + v.comments + v.shares + v.saves) / views) * 100;
  const shareRate = (v.shares / views) * 100;
  const saveRate = (v.saves / views) * 100;
  const commentRate = (v.comments / views) * 100;
  const reach = v.followers > 0 ? v.views / v.followers : v.views / 1000;

  const engPts = clamp((engagement / 12) * 40, 0, 40);
  const sharePts = clamp((shareRate / 1.5) * 25, 0, 25);
  const savePts = clamp((saveRate / 2) * 15, 0, 15);
  const commentPts = clamp((commentRate / 1) * 10, 0, 10);
  const reachPts = clamp((reach / 5) * 10, 0, 10);

  const score = Math.round(engPts + sharePts + savePts + commentPts + reachPts);

  const verdict =
    score >= 75
      ? "Fort potentiel de percée"
      : score >= 55
        ? "Bon signal, à pousser"
        : score >= 35
          ? "Moyen, à retravailler"
          : "Faible, change l'accroche";

  const advices: string[] = [];
  if (shareRate < 0.5) advices.push("Peu de partages : ajoute une punchline ou une info que les gens veulent envoyer à un ami.");
  if (saveRate < 0.5) advices.push("Peu d'enregistrements : rends la vidéo utile (liste, tuto, astuce) pour être sauvegardée.");
  if (commentRate < 0.3) advices.push("Peu de commentaires : termine par une question ou un avis clivant.");
  if (reach < 1 && v.followers > 0) advices.push("Tu touches moins que ton audience : les 3 premières secondes ne retiennent pas.");
  if (engagement > 10) advices.push("Excellent engagement : republie un format similaire dans les 48h.");
  const tags = extractHashtags(`${v.title} ${v.description}`);
  if (tags.length < 3) advices.push("Ajoute 3 à 5 hashtags : 1 large, 2 de niche, 1 de tendance.");
  if (tags.length > 8) advices.push("Trop de hashtags : garde-en 5 maximum, ciblés.");

  return {
    ...v,
    engagement,
    reach,
    shareRate,
    saveRate,
    score,
    verdict,
    hashtags: tags,
    advices,
  };
}

export function analyzeHashtags(videos: Scored[]) {
  const map = new Map<string, { tag: string; uses: number; views: number; score: number }>();
  for (const v of videos) {
    for (const t of v.hashtags) {
      const cur = map.get(t) ?? { tag: t, uses: 0, views: 0, score: 0 };
      cur.uses += 1;
      cur.views += v.views;
      cur.score += v.score;
      map.set(t, cur);
    }
  }
  return Array.from(map.values())
    .map((h) => ({ ...h, avgViews: Math.round(h.views / h.uses), avgScore: Math.round(h.score / h.uses) }))
    .sort((a, b) => b.avgScore - a.avgScore);
}

export function accountEvolution(videos: Scored[]) {
  const sorted = [...videos].sort((a, b) => a.date.localeCompare(b.date));
  const half = Math.floor(sorted.length / 2);
  const first = sorted.slice(0, half || 1);
  const last = sorted.slice(half || 1);
  const avg = (arr: Scored[], k: (v: Scored) => number) =>
    arr.length ? arr.reduce((a, b) => a + k(b), 0) / arr.length : 0;

  const viewsBefore = avg(first, (v) => v.views);
  const viewsAfter = avg(last, (v) => v.views);
  const scoreBefore = avg(first, (v) => v.score);
  const scoreAfter = avg(last, (v) => v.score);
  const pct = (a: number, b: number) => (a === 0 ? 0 : Math.round(((b - a) / a) * 100));

  const best = [...sorted].sort((a, b) => b.score - a.score)[0];
  const worst = [...sorted].sort((a, b) => a.score - b.score)[0];

  return {
    series: sorted.map((v) => ({
      date: v.date || "—",
      vues: v.views,
      score: v.score,
      engagement: Number(v.engagement.toFixed(2)),
    })),
    viewsTrend: pct(viewsBefore, viewsAfter),
    scoreTrend: pct(scoreBefore, scoreAfter),
    avgScore: Math.round(avg(sorted, (v) => v.score)),
    avgEngagement: Number(avg(sorted, (v) => v.engagement).toFixed(2)),
    best,
    worst,
  };
}

export function suggestHashtags(niche: string, used: string[]) {
  const bank = [...(HASHTAG_BANK[niche] ?? []), ...(HASHTAG_BANK["Générique"] ?? [])];
  return Array.from(new Set(bank)).filter((t) => !used.includes(t)).slice(0, 8);
}
