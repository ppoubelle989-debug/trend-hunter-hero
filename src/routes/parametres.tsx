import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ArrowLeft, Settings } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  DEFAULT_SETTINGS,
  loadSettings,
  saveSettings,
  type AppSettings,
  type ChatLength,
  type ChatTone,
} from "@/lib/app-settings";

export const Route = createFileRoute("/parametres")({
  head: () => ({
    meta: [
      { title: "Paramètres — ViralScan TikTok" },
      {
        name: "description",
        content:
          "Configure le ton et la longueur des réponses de l'assistant IA, le contexte TikTok et l'affichage de ViralScan.",
      },
      { property: "og:title", content: "Paramètres — ViralScan TikTok" },
      {
        property: "og:description",
        content: "Personnalise l'assistant IA et l'interface de ViralScan.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: SettingsPage,
});

const TONES: { value: ChatTone; label: string }[] = [
  { value: "direct", label: "Direct" },
  { value: "pedagogue", label: "Pédagogue" },
  { value: "amical", label: "Amical" },
];

const LENGTHS: { value: ChatLength; label: string }[] = [
  { value: "court", label: "Court" },
  { value: "detaille", label: "Détaillé" },
];

function Toggle({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <button
      type="button"
      onClick={() => onChange(!checked)}
      className="flex w-full items-center justify-between rounded-xl border border-border/60 bg-card/40 px-4 py-3 text-sm transition hover:border-primary/40"
    >
      <span>{label}</span>
      <span
        className={`h-5 w-9 rounded-full p-0.5 transition ${checked ? "bg-primary" : "bg-muted"}`}
      >
        <span
          className={`block h-4 w-4 rounded-full bg-background transition ${checked ? "translate-x-4" : ""}`}
        />
      </span>
    </button>
  );
}

function SettingsPage() {
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);

  useEffect(() => {
    setSettings(loadSettings());
  }, []);

  function update(patch: Partial<AppSettings>) {
    const next = { ...settings, ...patch };
    setSettings(next);
    saveSettings(next);
  }

  return (
    <main className="mx-auto w-full max-w-2xl space-y-6 px-4 py-8">
      <Link
        to="/"
        className="inline-flex items-center gap-2 rounded-full border border-border px-4 py-1.5 text-xs font-semibold text-muted-foreground transition hover:border-primary/50 hover:text-primary"
      >
        <ArrowLeft className="size-3.5" /> Retour à l&apos;accueil
      </Link>

      <h1 className="flex items-center gap-2 text-2xl font-bold">
        <Settings className="h-6 w-6 text-primary" /> Paramètres
      </h1>

      <section className="surface-card space-y-3 p-4">
        <p className="section-title">Assistant IA</p>
        <div className="flex flex-wrap gap-2">
          {TONES.map((t) => (
            <Button
              key={t.value}
              size="sm"
              variant={settings.tone === t.value ? "default" : "outline"}
              onClick={() => update({ tone: t.value })}
            >
              {t.label}
            </Button>
          ))}
        </div>
        <div className="flex flex-wrap gap-2">
          {LENGTHS.map((l) => (
            <Button
              key={l.value}
              size="sm"
              variant={settings.length === l.value ? "default" : "outline"}
              onClick={() => update({ length: l.value })}
            >
              {l.label}
            </Button>
          ))}
        </div>
        <Toggle
          label="Utiliser mes données TikTok comme contexte"
          checked={settings.useTikTokContext}
          onChange={(v) => update({ useTikTokContext: v })}
        />
        <Toggle
          label="Conserver l'historique des conversations"
          checked={settings.keepHistory}
          onChange={(v) => update({ keepHistory: v })}
        />
      </section>

      <section className="surface-card space-y-3 p-4">
        <p className="section-title">Interface</p>
        <Toggle
          label="Actualisation automatique des statistiques"
          checked={settings.autoRefresh}
          onChange={(v) => update({ autoRefresh: v })}
        />
        <Toggle
          label="Animations"
          checked={settings.animations}
          onChange={(v) => update({ animations: v })}
        />
      </section>
    </main>
  );
}
