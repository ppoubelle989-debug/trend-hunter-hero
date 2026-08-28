import {
  detectNiche,
  extractHashtags,
  scoreVideo,
  suggestHashtags,
  type VideoEntry,
} from "./analysis";
import type { ProfileVideo, Scraped, ScrapedAuthor } from "./tiktok.types";
import { detectShadowban, type ShadowbanBlock } from "./shadowban";
import { buildQuality, type QualityBlock } from "./data-quality";

export type TopVideoItem = {
  id: string;
  desc: string;
  cover: string;
  views: number;
  likes: number;
  engagement: number;
  duration: number;
  hashtags: string[];
  reason: string;
};

export type Report = {
  kind: "video" | "profile";
  url: string;
  fetchedAt: string;
  quality: QualityBlock;
  author: ScrapedAuthor;
  niche: { name: string; confidence: number; ranking: { name: string; hits: number }[] };
  suggestedHashtags: string[];
  account: {
    avgLikesPerVideo: number;
    likesPerFollower: number;
    followerRatio: number;
    consistency: string;
    grade: string;
    insights: string[];
  };
  recent?: {
    id: string;
    url: string;
    desc: string;
    cover: string;
    publishedAt: string;
    createTime: number;
    views: number;
    likes: number;
    comments: number;
    shares: number;
    saves: number;
    engagement: number;
    score: number;
    verdict: string;
    hashtags: string[];
    enriched: boolean;
  }[];
  timing?:
    | {
        best: string;
        slots: { label: string; avgViews: number; count: number }[];
        days: { label: string; avgViews: number; count: number }[];
      }
    | undefined;
  hashtagStats?: { tag: string; count: number; avgViews: number; lift: number }[] | undefined;
  monetization?:
    | {
        followers: number;
        missing: number;
        reached: boolean;
        avgViews: number;
        viewsPerMonth: number;
        newFollowersPerVideo: number;
        videosNeeded: number;
        weeksNeeded: number;
        postsPerWeek: number;
        requirements: { label: string; done: boolean; detail: string }[];
        steps: string[];
      }
    | undefined;
  tips?: string[];
  shadowban?: ShadowbanBlock | undefined;
  topVideos?:
    | {
        byViews: TopVideoItem[];
        byEngagement: TopVideoItem[];
        byShares: TopVideoItem[];
        patterns: { label: string; value: string }[];
        takeaways: string[];
      }
    | undefined;

  video?: {
    id: string;
    desc: string;
    cover: string;
    music: string;
    duration: number;
    publishedAt: string;
    createTime: number;
    hashtags: string[];
    views: number;
    likes: number;
    comments: number;
    shares: number;
    saves: number;
    engagement: number;
    shareRate: number;
    saveRate: number;
    reach: number;
    score: number;
    verdict: string;
    advices: string[];
    breakdown: { label: string; value: number; max: number }[];
  };
};

function accountBlock(author: ScrapedAuthor, text: string) {
  const avgLikesPerVideo = author.videoCount ? Math.round(author.hearts / author.videoCount) : 0;
  const likesPerFollower = author.followers ? author.hearts / author.followers : 0;
  const followerRatio = author.following ? author.followers / author.following : author.followers;

  const insights: string[] = [];
  if (avgLikesPerVideo > 0 && author.followers > 0) {
    const rate = (avgLikesPerVideo / author.followers) * 100;
    insights.push(
      rate >= 10
        ? `Chaque vidéo fait en moyenne ${rate.toFixed(1)}% de likes par rapport aux abonnés : l'audience est très active.`
        : rate >= 3
          ? `Environ ${rate.toFixed(1)}% de tes abonnés likent une vidéo : c'est sain, continue le même format.`
          : `Seulement ${rate.toFixed(1)}% de tes abonnés likent une vidéo : ton audience s'est diluée, recentre le contenu.`,
    );
  }
  if (author.videoCount < 30)
    insights.push(`${author.videoCount} vidéos publiées : le volume est encore faible, vise 4 à 5 posts par semaine.`);
  else insights.push(`${author.videoCount} vidéos publiées : le volume est bon, joue maintenant sur la qualité des accroches.`);
  if (!author.signature) insights.push("Bio vide : ajoute en une ligne ce que l'on gagne à te suivre.");
  else if (author.signature.length < 30) insights.push("Bio très courte : précise ta promesse et ton rythme de publication.");
  if (author.following > author.followers && author.followers > 0)
    insights.push("Tu suis plus de comptes que tu n'as d'abonnés : ça abaisse la perception de crédibilité.");

  const likeRate = author.followers ? (avgLikesPerVideo / author.followers) * 100 : 0;
  const grade =
    likeRate >= 10 ? "Compte en forte traction" : likeRate >= 3 ? "Compte sain" : likeRate > 0 ? "Compte à relancer" : "Données insuffisantes";

  const tags = extractHashtags(text);
  return {
    block: {
      avgLikesPerVideo,
      likesPerFollower: Number(likesPerFollower.toFixed(2)),
      followerRatio: Number(followerRatio.toFixed(2)),
      consistency: author.videoCount >= 30 ? "Régulier" : "Irrégulier / débutant",
      grade,
      insights,
    },
    tags,
  };
}


function profileTips(
  author: ScrapedAuthor,
  recent: { views: number; likes: number; comments: number; shares: number; saves: number; desc: string; hashtags: string[]; enriched: boolean; publishedAt: string }[],
  niche: string,
): string[] {
  const tips: string[] = [];
  const scored = recent.filter((r) => r.enriched && r.views > 0);
  if (scored.length === 0) {
    tips.push("Publie régulièrement et relance l'analyse : les stats détaillées des vidéos arrivent quelques heures après publication.");
    return tips;
  }
  const avgViews = scored.reduce((a, r) => a + r.views, 0) / scored.length;
  const best = [...scored].sort((a, b) => b.views - a.views)[0]!;
  const worst = [...scored].sort((a, b) => a.views - b.views)[0]!;
  const eng =
    scored.reduce((a, r) => a + (r.likes + r.comments + r.shares + r.saves) / Math.max(r.views, 1), 0) /
    scored.length;
  const commentRate = scored.reduce((a, r) => a + r.comments / Math.max(r.views, 1), 0) / scored.length;
  const shareRate = scored.reduce((a, r) => a + r.shares / Math.max(r.views, 1), 0) / scored.length;
  const saveRate = scored.reduce((a, r) => a + r.saves / Math.max(r.views, 1), 0) / scored.length;

  tips.push(
    `Moyenne de ${Math.round(avgViews).toLocaleString("fr-FR")} vues sur les ${scored.length} dernières vidéos. Ta meilleure fait x${(best.views / Math.max(avgViews, 1)).toFixed(1)} la moyenne : reprends son accroche et son format.`,
  );
  if (best.views > worst.views * 3)
    tips.push(
      `Écart énorme entre ta meilleure (${best.views.toLocaleString("fr-FR")} vues) et ta plus faible (${worst.views.toLocaleString("fr-FR")} vues) : arrête le format de la moins bonne et double sur celui qui marche.`,
    );
  tips.push(
    eng * 100 >= 8
      ? `Engagement moyen de ${(eng * 100).toFixed(1)}% : très bon, pousse maintenant le volume (1 vidéo/jour).`
      : `Engagement moyen de ${(eng * 100).toFixed(1)}% : vise 8%+ en posant une question claire dans les 3 premières secondes.`,
  );
  if (shareRate * 100 < 0.5)
    tips.push("Peu de partages : ajoute une info utile ou drôle à envoyer à un ami, c'est le signal n°1 de l'algorithme.");
  if (saveRate * 100 < 0.8)
    tips.push("Peu d'enregistrements : transforme un post en tuto/liste (\"3 astuces pour…\"), c'est ce qu'on sauvegarde.");
  if (commentRate * 100 < 0.4)
    tips.push("Peu de commentaires : termine par une question fermée (A ou B) plutôt qu'un simple \"dis-moi tout\".");
  const noTags = scored.filter((r) => r.hashtags.length === 0).length;
  if (noTags > 0)
    tips.push(`${noTags} vidéo(s) sans hashtag : mets-en 3 à 5 ciblés ${niche !== "Non identifiée" ? `sur la niche ${niche}` : "sur ton sujet"}.`);
  const shortDesc = scored.filter((r) => r.desc.trim().length < 15).length;
  if (shortDesc > 0)
    tips.push(`${shortDesc} vidéo(s) avec une description quasi vide : écris une phrase d'accroche, elle sert au référencement TikTok.`);
  const dates = scored.map((r) => r.publishedAt).filter(Boolean).sort();
  if (dates.length >= 2) {
    const days = (new Date(dates[dates.length - 1]!).getTime() - new Date(dates[0]!).getTime()) / 86400000;
    const perWeek = days > 0 ? (dates.length / days) * 7 : dates.length;
    tips.push(
      perWeek >= 4
        ? `Rythme de ~${perWeek.toFixed(1)} vidéos/semaine : bon rythme, garde-le stable.`
        : `Rythme de ~${perWeek.toFixed(1)} vidéos/semaine : monte à 4-5 pour donner plus de chances à l'algorithme.`,
    );
  }
  if (author.followers > 0 && avgViews < author.followers * 0.2)
    tips.push("Tes vidéos touchent moins de 20% de tes abonnés : tes 3 premières secondes ne retiennent pas, coupe l'intro.");
  return tips;
}

function monetizationBlock(
  author: ScrapedAuthor,
  recent: { views: number; likes: number; comments: number; shares: number; saves: number; enriched: boolean; publishedAt: string }[],
) {
  const scored = recent.filter((r) => r.enriched && r.views > 0);
  const followers = author.followers;
  const missing = Math.max(0, 10000 - followers);
  const avgViews = scored.length ? scored.reduce((a, r) => a + r.views, 0) / scored.length : 0;

  const dates = scored.map((r) => r.publishedAt).filter(Boolean).sort();
  let postsPerWeek = 0;
  if (dates.length >= 2) {
    const days = (new Date(dates[dates.length - 1]!).getTime() - new Date(dates[0]!).getTime()) / 86400000;
    postsPerWeek = days > 0 ? Number(((dates.length / days) * 7).toFixed(1)) : dates.length;
  }
  const plannedPerWeek = Math.max(postsPerWeek, 4);

  // Hypothèse transparente : ~1,2% des vues d'une vidéo se transforment en abonné.
  const newFollowersPerVideo = Math.round(avgViews * 0.012);
  const videosNeeded = newFollowersPerVideo > 0 ? Math.ceil(missing / newFollowersPerVideo) : 0;
  const weeksNeeded = videosNeeded > 0 ? Math.ceil(videosNeeded / plannedPerWeek) : 0;
  const viewsPerMonth = Math.round(avgViews * plannedPerWeek * 4.3);

  const requirements = [
    {
      label: "10 000 abonnés",
      done: followers >= 10000,
      detail:
        followers >= 10000
          ? `${followers.toLocaleString("fr-FR")} abonnés : critère validé.`
          : `${followers.toLocaleString("fr-FR")} abonnés, il t'en manque ${missing.toLocaleString("fr-FR")}.`,
    },
    {
      label: "100 000 vues sur 30 jours",
      done: viewsPerMonth >= 100000,
      detail:
        avgViews > 0
          ? `À ton rythme actuel : ~${viewsPerMonth.toLocaleString("fr-FR")} vues/30 jours.`
          : "Pas encore assez de données de vues sur tes vidéos récentes.",
    },
    {
      label: "Vidéos de plus d'1 minute",
      done: false,
      detail: "Le programme Creator Rewards ne paie que les vidéos qualifiées de plus d'1 minute.",
    },
    {
      label: "Compte conforme et 18+",
      done: true,
      detail: "Pas de contenu réutilisé ni de violation des règles, sinon les vidéos sont exclues.",
    },
  ];

  const steps: string[] = [];
  if (followers >= 10000) {
    steps.push("Tu as le palier abonnés : active la monétisation dans TikTok Studio > Creator Rewards et bascule sur des vidéos de 1 à 3 minutes.");
  } else if (newFollowersPerVideo > 0) {
    steps.push(
      `Avec ~${Math.round(avgViews).toLocaleString("fr-FR")} vues/vidéo, tu gagnes environ ${newFollowersPerVideo} abonnés par vidéo : il te faut ~${videosNeeded} vidéos, soit ~${weeksNeeded} semaines à ${plannedPerWeek} publications/semaine.`,
    );
  } else {
    steps.push("Pas encore assez de vues mesurables : publie 4 à 5 vidéos cette semaine puis relance l'analyse pour obtenir une estimation chiffrée.");
  }
  if (postsPerWeek > 0 && postsPerWeek < 4)
    steps.push(`Tu publies ~${postsPerWeek} fois/semaine : passe à 5 publications, c'est le levier n°1 avant 10k.`);
  steps.push("Fais une série numérotée (Ep. 1, 2, 3…) sur un seul sujet : c'est ce qui transforme un spectateur en abonné.");
  steps.push("Ajoute un appel à l'abonnement lié à la suite (\"la partie 2 demain\") plutôt qu'un \"abonne-toi\" générique.");
  steps.push("Passe tes meilleures vidéos en format long (60 s+) : c'est obligatoire pour être payé, autant prendre l'habitude maintenant.");
  if (avgViews > 0 && viewsPerMonth < 100000)
    steps.push(
      `Tu es à ~${viewsPerMonth.toLocaleString("fr-FR")} vues/30 jours : il faut ${Math.max(0, 100000 - viewsPerMonth).toLocaleString("fr-FR")} vues de plus, soit ~${Math.ceil(Math.max(0, 100000 - viewsPerMonth) / Math.max(avgViews, 1))} vidéos supplémentaires au même niveau.`,
    );
  steps.push("En attendant 10k : les LIVE sont accessibles dès 1 000 abonnés et rapportent des cadeaux, et l'affiliation TikTok Shop paie sans palier d'abonnés.");

  return {
    followers,
    missing,
    reached: followers >= 10000,
    avgViews: Math.round(avgViews),
    viewsPerMonth,
    newFollowersPerVideo,
    videosNeeded,
    weeksNeeded,
    postsPerWeek: plannedPerWeek,
    requirements,
    steps,
  };
}

type RecentItem = { createTime: number; views: number; hashtags: string[]; enriched: boolean };

const SLOTS: [string, number, number][] = [
  ["6h-9h", 6, 9],
  ["9h-12h", 9, 12],
  ["12h-15h", 12, 15],
  ["15h-18h", 15, 18],
  ["18h-21h", 18, 21],
  ["21h-00h", 21, 24],
  ["00h-6h", 0, 6],
];


function timingBlock(recent: RecentItem[]) {
  const usable = recent.filter((r) => r.createTime > 0 && r.views > 0);
  if (usable.length < 2) return undefined;

  const bucket = (keyOf: (d: Date) => string) => {
    const map = new Map<string, { total: number; count: number }>();
    for (const r of usable) {
      const k = keyOf(new Date(r.createTime * 1000));
      const cur = map.get(k) ?? { total: 0, count: 0 };
      map.set(k, { total: cur.total + r.views, count: cur.count + 1 });
    }
    return [...map.entries()]
      .map(([label, x]) => ({ label, avgViews: Math.round(x.total / x.count), count: x.count }))
      .sort((a, b) => b.avgViews - a.avgViews);
  };

  const parisHour = (d: Date) =>
    Number(new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", hour: "2-digit", hour12: false }).format(d));
  const parisDay = (d: Date) =>
    new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", weekday: "long" }).format(d);

  const slots = bucket((d) => {
    const h = parisHour(d);
    return SLOTS.find(([, a, b]) => h >= a && h < b)?.[0] ?? "00h-6h";
  });
  const days = bucket((d) => {
    const label = parisDay(d);
    return label.charAt(0).toUpperCase() + label.slice(1);
  });
  const best =
    slots[0] && days[0]
      ? `Sur ${usable.length} vidéos analysées, tes meilleures vues arrivent le ${days[0].label.toLowerCase()} sur le créneau ${slots[0].label} (${slots[0].avgViews.toLocaleString("fr-FR")} vues en moyenne).`
      : "Pas assez de publications pour dégager un créneau fiable.";

  return { best, slots, days };
}

function hashtagBlock(recent: RecentItem[]) {
  const usable = recent.filter((r) => r.enriched && r.views > 0);
  if (usable.length < 2) return undefined;
  const global = usable.reduce((a, r) => a + r.views, 0) / usable.length;
  const map = new Map<string, { total: number; count: number }>();
  for (const r of usable)
    for (const tag of new Set(r.hashtags.map((h) => h.toLowerCase()))) {
      const cur = map.get(tag) ?? { total: 0, count: 0 };
      map.set(tag, { total: cur.total + r.views, count: cur.count + 1 });
    }
  return [...map.entries()]
    .filter(([, x]) => x.count >= 2)
    .map(([tag, x]) => {
      const avgViews = Math.round(x.total / x.count);
      return { tag, count: x.count, avgViews, lift: Number((avgViews / Math.max(global, 1)).toFixed(2)) };
    })
    .sort((a, b) => b.lift - a.lift)
    .slice(0, 12);
}


function topVideosBlock(
  recent: {
    id: string;
    desc: string;
    cover: string;
    views: number;
    likes: number;
    comments: number;
    shares: number;
    saves: number;
    engagement: number;
    duration: number;
    hashtags: string[];
    enriched: boolean;
    publishedAt: string;
  }[],
) {
  const usable = recent.filter((r) => r.enriched && r.views > 0);
  if (usable.length < 2) return undefined;

  const byViews = [...usable].sort((a, b) => b.views - a.views).slice(0, 3);
  const byEngagement = [...usable].sort((a, b) => b.engagement - a.engagement).slice(0, 3);
  const byShares = [...usable]
    .sort((a, b) => b.shares / Math.max(b.views, 1) - a.shares / Math.max(a.views, 1))
    .slice(0, 3);

  const avgDurationTop =
    byViews.reduce((a, r) => a + r.duration, 0) / Math.max(byViews.length, 1);
  const avgDurationAll =
    usable.reduce((a, r) => a + r.duration, 0) / Math.max(usable.length, 1);

  const tagCounts = new Map<string, number>();
  for (const r of byViews) {
    for (const tag of new Set(r.hashtags.map((h) => h.toLowerCase()))) {
      tagCounts.set(tag, (tagCounts.get(tag) ?? 0) + 1);
    }
  }
  const topTags = [...tagCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([tag]) => tag);

  const avgDescLength =
    usable.reduce((a, r) => a + r.desc.replace(/#/g, "").trim().length, 0) /
    Math.max(usable.length, 1);
  const bestDescLength =
    byViews.reduce((a, r) => a + r.desc.replace(/#/g, "").trim().length, 0) /
    Math.max(byViews.length, 1);

  const toItem = (r: (typeof usable)[number], reason: string): TopVideoItem => ({
    id: r.id,
    desc: r.desc,
    cover: r.cover,
    views: r.views,
    likes: r.likes,
    engagement: r.engagement,
    duration: r.duration,
    hashtags: r.hashtags,
    reason,
  });

  const patterns: { label: string; value: string }[] = [
    {
      label: "Durée moyenne des tops",
      value: `${Math.round(avgDurationTop)} s${avgDurationTop > avgDurationAll ? " (plus long que ta moyenne)" : ""}`,
    },
    {
      label: "Hashtags les plus récurrents",
      value: topTags.length ? topTags.map((t) => `#${t.replace(/^#/, "")}`).join(" ") : "Aucun pattern clair",
    },
    {
      label: "Longueur description",
      value: `~${Math.round(bestDescLength)} caractères`,
    },
    {
      label: "Moyenne vues top 3",
      value: `${Math.round(byViews.reduce((a, r) => a + r.views, 0) / byViews.length).toLocaleString("fr-FR")}`,
    },
  ];

  const takeaways: string[] = [];
  const best = byViews[0]!;
  const worst = [...usable].sort((a, b) => a.views - b.views)[0]!;
  if (best.views > worst.views * 2) {
    takeaways.push(
      `Ta vidéo la plus vue fait x${(best.views / Math.max(worst.views, 1)).toFixed(1)} ta plus faible : c'est le format "${best.desc.slice(0, 40).trim() || "sans titre"}" qu'il faut reproduire.`,
    );
  }
  if (avgDurationTop > avgDurationAll * 1.2) {
    takeaways.push(
      `Tes tops vidéos durent ${Math.round(avgDurationTop)} s en moyenne, soit plus long que ta moyenne (${Math.round(avgDurationAll)} s) : TikTok retient mieux quand il y a du contenu à raconter.`,
    );
  } else if (avgDurationTop < avgDurationAll * 0.8) {
    takeaways.push(
      `Tes tops vidéos sont plus courtes (${Math.round(avgDurationTop)} s) : l'accroche rapide semble être ton format gagnant.`,
    );
  }
  if (topTags.length > 0) {
    takeaways.push(
      `Les hashtags ${topTags.map((t) => `#${t.replace(/^#/, "")}`).join(" ")} reviennent dans tes meilleures vidéos : garde-les ou teste des variantes proches.`,
    );
  }
  const bestEng = byEngagement[0];
  if (bestEng && bestEng.id !== best.id) {
    takeaways.push(
      `La vidéo "${bestEng.desc.slice(0, 40).trim() || "sans titre"}" a le meilleur engagement (${bestEng.engagement}%) : elle crée plus de réaction que de vues, reprends son angle.`,
    );
  }
  const bestShare = byShares[0];
  if (bestShare && bestShare.shares > 0) {
    takeaways.push(
      `La vidéo "${bestShare.desc.slice(0, 40).trim() || "sans titre"}" est la plus partagée : c'est le type d'info utile ou drôle qu'on envoie à un ami.`,
    );
  }
  if (avgDescLength > 120) {
    takeaways.push("Tes descriptions sont longues : raccourcis la légende et place l'essentiel dans les 3 premières secondes.");
  } else if (avgDescLength < 20) {
    takeaways.push("Tes descriptions sont très courtes : ajoute une phrase d'accroche ou une question pour le référencement.");
  }

  return {
    byViews: byViews.map((r, i) =>
      toItem(r, i === 0 ? "Vidéo la plus vue" : `Top ${i + 1} vues`),
    ),
    byEngagement: byEngagement.map((r, i) =>
      toItem(r, i === 0 ? "Meilleur engagement" : `Top ${i + 1} engagement`),
    ),
    byShares: byShares.map((r, i) =>
      toItem(r, i === 0 ? "La plus partagée" : `Top ${i + 1} partages`),
    ),
    patterns,
    takeaways,
  };
}


export function buildReport(scraped: Scraped): Report {
  if (scraped.kind === "profile") {
    const vids = scraped.videos ?? [];
    const entries: VideoEntry[] = vids.map((v: ProfileVideo) => ({
      id: v.id,
      title: v.desc.slice(0, 80),
      url: v.url,
      description: `${v.desc} ${v.hashtags.join(" ")}`,
      date: v.createTime ? new Date(v.createTime * 1000).toISOString().slice(0, 10) : "",
      views: v.views,
      likes: v.likes,
      comments: v.comments,
      shares: v.shares,
      saves: v.saves,
      followers: scraped.author.followers,
    }));

    const text = `${scraped.author.nickname} ${scraped.author.signature} ${entries
      .map((e) => e.description)
      .join(" ")}`;
    const niche = detectNiche(
      entries.length
        ? entries
        : [{ title: scraped.author.nickname, description: scraped.author.signature } as VideoEntry],
    );
    const { block, tags } = accountBlock(scraped.author, text);

    const recent = vids.map((v, i) => {
      const entry = entries[i]!;
      const s = scoreVideo(entry);
      return {
        id: v.id,
        url: v.url,
        desc: v.desc,
        cover: v.cover,
        publishedAt: entry.date,
        createTime: v.createTime ?? 0,
        duration: v.duration ?? 0,
        views: v.views,
        likes: v.likes,
        comments: v.comments,
        shares: v.shares,
        saves: v.saves,
        engagement: Number(s.engagement.toFixed(2)),
        score: v.enriched ? s.score : 0,
        verdict: v.enriched ? s.verdict : "Stats partielles",
        hashtags: v.hashtags,
        enriched: v.enriched,
      };
    });

    const tips = profileTips(scraped.author, recent, niche.name);
    const timing = timingBlock(recent);
    const hashtagStats = hashtagBlock(recent);
    const topVideos = topVideosBlock(recent);
    const monetization = monetizationBlock(scraped.author, recent);
    const shadowban = detectShadowban(scraped.author, recent);


    const fetchedAt = new Date().toISOString();

    return {
      kind: "profile",
      url: scraped.url,
      fetchedAt,
      quality: buildQuality({
        kind: "profile",
        url: scraped.url,
        fetchedAt,
        author: scraped.author,
        recent,
        niche,
      }),
      author: scraped.author,
      niche,
      suggestedHashtags: suggestHashtags(niche.name, tags),
      account: block,
      recent,
      timing,
      hashtagStats,
      topVideos,
      shadowban,
      monetization,
      tips,
    };
  }


  const entry: VideoEntry = {
    id: scraped.id,
    title: scraped.desc.slice(0, 80),
    url: scraped.url,
    description: `${scraped.desc} ${scraped.hashtags.join(" ")}`,
    date: new Date(scraped.createTime * 1000).toISOString().slice(0, 10),
    views: scraped.views,
    likes: scraped.likes,
    comments: scraped.comments,
    shares: scraped.shares,
    saves: scraped.saves,
    followers: scraped.author.followers,
  };
  const s = scoreVideo(entry);
  const niche = detectNiche([entry]);
  const { block } = accountBlock(scraped.author, entry.description);

  const advices = [...s.advices];
  if (scraped.duration > 0 && scraped.duration < 8)
    advices.push("Vidéo très courte : ajoute une seconde info pour augmenter le temps de visionnage total.");
  if (scraped.duration > 60)
    advices.push("Vidéo longue : place un rebondissement toutes les 10 secondes pour tenir la rétention.");

  const fetchedAt = new Date().toISOString();

  return {
    kind: "video",
    url: scraped.url,
    fetchedAt,
    quality: buildQuality({
      kind: "video",
      url: scraped.url,
      fetchedAt,
      author: scraped.author,
      recent: [],
      video: {
        views: scraped.views,
        likes: scraped.likes,
        comments: scraped.comments,
        shares: scraped.shares,
        saves: scraped.saves,
        duration: scraped.duration,
        cover: scraped.cover,
      },
      niche,
    }),
    author: scraped.author,
    niche,
    suggestedHashtags: suggestHashtags(niche.name, scraped.hashtags),
    account: block,
    video: {
      id: scraped.id,
      desc: scraped.desc,
      cover: scraped.cover,
      music: scraped.music,
      duration: scraped.duration,
      publishedAt: entry.date,
      createTime: scraped.createTime ?? 0,
      hashtags: scraped.hashtags,
      views: scraped.views,
      likes: scraped.likes,
      comments: scraped.comments,
      shares: scraped.shares,
      saves: scraped.saves,
      engagement: Number(s.engagement.toFixed(2)),
      shareRate: Number(s.shareRate.toFixed(2)),
      saveRate: Number(s.saveRate.toFixed(2)),
      reach: Number(s.reach.toFixed(2)),
      score: s.score,
      verdict: s.verdict,
      advices,
      breakdown: [
        { label: "Engagement", value: Math.min(100, (s.engagement / 12) * 100), max: 100 },
        { label: "Partages", value: Math.min(100, (s.shareRate / 1.5) * 100), max: 100 },
        { label: "Enregistrements", value: Math.min(100, (s.saveRate / 2) * 100), max: 100 },
        {
          label: "Commentaires",
          value: Math.min(100, ((scraped.comments / Math.max(scraped.views, 1)) * 100) / 1 * 100),
          max: 100,
        },
        { label: "Portée / abonnés", value: Math.min(100, (s.reach / 5) * 100), max: 100 },
      ],
    },
  };
}
