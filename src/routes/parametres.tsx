import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState, type ChangeEvent } from "react";
import {
  ArrowLeft,
  Bell,
  Download,
  LogOut,
  Moon,
  Settings,
  Sun,
  Trash2,
  Upload,
  UserRound,
  Zap,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { loadPerfMode, savePerfMode, type PerfMode } from "@/lib/perf-mode";
import { SpeedMeter } from "@/components/speed-meter";
import { clearAllLocal, clearTempCache, storageSizeKb } from "@/lib/cache-cleaner";
import { downloadBackup, importBackup } from "@/lib/data-backup";
import {
  notifyEnabled,
  notifyState,
  pushNotification,
  requestNotify,
  setNotifyEnabled,
  type NotifyState,
} from "@/lib/notify";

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

const MODES: { value: PerfMode; label: string; desc: string }[] = [
  { value: "qualite", label: "Qualité", desc: "Tous les effets et l'actualisation automatique." },
  { value: "equilibre", label: "Équilibré", desc: "Sans flous ni ombres, pas d'actualisation auto." },
  { value: "eco", label: "Économie", desc: "Le plus léger : aucun effet, idéal pour PC lent." },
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
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [accountEmail, setAccountEmail] = useState<string | null>(null);
  const [accountId, setAccountId] = useState<string | null>(null);
  const [profileName, setProfileName] = useState("");
  const [accountLoading, setAccountLoading] = useState(true);
  const [accountBusy, setAccountBusy] = useState(false);
  const [accountMessage, setAccountMessage] = useState("");

  const [size, setSize] = useState(0);
  const [mode, setMode] = useState<PerfMode>("qualite");
  const [msg, setMsg] = useState("");
  const [notifState, setNotifState] = useState<NotifyState>("default");
  const [notifOn, setNotifOn] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setSettings(loadSettings());
    setSize(storageSizeKb());
    setMode(loadPerfMode());
    setNotifState(notifyState());
    setNotifOn(notifyEnabled());
  }, []);

  useEffect(() => {
    let active = true;
    async function loadAccount() {
      const { data: { user } } = await supabase.auth.getUser();
      if (!active) return;
      if (!user) {
        setAccountId(null);
        setAccountEmail(null);
        setAccountLoading(false);
        return;
      }
      setAccountId(user.id);
      setAccountEmail(user.email ?? "");
      const { data } = await supabase.from("profiles").select("display_name").eq("user_id", user.id).maybeSingle();
      if (!active) return;
      setProfileName(data?.display_name ?? (typeof user.user_metadata?.['display_name'] === "string" ? user.user_metadata['display_name'] : ""));
      setAccountLoading(false);
    }
    void loadAccount();
    return () => { active = false; };
  }, []);

  async function saveProfileName(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!accountId) return;
    setAccountBusy(true);
    setAccountMessage("");
    const { error } = await supabase.from("profiles").upsert(
      { user_id: accountId, display_name: profileName.trim() || null },
      { onConflict: "user_id" },
    );
    setAccountMessage(error ? "Impossible d’enregistrer le nom pour le moment." : "Nom du profil enregistré.");
    setAccountBusy(false);
  }

  async function signOut() {
    setAccountBusy(true);
    setAccountMessage("");
    const { error } = await supabase.auth.signOut();
    if (error) {
      setAccountMessage("Déconnexion impossible pour le moment. Réessaie.");
      setAccountBusy(false);
      return;
    }
    await queryClient.cancelQueries();
    queryClient.clear();
    await navigate({ to: "/login", search: { next: "/" }, replace: true });
  }

  function chooseMode(m: PerfMode) {
    setMode(m);
    savePerfMode(m);
    if (m === "eco") update({ animations: false, autoRefresh: false });
    else if (m === "equilibre") update({ animations: true, autoRefresh: false });
    else update({ animations: true, autoRefresh: true });
  }

  async function lightClean() {
    const before = storageSizeKb();
    await clearTempCache();
    const after = storageSizeKb();
    setSize(after);
    setMsg(`Cache vidé : ${Math.max(0, before - after)} Ko libérés.`);
  }

  function fullReset() {
    if (!window.confirm("Effacer toutes les données de ce navigateur (historique, calendrier, suivi) ?")) return;
    clearAllLocal();
    window.location.href = "/";
  }

  function update(patch: Partial<AppSettings>) {
    const next = { ...settings, ...patch };
    setSettings(next);
    saveSettings(next);
  }

  async function enableNotif() {
    const ok = await requestNotify();
    setNotifState(notifyState());
    setNotifOn(notifyEnabled());
    if (!ok) setMsg("Notifications non disponibles ou refusées sur ce navigateur.");
  }

  function toggleNotif(v: boolean) {
    setNotifyEnabled(v);
    setNotifOn(v);
  }

  function onImport(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    void file.text().then((text) => {
      try {
        const n = importBackup(text);
        setMsg(`Sauvegarde restaurée (${n} rubriques). Rechargement...`);
        setTimeout(() => window.location.reload(), 900);
      } catch {
        setMsg("Fichier de sauvegarde invalide.");
      }
    });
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

      <section className="surface-card space-y-4 p-4" aria-labelledby="account-title">
        <h2 id="account-title" className="section-title flex items-center gap-2"><UserRound className="size-4" /> Compte</h2>
        {accountLoading ? (
          <p className="text-sm text-muted-foreground">Chargement du compte…</p>
        ) : accountId ? (
          <>
            <div className="min-w-0">
              <p className="text-xs text-muted-foreground">Adresse e-mail</p>
              <p className="break-all text-sm font-medium">{accountEmail}</p>
            </div>
            <form onSubmit={saveProfileName} className="space-y-3">
              <div className="space-y-2">
                <Label htmlFor="profile-name">Nom du profil</Label>
                <Input id="profile-name" autoComplete="name" maxLength={60} value={profileName} onChange={(e) => setProfileName(e.target.value)} />
              </div>
              <Button type="submit" size="sm" disabled={accountBusy}>Enregistrer le nom</Button>
            </form>
            <div className="border-t border-border/60 pt-4">
              <Button type="button" variant="outline" size="sm" disabled={accountBusy} onClick={() => void signOut()}>
                <LogOut className="size-4" /> Se déconnecter
              </Button>
            </div>
          </>
        ) : (
          <Button asChild size="sm"><Link to="/login" search={{ next: "/" }}>Se connecter</Link></Button>
        )}
        {accountMessage && <p role="status" className="text-sm text-muted-foreground">{accountMessage}</p>}
      </section>

      <section className="surface-card space-y-3 p-4">
        <p className="section-title">Apparence</p>
        <div className="flex flex-wrap gap-2">
          <Button
            size="sm"
            variant={settings.theme === "clair" ? "default" : "outline"}
            onClick={() => update({ theme: "clair" })}
          >
            <Sun className="size-4" /> Thème clair
          </Button>
          <Button
            size="sm"
            variant={settings.theme === "sombre" ? "default" : "outline"}
            onClick={() => update({ theme: "sombre" })}
          >
            <Moon className="size-4" /> Thème sombre
          </Button>
        </div>
      </section>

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
        <div className="space-y-1 pt-1">
          <label htmlFor="custom-instructions" className="text-sm font-medium">
            Instructions personnalisées pour l&apos;IA
          </label>
          <textarea
            id="custom-instructions"
            maxLength={500}
            rows={3}
            value={settings.customInstructions}
            onChange={(e) => update({ customInstructions: e.target.value })}
            placeholder="Ex : je fais des vidéos cuisine, je vise 10 000 abonnés, parle-moi simplement."
            className="w-full rounded-xl border border-border/60 bg-card/40 px-3 py-2 text-sm outline-none transition focus:border-primary/50"
          />
          <p className="text-xs text-muted-foreground">
            L&apos;assistant tiendra compte de ces infos dans toutes ses réponses.
          </p>
        </div>
      </section>

      <section className="surface-card space-y-3 p-4">
        <p className="section-title">Notifications</p>
        {notifState === "unsupported" ? (
          <p className="text-sm text-muted-foreground">
            Les notifications ne sont pas prises en charge par ce navigateur.
          </p>
        ) : notifState !== "granted" ? (
          <>
            <p className="text-sm text-muted-foreground">
              Reçois une alerte navigateur quand un compte suivi perce ou baisse. Aucune donnée
              n&apos;est envoyée en ligne.
            </p>
            <Button size="sm" onClick={enableNotif}>
              <Bell className="size-4" /> Activer les notifications
            </Button>
          </>
        ) : (
          <>
            <Toggle
              label="Alertes du suivi multi-comptes"
              checked={notifOn}
              onChange={toggleNotif}
            />
            <div>
              <Button size="sm" variant="outline" onClick={() => pushNotification("ViralScan", "Les notifications fonctionnent 🎉")}>
                Tester une notification
              </Button>
            </div>
          </>
        )}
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

      <section className="surface-card space-y-3 p-4">
        <p className="section-title">Performance et mémoire</p>
        <SpeedMeter />
        <div className="grid gap-2 sm:grid-cols-3">
          {MODES.map((m) => (
            <button
              key={m.value}
              type="button"
              onClick={() => chooseMode(m.value)}
              className={`rounded-xl border px-4 py-3 text-left transition ${mode === m.value ? "border-primary bg-primary/10" : "border-border/60 bg-card/40 hover:border-primary/40"}`}
            >
              <p className="text-sm font-bold">{m.label}</p>
              <p className="text-xs text-muted-foreground">{m.desc}</p>
            </button>
          ))}
        </div>
        <p className="text-sm text-muted-foreground">
          Données stockées sur cet appareil : <strong>{size} Ko</strong>. Si le site est lent, vide le
          cache et coupe les animations.
        </p>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" onClick={lightClean}>
            <Zap className="size-4" /> Vider le cache
          </Button>
          <Button size="sm" variant="outline" onClick={() => update({ animations: false, autoRefresh: false })}>
            Mode rapide (sans animations)
          </Button>
          <Button size="sm" variant="destructive" onClick={fullReset}>
            <Trash2 className="size-4" /> Tout réinitialiser
          </Button>
        </div>
        {msg && <p className="text-sm text-primary">{msg}</p>}
      </section>

      <section className="surface-card space-y-3 p-4">
        <p className="section-title">Sauvegarde des données</p>
        <p className="text-sm text-muted-foreground">
          Enregistre tout (historique, calendrier, suivi, réglages) dans un fichier, ou restaure une
          sauvegarde sur cet appareil.
        </p>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" onClick={downloadBackup}>
            <Download className="size-4" /> Exporter
          </Button>
          <Button size="sm" variant="outline" onClick={() => fileRef.current?.click()}>
            <Upload className="size-4" /> Importer
          </Button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={onImport}
          />
        </div>
      </section>
    </main>
  );
}
