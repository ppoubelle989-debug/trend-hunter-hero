import {
  detectNiche,
  extractHashtags,
  scoreVideo,
  suggestHashtags,
  type VideoEntry,
} from "./analysis";
import type { Scraped, ScrapedAuthor } from "./tiktok.types";

export type Report = {
  kind: "video" | "profile";
  url: string;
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
  video?: {
    id: string;
    desc: string;
    cover: string;
    music: string;
    duration: number;
    publishedAt: string;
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

export function buildReport(scraped: Scraped): Report {
  if (scraped.kind === "profile") {
    const text = `${scraped.author.nickname} ${scraped.author.signature}`;
    const niche = detectNiche([
      { title: scraped.author.nickname, description: scraped.author.signature } as VideoEntry,
    ]);
    const { block, tags } = accountBlock(scraped.author, text);
    return {
      kind: "profile",
      url: scraped.url,
      author: scraped.author,
      niche,
      suggestedHashtags: suggestHashtags(niche.name, tags),
      account: block,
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

  return {
    kind: "video",
    url: scraped.url,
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
