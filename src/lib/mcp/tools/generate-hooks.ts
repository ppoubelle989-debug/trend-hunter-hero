import { defineTool, ToolError } from "@lovable.dev/mcp-js";
import { z } from "zod";

import { scrapeTikTok } from "@/lib/tiktok.server";
import { buildReport } from "@/lib/report";
import { enforceRateLimit } from "../rate-limit";
import { generateHooks } from "@/lib/hook-generator";

export default defineTool({
  name: "generate_tiktok_hooks",
  title: "Générer des accroches TikTok",
  description:
    "Analyse une URL TikTok publique et génère des accroches (hooks) virales inspirées des vidéos qui performent le mieux sur ce compte.",
  inputSchema: {
    url: z.string().min(3).max(500).describe("URL TikTok publique ou nom d'utilisateur."),
    count: z.number().int().min(1).max(10).optional().describe("Nombre d'accroches (défaut 5)."),
  },
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true },
  handler: async ({ url, count }, ctx) => {
    enforceRateLimit(ctx);
    try {
      const report = buildReport(await scrapeTikTok(url));
      const hooks = generateHooks(report, count ?? 5);
      return {
        content: [{ type: "text", text: hooks.map((h, i) => `${i + 1}. ${h}`).join("\n") }],
        structuredContent: { hooks, pseudo: report.author.uniqueId },
      };
    } catch (err) {
      throw new ToolError(
        err instanceof Error ? err.message : "Génération impossible pour le moment.",
      );
    }
  },
});
