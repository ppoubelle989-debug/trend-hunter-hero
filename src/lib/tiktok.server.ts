const UA =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36";

export type ScrapedVideo = {
  kind: "video";
  id: string;
  url: string;
  desc: string;
  createTime: number;
  duration: number;
  cover: string;
  music: string;
  hashtags: string[];
  views: number;
  likes: number;
  comments: number;
  shares: number;
  saves: number;
  author: ScrapedAuthor;
};

export type ScrapedAuthor = {
  uniqueId: string;
  nickname: string;
  avatar: string;
  signature: string;
  verified: boolean;
  followers: number;
  following: number;
  hearts: number;
  videoCount: number;
};

export type ScrapedProfile = { kind: "profile"; url: string; author: ScrapedAuthor };

export type Scraped = ScrapedVideo | ScrapedProfile;

function num(v: unknown): number {
  const n = typeof v === "string" ? Number(v) : typeof v === "number" ? v : 0;
  return Number.isFinite(n) ? n : 0;
}

function parseUniversalData(html: string): Record<string, any> {
  const match = html.match(
    /id="__UNIVERSAL_DATA_FOR_REHYDRATION__"[^>]*>([\s\S]*?)<\/script>/,
  );
  if (!match || !match[1]) throw new Error("TikTok n'a pas renvoyé de données lisibles.");
  const parsed = JSON.parse(match[1]) as { __DEFAULT_SCOPE__?: Record<string, any> };
  return parsed.__DEFAULT_SCOPE__ ?? {};
}

function toAuthor(user: any, stats: any): ScrapedAuthor {
  return {
    uniqueId: String(user?.uniqueId ?? ""),
    nickname: String(user?.nickname ?? user?.uniqueId ?? ""),
    avatar: String(user?.avatarMedium ?? user?.avatarLarger ?? ""),
    signature: String(user?.signature ?? ""),
    verified: Boolean(user?.verified),
    followers: num(stats?.followerCount),
    following: num(stats?.followingCount),
    hearts: num(stats?.heartCount ?? stats?.heart),
    videoCount: num(stats?.videoCount),
  };
}

export function normalizeTikTokUrl(input: string): { url: string; kind: "video" | "profile" } {
  let raw = input.trim();
  if (!raw) throw new Error("Colle un lien TikTok.");
  if (/^@[\w.]+$/.test(raw)) raw = `https://www.tiktok.com/${raw}`;
  if (!/^https?:\/\//i.test(raw)) raw = `https://${raw}`;

  let u: URL;
  try {
    u = new URL(raw);
  } catch {
    throw new Error("Ce lien n'est pas valide.");
  }
  if (!/tiktok\.com$/i.test(u.hostname.replace(/^www\./i, ""))) {
    throw new Error("Ce n'est pas un lien TikTok.");
  }
  u.search = "";
  const isVideo = /\/video\/\d+/.test(u.pathname) || /^\/t\//.test(u.pathname);
  return { url: u.toString(), kind: isVideo ? "video" : "profile" };
}

async function fetchHtml(url: string): Promise<string> {
  const res = await fetch(url, {
    redirect: "follow",
    headers: {
      "User-Agent": UA,
      Accept: "text/html,application/xhtml+xml",
      "Accept-Language": "fr-FR,fr;q=0.9,en;q=0.8",
    },
  });
  if (!res.ok) {
    throw new Error(
      res.status === 404
        ? "Ce contenu TikTok est introuvable (privé ou supprimé)."
        : `TikTok a refusé la requête (${res.status}). Réessaie dans un instant.`,
    );
  }
  return res.text();
}

export async function scrapeTikTok(input: string): Promise<Scraped> {
  const { url } = normalizeTikTokUrl(input);
  const html = await fetchHtml(url);
  const scope = parseUniversalData(html);

  const detail = scope["webapp.video-detail"];
  const item = detail?.itemInfo?.itemStruct;
  if (item) {
    const stats = item.statsV2 ?? item.stats ?? {};
    const hashtags: string[] = Array.isArray(item.textExtra)
      ? Array.from(
          new Set(
            item.textExtra
              .map((t: any) => String(t?.hashtagName ?? "").trim().toLowerCase())
              .filter(Boolean)
              .map((t: string) => `#${t}`),
          ),
        )
      : [];
    return {
      kind: "video",
      id: String(item.id ?? ""),
      url,
      desc: String(item.desc ?? ""),
      createTime: num(item.createTime),
      duration: num(item.video?.duration),
      cover: String(item.video?.cover ?? ""),
      music: String(item.music?.title ?? ""),
      hashtags,
      views: num(stats.playCount),
      likes: num(stats.diggCount),
      comments: num(stats.commentCount),
      shares: num(stats.shareCount) + num(stats.repostCount),
      saves: num(stats.collectCount),
      author: toAuthor(item.author, item.authorStats ?? item.authorStatsV2),
    };
  }

  const userDetail = scope["webapp.user-detail"]?.userInfo;
  if (userDetail?.user) {
    return { kind: "profile", url, author: toAuthor(userDetail.user, userDetail.stats) };
  }

  throw new Error("Compte ou vidéo introuvable — vérifie que le contenu est public.");
}
