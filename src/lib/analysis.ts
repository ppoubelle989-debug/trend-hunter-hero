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
  { name: "Humour / Sketch", keywords: ["drole", "humour", "sketch", "blague", "rire", "comedie", "parodie", "humoriste", "lol", "mdr", "punchline"] },
  { name: "Fitness / Sport", keywords: ["fitness", "muscu", "musculation", "sport", "gym", "workout", "abdos", "running", "proteine", "seche", "cardio", "football", "basket", "boxe"] },
  { name: "Beaute / Mode", keywords: ["makeup", "maquillage", "beaute", "skincare", "mode", "outfit", "ootd", "coiffure", "ongles", "parfum", "cheveux", "shein", "haul"] },
  { name: "Business / Argent", keywords: ["business", "argent", "money", "entrepreneur", "ecommerce", "dropshipping", "freelance", "investir", "finance", "crypto", "bourse", "salaire", "cash", "vendre", "client", "clients"] },
  { name: "Tech / IA", keywords: ["tech", "ia", "ai", "intelligence artificielle", "code", "coder", "developpeur", "iphone", "android", "application", "logiciel", "chatgpt", "midjourney", "prompt", "saas", "informatique", "pc gamer"] },
  { name: "Cuisine / Food", keywords: ["cuisine", "recette", "food", "resto", "restaurant", "manger", "gateau", "chef", "patisserie", "burger", "dessert", "cuisiner"] },
  { name: "Voyage / Lifestyle", keywords: ["voyage", "travel", "vlog", "lifestyle", "routine", "hotel", "plage", "aventure", "dubai", "bali", "roadtrip", "expat"] },
  { name: "Gaming", keywords: ["gaming", "gameplay", "fortnite", "minecraft", "gta", "jeu", "jeux", "twitch", "setup", "valorant", "fifa", "console", "gamer"] },
  { name: "Education / Astuces", keywords: ["astuce", "astuces", "tuto", "tutoriel", "apprendre", "conseil", "conseils", "explication", "etude", "etudes", "ecole", "cours", "revision", "bac"] },
  { name: "Musique / Danse", keywords: ["musique", "music", "danse", "dance", "chanson", "chante", "beat", "rap", "clip", "concert", "freestyle", "dj"] },
  { name: "Famille / Couple", keywords: ["couple", "famille", "bebe", "maman", "papa", "enfant", "enfants", "grossesse", "mariage", "relation"] },
  { name: "Animaux", keywords: ["chat", "chien", "chiot", "chaton", "animal", "animaux", "cheval", "veterinaire", "adoption"] },
  { name: "Auto / Moto", keywords: ["voiture", "auto", "moto", "bmw", "mercedes", "audi", "permis", "tuning", "supercar"] },
];

export const HASHTAG_BANK: Record<string, string[]> = {
  "Humour / Sketch": ["#humour", "#sketch", "#pourtoi", "#drole", "#fyp"],
  "Fitness / Sport": ["#fitness", "#muscu", "#transformation", "#gymtok", "#motivation"],
  "Beaute / Mode": ["#makeup", "#skincare", "#ootd", "#beautytok", "#modefemme"],
  "Business / Argent": ["#business", "#entrepreneur", "#argentenligne", "#mindset", "#ecommerce"],
  "Tech / IA": ["#tech", "#ia", "#astucetech", "#apps", "#techtok"],
  "Cuisine / Food": ["#recette", "#foodtok", "#cuisinefacile", "#gourmand", "#food"],
  "Voyage / Lifestyle": ["#voyage", "#travel", "#vlog", "#lifestyle", "#roadtrip"],
  Gaming: ["#gaming", "#gamertok", "#gameplay", "#setup", "#jeuxvideo"],
  "Education / Astuces": ["#astuce", "#tuto", "#apprendresurtiktok", "#conseil", "#savoir"],
  "Musique / Danse": ["#musique", "#danse", "#dancechallenge", "#son", "#coverchallenge"],
  "Famille / Couple": ["#couple", "#famille", "#momtok", "#viedemaman", "#enfants"],
  Animaux: ["#chat", "#chien", "#animaux", "#petsoftiktok", "#dogtok"],
  "Auto / Moto": ["#voiture", "#auto", "#moto", "#cartok", "#tuning"],
  Generique: ["#pourtoi", "#fyp", "#viral", "#tiktokfrance", "#tendance"],
};

function normalize(text: string) {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

function countKeyword(tokens: string[], normText: string, keyword: string) {
  const k = normalize(keyword);
  if (k.includes(" ")) return normText.includes(k) ? 2 : 0;
  return tokens.filter((t) => t === k).length;
}

export function detectNiche(videos: VideoEntry[]) {
  const raw = videos.map((v) => `${v.title} ${v.description}`).join(" ");
  const normText = normalize(raw);
  const tokens = normText.split(" ").filter(Boolean);

  const scores = NICHES.map((n) => ({
    name: n.name,
    hits: n.keywords.reduce((acc, k) => acc + countKeyword(tokens, normText, k), 0),
  })).sort((a, b) => b.hits - a.hits);

  const total = scores.reduce((a, b) => a + b.hits, 0);
  const top = scores[0];
  const second = scores[1];
  const hits = top?.hits ?? 0;

  // Pas assez de signaux exploitables : on n'invente pas une niche.
  if (!top || hits < 2 || total === 0) {
    return {
      name: hits >= 1 && top ? `${top.name} (à confirmer)` : "Non identifiée",
      confidence: hits >= 1 ? 25 : 0,
      ranking: scores.filter((s) => s.hits > 0).slice(0, 3),
    };
  }

  const share = hits / total;
  const margin = second && second.hits > 0 ? hits / (hits + second.hits) : 1;
  const volume = Math.min(1, hits / 6);
  const confidence = Math.round(Math.min(95, share * 45 + margin * 30 + volume * 25));

  return { name: top.name, confidence, ranking: scores.filter((s) => s.hits > 0).slice(0, 3) };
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
