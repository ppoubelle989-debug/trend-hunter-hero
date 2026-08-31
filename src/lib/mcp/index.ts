import { auth, defineMcp } from "@lovable.dev/mcp-js";

import analyzeTikTokTool from "./tools/analyze-tiktok";
import generateHooksTool from "./tools/generate-hooks";

// L'issuer OAuth doit pointer sur l'hôte direct : l'URL runtime est réécrite
// vers un proxy lors de la publication, ce que la vérification RFC 8414 refuse.
const projectRef = import.meta.env['VITE_SUPABASE_PROJECT_ID'] ?? "project-ref-unset";

export default defineMcp({
  name: "tiktok-trend-spotter",
  title: "TikTok Trend Spotter",
  version: "0.1.0",
  instructions:
    "Outils d'analyse TikTok publique. Utilise `analyze_tiktok` pour extraire les statistiques réelles d'un profil ou d'une vidéo (abonnés, vues, likes, engagement, niche, hashtags, timing) et `generate_tiktok_hooks` pour proposer des accroches inspirées des meilleures vidéos. Ne jamais inventer de statistique : n'utiliser que les valeurs renvoyées par les outils.",
  auth: auth.oauth.issuer({
    issuer: `https://${projectRef}.supabase.co/auth/v1`,
    acceptedAudiences: "authenticated",
  }),
  tools: [analyzeTikTokTool, generateHooksTool] as never,
});
