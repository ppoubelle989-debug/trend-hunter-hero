import { useCallback, useState } from "react";
import { useServerFn } from "@tanstack/react-start";

import { askAssistant } from "@/lib/chat.functions";
import { loadSettings } from "@/lib/app-settings";
import type { Report } from "@/lib/report";

export type Msg = { role: "user" | "assistant"; content: string; error?: boolean };

export function buildContext(report: Report | null) {
  if (!report) return undefined;
  const ctx = {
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
      bio: report.author.signature,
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
    qualiteDesDonnees: {
      source: report.quality.source,
      completude: report.quality.completeness,
      donneesManquantes: report.quality.completeness.missing,
      agregats: report.quality.aggregates ?? null,
      comparaison: report.quality.comparison ?? null,
      faits: report.quality.facts.map((f) => ({
        libelle: f.label,
        valeur: f.display,
        provenance: f.provenance,
        source: f.source,
        recupereLe: f.fetchedAt,
        methode: f.method ?? null,
      })),
    },
  };
  return JSON.stringify(ctx).slice(0, 11500);
}

export function useAssistant(report: Report | null) {
  const [messages, setMessages] = useState<Msg[]>([]);
  const [loading, setLoading] = useState(false);
  const ask = useServerFn(askAssistant);

  const send = useCallback(
    async (text: string) => {
      const clean = text.trim();
      if (!clean) return;
      const next: Msg[] = [...messages, { role: "user", content: clean }];
      setMessages(next);
      setLoading(true);
      try {
        const settings = loadSettings();
        const res = await ask({
          data: {
            messages: next.slice(-16).map((m) => ({ role: m.role, content: m.content })),
            context: settings.useTikTokContext ? buildContext(report) : undefined,
            customInstructions: settings.customInstructions || undefined,
            tone: settings.tone,
            length: settings.length,
          },
        });
        setMessages([...next, { role: "assistant", content: res.text, error: res.error }]);
      } catch (e) {
        setMessages([
          ...next,
          {
            role: "assistant",
            content: e instanceof Error ? e.message : "Erreur inattendue.",
            error: true,
          },
        ]);
      } finally {
        setLoading(false);
      }
    },
    [ask, messages, report],
  );

  const reset = useCallback(() => setMessages([]), []);

  return { messages, loading, send, reset };
}
