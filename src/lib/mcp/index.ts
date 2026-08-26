import { defineMcp, type AnyToolDefinition } from "@lovable.dev/mcp-js";

import analyzeTikTokTool from "./tools/analyze-tiktok";
import generateHooksTool from "./tools/generate-hooks";

export default defineMcp({
  name: "tiktok-trend-spotter",
  title: "TikTok Trend Spotter",
  version: "0.1.0",
  instructions:
    "Outils d'analyse TikTok publique. Utilise `analyze_tiktok` pour extraire les statistiques réelles d'un profil ou d'une vidéo (abonnés, vues, likes, engagement, niche, hashtags, timing) et `generate_tiktok_hooks` pour proposer des accroches inspirées des meilleures vidéos. Ne jamais inventer de statistique : n'utiliser que les valeurs renvoyées par les outils.",
  tools: [analyzeTikTokTool, generateHooksTool] as AnyToolDefinition[],
});
