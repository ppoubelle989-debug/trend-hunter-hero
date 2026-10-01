import { createFileRoute, redirect, useNavigate } from "@tanstack/react-router";
import { useState } from "react";

import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable/index";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

function safeNext(value: unknown): string {
  if (typeof value !== "string") return "/";
  if (!value.startsWith("/") || value.startsWith("//")) return "/";
  return value;
}

export const Route = createFileRoute("/login")({
  ssr: false,
  validateSearch: (s: Record<string, unknown>) => ({ next: safeNext(s['next']) }),
  beforeLoad: async ({ search }) => {
    const { data } = await supabase.auth.getUser();
    if (data.user) throw redirect({ href: search.next });
  },
  head: () => ({
    meta: [
      { title: "Connexion — ViralScan" },
      {
        name: "description",
        content:
          "Connecte-toi à ViralScan pour autoriser les clients IA à utiliser tes outils d'analyse TikTok.",
      },
      { property: "og:title", content: "Connexion — ViralScan" },
      {
        property: "og:description",
        content: "Accède à ton compte ViralScan pour analyser tes vidéos TikTok.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Login,
});

function Login() {
  const { next } = Route.useSearch();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setInfo(null);
    try {
      if (mode === "signin") {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) { setError(error.message); return; }
        await navigate({ href: next });
      } else {
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            emailRedirectTo: `${window.location.origin}/login?next=${encodeURIComponent(next)}`,
            data: { display_name: name.trim() },
          },
        });
        if (error) { setError(error.message); return; }
        if (data.session) { await navigate({ href: next }); return; }
        setInfo("Vérifie ta boîte mail et confirme ton adresse. Tu pourras ensuite te connecter.");
      }
    } catch {
      setError("Connexion impossible pour le moment. Réessaie.");
    } finally {
      setBusy(false);
    }
  }

  async function google() {
    setBusy(true);
    setError(null);
    try {
      const result = await lovable.auth.signInWithOAuth("google", {
        redirect_uri: `${window.location.origin}/login?next=${encodeURIComponent(next)}`,
      });
      if (result.error) { setError("Connexion Google impossible pour le moment."); return; }
      if (result.redirected) return;
      const { data } = await supabase.auth.getUser();
      if (!data.user) { setError("La connexion Google n’a pas abouti. Réessaie."); return; }
      await navigate({ href: next });
    } catch {
      setError("Connexion Google impossible pour le moment.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto flex min-h-[70vh] w-full max-w-md flex-col justify-center gap-6 px-4 py-12">
      <div className="space-y-2 text-center">
        <h1 className="text-2xl font-semibold tracking-tight">
          {mode === "signin" ? "Connexion" : "Créer un compte"}
        </h1>
        <p className="text-sm text-muted-foreground">
          Connecte-toi pour retrouver tes analyses et accéder à ViralScan.
        </p>
      </div>

      <form onSubmit={submit} className="space-y-4 rounded-xl border border-border/60 bg-card/60 p-6">
        {mode === "signup" && (
          <div className="space-y-2">
            <Label htmlFor="name">Nom du profil</Label>
            <Input id="name" autoComplete="name" required maxLength={60} value={name} onChange={(e) => setName(e.target.value)} />
          </div>
        )}
        <div className="space-y-2">
          <Label htmlFor="email">Email</Label>
          <Input
            id="email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="password">Mot de passe</Label>
          <Input
            id="password"
            type="password"
            autoComplete={mode === "signin" ? "current-password" : "new-password"}
            required
            minLength={6}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </div>
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
        {info && <p className="text-sm text-muted-foreground">{info}</p>}
        <Button type="submit" className="w-full" disabled={busy}>
          {mode === "signin" ? "Se connecter" : "Créer mon compte"}
        </Button>
        <Button type="button" variant="outline" className="w-full" disabled={busy} onClick={google}>
          Continuer avec Google
        </Button>
        <Button
          type="button"
          variant="link"
          className="w-full whitespace-normal text-muted-foreground"
          onClick={() => {
            setMode(mode === "signin" ? "signup" : "signin");
            setError(null);
            setInfo(null);
          }}
        >
          {mode === "signin" ? "Pas encore de compte ? Créer un compte" : "J'ai déjà un compte"}
        </Button>
      </form>
    </main>
  );
}
