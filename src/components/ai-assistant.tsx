import { useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { ArrowLeft, Bot, Loader2, Send, X } from "lucide-react";
import { Link } from "@tanstack/react-router";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { askAssistant } from "@/lib/chat.functions";
import { nextSuggestions } from "@/lib/suggestions";
import type { Report } from "@/lib/report";

type Msg = { role: "user" | "assistant"; content: string; error?: boolean };

function buildContext(report: Report | null) {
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
  };
  return JSON.stringify(ctx).slice(0, 11500);
}

export function AiAssistant({ report }: { report: Report | null }) {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const ask = useServerFn(askAssistant);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  async function send(text: string) {
    const clean = text.trim();
    if (!clean || loading) return;
    const next = [...messages, { role: "user" as const, content: clean }];
    setMessages(next);
    setInput("");
    setLoading(true);
    try {
      const res = await ask({ data: { messages: next.slice(-16), context: buildContext(report) } });
      setMessages([...next, { role: "assistant", content: res.text, error: res.error }]);
    } catch (e) {
      setMessages([
        ...next,
        { role: "assistant", content: e instanceof Error ? e.message : "Erreur inattendue.", error: true },
      ]);
    } finally {
      setLoading(false);
    }
  }

  if (!open) {
    return (
      <button
        onClick={() => setOpen(true)}
        className="glow fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-full bg-primary px-4 py-3 text-sm font-semibold text-primary-foreground transition-transform hover:scale-105"
      >
        <Bot className="h-4 w-4" /> Assistant IA
      </button>
    );
  }

  return (
    <div className="surface-card rise-in fixed bottom-5 right-5 z-50 flex h-[560px] w-[min(92vw,25rem)] flex-col overflow-hidden">
      <div className="space-y-2 border-b border-border/60 p-4">
        <div className="flex items-center justify-between gap-2">
          <Link
            to="/"
            onClick={() => setOpen(false)}
            className="inline-flex items-center gap-1 rounded-full bg-secondary/60 px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors hover:bg-secondary"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Retour à l&apos;accueil
          </Link>
          <Button size="icon" variant="ghost" onClick={() => setOpen(false)} aria-label="Fermer">
            <X className="h-4 w-4" />
          </Button>
        </div>
        <div>
          <p className="section-title">
            <Bot className="h-4 w-4 text-primary" /> Assistant IA
          </p>
          <p className="text-xs text-muted-foreground">Pose-moi n&apos;importe quelle question</p>
        </div>
      </div>


      <div className="flex-1 space-y-3 overflow-y-auto p-4">
        {messages.map((m, i) => (
          <div
            key={i}
            className={
              m.role === "user"
                ? "ml-auto w-fit max-w-[85%] rounded-2xl bg-primary px-3 py-2 text-sm text-primary-foreground"
                : m.error
                  ? "w-fit max-w-[90%] whitespace-pre-wrap rounded-2xl border border-orange-500/40 bg-orange-500/15 px-3 py-2 text-sm text-orange-200"
                  : "w-fit max-w-[90%] whitespace-pre-wrap rounded-2xl bg-secondary/70 px-3 py-2 text-sm"
            }
          >
            {m.content}
          </div>
        ))}
        {loading && (
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <Loader2 className="h-3.5 w-3.5 animate-spin" /> Génération en cours…
          </div>
        )}
        {!loading && (messages.length === 0 || messages.at(-1)?.role === "assistant") && (
          <div className="space-y-2">
            <p className="text-xs text-muted-foreground">
              {messages.length === 0 ? "Suggestions rapides :" : "Pour continuer :"}
            </p>
            <div className="flex flex-wrap gap-2">
              {nextSuggestions({
                lastUser: [...messages].reverse().find((m) => m.role === "user")?.content,
                lastAssistant: [...messages].reverse().find((m) => m.role === "assistant")?.content,
                report,
                asked: messages.filter((m) => m.role === "user").map((m) => m.content),
              }).map((s) => (
                <button
                  key={s}
                  onClick={() => void send(s)}
                  className="max-w-full rounded-full border border-border/60 bg-secondary/60 px-3 py-1.5 text-left text-xs transition-colors hover:border-primary/50 hover:bg-secondary"
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        )}
        <div ref={endRef} />
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          void send(input);
        }}
        className="flex gap-2 border-t border-border/60 p-3"
      >
        <Input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Écris ton message…"
          aria-label="Message pour l'assistant IA"
        />
        <Button
          type="submit"
          size="icon"
          disabled={loading || !input.trim()}
          aria-label="Envoyer le message"
        >
          <Send className="h-4 w-4" aria-hidden="true" />
        </Button>
      </form>
    </div>
  );
}
