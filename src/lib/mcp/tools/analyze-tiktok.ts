import { defineTool, ToolError } from "@lovable.dev/mcp-js";
import { z } from "zod";

import { scrapeTikTok } from "@/lib/tiktok.server";
import { buildReport } from "@/lib/report";
import { enforceRateLimit } from "../rate-limit";

export default defineTool({
  name: "analyze_tiktok",
  title: "Analyser un compte ou une vidéo TikTok",
  description:
    "Analyse une URL TikTok publique (profil, @pseudo ou vidéo) et renvoie les statistiques réelles extraites : abonnés, likes, vues, engagement, niche détectée, hashtags suggérés et dernières vidéos.",
  inputSchema: {
    url: z
      .string()
      .min(3)
      .max(500)
      .describe("URL TikTok publique ou nom d'utilisateur (ex: @pseudo)."),
  },
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true },
  handler: async ({ url }, ctx) => {
    enforceRateLimit(ctx);
    let report;
    try {
      report = buildReport(await scrapeTikTok(url));
    } catch (err) {
      throw new ToolError(
        err instanceof Error ? err.message : "Analyse TikTok impossible pour le moment.",
      );
    }

    const summary = {
      type: report.kind,
      url: report.url,
      extraitLe: report.fetchedAt,
      compte: {
        pseudo: report.author.uniqueId,
        nom: report.author.nickname,
        abonnes: report.author.followers,
        abonnements: report.author.following,
        likesTotaux: report.author.hearts,
        nombreVideos: report.author.videoCount,
        verifie: report.author.verified,
      },
      niche: report.niche,
      hashtagsSuggeres: report.suggestedHashtags,
      santeCompte: report.account,
      video: report.video ?? null,
      dernieresVideos: (report.recent ?? []).map((r) => ({
        desc: r.desc,
        publieLe: r.publishedAt,
        vues: r.views,
        likes: r.likes,
        commentaires: r.comments,
        partages: r.shares,
        favoris: r.saves,
        engagement: Number(r.engagement.toFixed(2)),
        score: r.score,
        verdict: r.verdict,
        hashtags: r.hashtags,
      })),
      timing: report.timing ?? null,
      hashtagStats: report.hashtagStats ?? null,
      monetisation: report.monetization ?? null,
      qualiteDesDonnees: report.quality.completeness,
    };

    return {
      content: [{ type: "text", text: JSON.stringify(summary, null, 2) }],
      structuredContent: summary,
    };
  },
});
