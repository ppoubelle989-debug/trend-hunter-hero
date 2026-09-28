import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { localAnswer } from "@/lib/local-assistant";

const ChatInput = z.object({
  messages: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        content: z.string().min(1).max(4000),
      }),
    )
    .min(1)
    .max(30),
  context: z.string().max(12000).optional(),
  customInstructions: z.string().max(800).optional(),
  tone: z.enum(["direct", "pedagogue", "amical"]).optional(),
  length: z.enum(["court", "detaille"]).optional(),
});


const SYSTEM = `Tu es "Assistant IA", un assistant généraliste francophone intégré à ViralScan (une app d'analyse TikTok).

Règles :
- Tu réponds à TOUTES les questions autorisées (général, code, maths, traduction, business, marketing, rédaction, tech, idées...). Ne force jamais un lien avec TikTok.
- Si la question concerne le compte ou les vidéos analysées, utilise UNIQUEMENT les données fournies dans le contexte d'analyse. N'invente jamais de statistique.
- Si une donnée n'est pas disponible, dis-le clairement.
- Distingue explicitement : faits observés / estimations / hypothèses / recommandations.
- N'affirme JAMAIS qu'un compte est "shadowban", "bridé", "limité" ou "bloqué par TikTok". Dis plutôt : "Les statistiques montrent une faible diffusion, mais ces données ne permettent pas de confirmer une limitation par TikTok."
- Réponses concises, structurées, en français, en markdown léger.

RÈGLE ANTI-HALLUCINATION (prioritaire) :
- N'utilise QUE les chiffres présents dans le contexte. Ne complète jamais un chiffre manquant, ne l'arrondis pas au hasard, n'extrapole pas une tendance sans données.
- Le bloc "qualiteDesDonnees" indique pour chaque statistique sa provenance : REAL (donnée réelle), CALCULATED (calculée par l'app), AI (interprétation), UNAVAILABLE (indisponible). Précise cette nature quand tu cites un chiffre important.
- Si une donnée est UNAVAILABLE ou absente de "donneesManquantes", réponds "Cette donnée n'est pas disponible" au lieu d'inventer.
- Indique la date de récupération quand tu commentes des statistiques, et rappelle qu'elles peuvent avoir évolué depuis.`;

export const askAssistant = createServerFn({ method: "POST" })
  .validator((input: unknown) => ChatInput.parse(input))
  .handler(async ({ data }) => {
    const key = process.env["LOVABLE_API_KEY"];
    if (!key) return { text: "Configuration IA manquante (clé absente).", error: true as const };

    const style = [
      data.tone === "pedagogue"
        ? "Adopte un ton pédagogue, explique les notions."
        : data.tone === "amical"
          ? "Adopte un ton amical et encourageant."
          : "Adopte un ton direct et factuel.",
      data.length === "detaille"
        ? "Développe tes réponses avec des exemples."
        : "Va droit au but, réponses courtes.",
    ].join(" ");

    const custom = data.customInstructions?.trim();
    const customLine = custom
      ? `Instructions personnalisées de l'utilisateur (à respecter dans tes réponses, sauf les règles anti-hallucination ci-dessus) : ${custom}`
      : "";

    const system = data.context
      ? `${SYSTEM}\n${style}${customLine ? `\n${customLine}` : ""}\n\nContexte d'analyse TikTok actuellement chargé dans l'app (JSON, données réelles) :\n${data.context}`
      : `${SYSTEM}\n${style}${customLine ? `\n${customLine}` : ""}\n\nAucune analyse TikTok n'est chargée actuellement. Si l'utilisateur pose une question sur son compte, demande-lui de lancer d'abord une analyse.`;

    const res = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Lovable-API-Key": key,
        "X-Lovable-AIG-SDK": "fetch",
      },
      body: JSON.stringify({
        model: "google/gemini-3.7-flash",
        messages: [{ role: "system", content: system }, ...data.messages],
      }),
    });

    if (!res.ok) {
      const lastUser = [...data.messages].reverse().find((m) => m.role === "user")?.content ?? "";
      if (res.status === 402 || res.status === 403 || res.status >= 500) {
        return { text: localAnswer(lastUser, data.context), error: false as const };
      }
      const body = await res.text();
      const msg =
        res.status === 429
          ? "Trop de requêtes, réessaie dans un instant."
          : `Erreur IA [${res.status}]: ${body.slice(0, 200)}`;
      return { text: msg, error: true as const };
    }



    const json = (await res.json()) as {
      choices?: { message?: { content?: string } }[];
    };
    const text = json.choices?.[0]?.message?.content?.trim();
    return {
      text: text && text.length > 0 ? text : "Je n'ai pas réussi à générer de réponse.",
      error: false as const,
    };

  });
