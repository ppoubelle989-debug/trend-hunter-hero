const UA =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36";

import type { ProfileVideo, Scraped, ScrapedAuthor } from "./tiktok.types";

export type { Scraped } from "./tiktok.types";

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

/** Retourne la plus grande valeur valide entre plusieurs sources de stats
 *  (statsV2 = chaînes exactes, stats = entiers 32 bits qui peuvent déborder). */
function pick(sources: any[], ...keys: string[]): number {
  let best = 0;
  for (const src of sources) {
    if (!src) continue;
    for (const key of keys) {
      const raw = src[key];
      if (raw === undefined || raw === null || raw === "") continue;
      const n = typeof raw === "string" ? Number(raw) : typeof raw === "number" ? raw : NaN;
      if (Number.isFinite(n) && n > best) best = n;
    }
  }
  return Math.round(best);
}

function toAuthor(user: any, ...statSources: any[]): ScrapedAuthor {
  const s = statSources.filter(Boolean);
  return {
    uniqueId: String(user?.uniqueId ?? ""),
    nickname: String(user?.nickname ?? user?.uniqueId ?? ""),
    avatar: String(user?.avatarMedium ?? user?.avatarLarger ?? ""),
    signature: String(user?.signature ?? ""),
    verified: Boolean(user?.verified),
    followers: pick(s, "followerCount"),
    following: pick(s, "followingCount"),
    hearts: pick(s, "heartCount", "heart"),
    videoCount: pick(s, "videoCount"),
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
  if (u.protocol !== "https:" && u.protocol !== "http:") {
    throw new Error("Ce lien n'est pas valide.");
  }
  const host = u.hostname.replace(/^www\./i, "").toLowerCase();
  if (host !== "tiktok.com" && !host.endsWith(".tiktok.com")) {
    throw new Error("Ce n'est pas un lien TikTok.");
  }
  u.search = "";
  const isVideo = /\/video\/\d+/.test(u.pathname) || /^\/t\//.test(u.pathname);
  return { url: u.toString(), kind: isVideo ? "video" : "profile" };
}

/** Cache mémoire très court : évite de re-télécharger les mêmes pages
 *  pendant une même analyse / une actualisation rapprochée. */
const HTML_TTL_MS = 90_000;
const htmlCache = new Map<string, { at: number; html: string }>();
/** Requêtes identiques déjà en cours : on partage la même promesse
 *  au lieu de retélécharger la page en parallèle. */
const inFlight = new Map<string, Promise<string>>();

async function fetchHtml(url: string): Promise<string> {
  const hit = htmlCache.get(url);
  if (hit && Date.now() - hit.at < HTML_TTL_MS) return hit.html;

  const pending = inFlight.get(url);
  if (pending) return pending;

  const task = fetchHtmlUncached(url).finally(() => inFlight.delete(url));
  inFlight.set(url, task);
  return task;
}

async function fetchHtmlUncached(url: string): Promise<string> {
  const res = await fetch(url, {
    redirect: "follow",
    signal: AbortSignal.timeout(9000),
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
  const html = await res.text();
  if (htmlCache.size > 60) htmlCache.clear();
  htmlCache.set(url, { at: Date.now(), html });
  return html;
}

function tagsFromText(text: string): string[] {
  return Array.from(new Set((text.match(/#[\p{L}\p{N}_]+/gu) ?? []).map((t) => t.toLowerCase())));
}

async function fetchVideoDetail(id: string, uniqueId: string): Promise<Partial<ProfileVideo> | null> {
  try {
    const html = await fetchHtml(`https://www.tiktok.com/@${uniqueId}/video/${id}`);
    const scope = parseUniversalData(html);
    const item = scope["webapp.video-detail"]?.itemInfo?.itemStruct;
    if (!item) return null;
    const stats = [item.statsV2, item.stats];
    const cover = String(
      item.video?.originCover ?? item.video?.cover ?? item.video?.dynamicCover ?? "",
    );
    return {
      desc: String(item.desc ?? ""),
      ...(cover ? { cover } : {}),
      duration: num(item.video?.duration),
      createTime: num(item.createTime),
      views: pick(stats, "playCount"),
      likes: pick(stats, "diggCount"),
      comments: pick(stats, "commentCount"),
      shares: pick(stats, "shareCount") + pick(stats, "repostCount"),
      saves: pick(stats, "collectCount"),
      enriched: true,
    };
  } catch {
    return null;
  }
}

export async function fetchProfileVideos(uniqueId: string): Promise<ProfileVideo[]> {
  if (!uniqueId) return [];
  let list: any[] = [];
  try {
    const html = await fetchHtml(`https://www.tiktok.com/embed/@${uniqueId}`);
    const match = html.match(/id="__FRONTITY_CONNECT_STATE__"[^>]*>([\s\S]*?)<\/script>/);
    if (!match || !match[1]) return [];
    const state = JSON.parse(match[1]) as any;
    const pages = Object.values(state?.source?.data ?? {}) as any[];
    list = (pages.find((p) => Array.isArray(p?.videoList))?.videoList ?? []).slice(0, 8);
  } catch {
    return [];
  }

  const base: ProfileVideo[] = list.map((v: any) => ({
    id: String(v?.id ?? ""),
    url: `https://www.tiktok.com/@${uniqueId}/video/${String(v?.id ?? "")}`,
    desc: String(v?.desc ?? ""),
    cover: String(v?.coverUrl ?? v?.originCoverUrl ?? ""),
    views: num(v?.playCount),
    likes: 0,
    comments: 0,
    shares: 0,
    saves: 0,
    duration: num(v?.duration),
    createTime: num(v?.createTime),
    hashtags: tagsFromText(String(v?.desc ?? "")),
    enriched: false,
  }));

  const enriched = await Promise.all(
    base.map(async (v) => {
      const extra = await fetchVideoDetail(v.id, uniqueId);
      if (!extra) return v;
      const merged = { ...v, ...extra };
      merged.hashtags = tagsFromText(merged.desc);
      if (!merged.views) merged.views = v.views;
      return merged;
    }),
  );
  return enriched;
}

export async function scrapeTikTok(input: string): Promise<Scraped> {
  const { url } = normalizeTikTokUrl(input);
  const html = await fetchHtml(url);
  const scope = parseUniversalData(html);

  const detail = scope["webapp.video-detail"];
  const item = detail?.itemInfo?.itemStruct;
  if (item) {
    const stats = [item.statsV2, item.stats];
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
      views: pick(stats, "playCount"),
      likes: pick(stats, "diggCount"),
      comments: pick(stats, "commentCount"),
      shares: pick(stats, "shareCount") + pick(stats, "repostCount"),
      saves: pick(stats, "collectCount"),
      author: toAuthor(item.author, item.authorStatsV2, item.authorStats),
    };
  }

  const userDetail = scope["webapp.user-detail"]?.userInfo;
  if (userDetail?.user) {
    const author = toAuthor(userDetail.user, userDetail.statsV2, userDetail.stats);
    const videos = await fetchProfileVideos(author.uniqueId);
    return { kind: "profile", url, author, videos };
  }

  throw new Error("Compte ou vidéo introuvable — vérifie que le contenu est public.");
}
