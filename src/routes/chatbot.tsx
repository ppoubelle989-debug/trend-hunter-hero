import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { ArrowLeft, Bot, Loader2, RotateCcw, Send, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAssistant } from "@/lib/use-assistant";
import { loadLastReport } from "@/lib/last-report";
import { nextSuggestions } from "@/lib/suggestions";
import type { Report } from "@/lib/report";

export const Route = createFileRoute("/chatbot")({
  head: () => ({
    meta: [
      { title: "Assistant IA TikTok — ViralScan" },
      {
        name: "description",
        content:
          "Discute avec l'assistant IA de ViralScan : conseils vidéo, niche, hashtags et analyse de tes statistiques TikTok.",
      },
      { property: "og:title", content: "Assistant IA TikTok — ViralScan" },
      {
        property: "og:description",
        content: "Pose tes questions et obtiens des conseils basés sur tes données TikTok.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ChatbotPage,
});


function ChatbotPage() {
  const [report, setReport] = useState<Report | null>(null);
  const { messages, loading, send, reset } = useAssistant(report);
  const [input, setInput] = useState("");
  const endRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setReport(loadLastReport());
    reset();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  }, [messages, loading]);

  useEffect(() => {
    if (!loading) inputRef.current?.focus();
  }, [loading]);

  const lastUser = [...messages].reverse().find((m) => m.role === "user")?.content;
  const lastAssistant = [...messages].reverse().find((m) => m.role === "assistant")?.content;
  const asked = messages.filter((m) => m.role === "user").map((m) => m.content);
  const suggestions = nextSuggestions({ lastUser, lastAssistant, report, asked });
  const showSuggestions = !loading && (messages.length === 0 || messages.at(-1)?.role === "assistant");


  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-4 px-4 py-8">
      <div className="flex items-center justify-end gap-2">
        <Button variant="ghost" size="sm" onClick={reset}>
          <RotateCcw className="mr-2 h-3.5 w-3.5" /> Nouvelle conversation
        </Button>
      </div>

      <p className="text-sm text-muted-foreground">
        {report
          ? `Contexte chargé : @${report.author.uniqueId}`
          : "Aucune analyse récente — l'assistant répond quand même à tout."}
      </p>

      <div className="surface-card flex h-[70svh] min-h-[420px] flex-col overflow-hidden">
        <div className="grid grid-cols-[auto_1fr_auto] items-center gap-2 border-b border-border/60 px-4 py-3 sm:grid-cols-[1fr_auto_1fr]">
          <Link
            to="/"
            className="inline-flex items-center gap-2 rounded-full border border-border px-2 py-1.5 text-xs font-semibold text-muted-foreground transition hover:border-primary/50 hover:text-primary sm:px-3"
          >
            <ArrowLeft className="size-3.5 shrink-0" />
            <span className="whitespace-nowrap">Retour à l&apos;accueil</span>
          </Link>
          <h1 className="flex items-center justify-center gap-2 text-sm font-semibold sm:text-base">
            <Bot className="h-5 w-5 shrink-0 text-primary" /> Assistant IA
          </h1>
          <Link
            to="/"
            className="inline-flex shrink-0 items-center justify-center justify-self-end rounded-full p-1.5 text-muted-foreground transition hover:bg-secondary hover:text-foreground"
            aria-label="Fermer le chatbot"
          >
            <X className="h-4 w-4" />
          </Link>
        </div>

        <div ref={scrollRef} className="min-h-0 flex-1 space-y-3 overflow-y-auto p-4">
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
          {showSuggestions && (
            <div className="space-y-2">
              <p className="text-xs text-muted-foreground">
                {messages.length === 0 ? "Suggestions rapides :" : "Pour continuer :"}
              </p>
              <div className="flex flex-wrap gap-2">
                {suggestions.map((s) => (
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
            const text = input;
            setInput("");
            void send(text);
          }}
          className="flex gap-2 border-t border-border/60 p-3"
        >
          <Input
            ref={inputRef}
            autoFocus
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Écris ton message…"
            aria-label="Message pour l'assistant IA"
          />
          <Button type="submit" size="icon" disabled={!input.trim()} aria-label="Envoyer le message">
            <Send className="h-4 w-4" aria-hidden="true" />
          </Button>
        </form>
      </div>
    </main>
  );
}
