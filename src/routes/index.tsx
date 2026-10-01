import { createFileRoute, Link, redirect, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useServerFn } from "@tanstack/react-start";
import { SafeAvatar } from "@/components/safe-avatar";
import { Suspense, lazy, useEffect, useMemo, useRef, useState } from "react";
import {
  BadgeCheck,
  Flame,
  Hash,
  Heart,
  Loader2,
  MessageCircle,
  Clock,
  Copy,
  Database,
  Trophy,
  Check,
  Search,
  Send,
  Target,
  TrendingUp,
  Video as VideoIcon,
  Bookmark,
  Calendar,
  Play,
  Sparkles,
  Lightbulb,
  Bell,
  AlertTriangle,
  ArrowUpRight,
  ShieldAlert,
  Settings,
  History,
  Swords,
  FileText,
  Users,
  UserRound,
  LogOut,
} from "lucide-react";

const AlertDetailDialog = lazy(() =>
  import("@/components/alert-detail").then((m) => ({ default: m.AlertDetailDialog })),
);
const AiAssistant = lazy(() =>
  import("@/components/ai-assistant").then((m) => ({ default: m.AiAssistant })),
);
import { AlertEvidenceList } from "@/components/alert-evidence";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { analyzeTikTok } from "@/lib/tiktok.functions";
import type { Report } from "@/lib/report";
import { generateHooks } from "@/lib/hook-generator";
import { detectAlerts, loadAlerts, clearAlerts, type Alert } from "@/lib/alerts";
import { recordSnapshot } from "@/lib/snapshots";
import {
  NO_TIME,
  PUBLISH_TZ,
  hasPublishTime,
  publishDate,
  publishTime,
  publishedAgo,
} from "@/lib/publish-time";
import { saveLastReport } from "@/lib/last-report";
import { takePendingAnalysis } from "@/lib/pending-open";
import { VideoPreview } from "@/components/video-preview";
import { AccountHistoryCard } from "@/components/account-history";
const WhyItWorksSection = lazy(() =>
  import("@/components/why-it-works").then((m) => ({ default: m.WhyItWorksSection })),
);
const DataQualityPanel = lazy(() =>
  import("@/components/data-quality").then((m) => ({ default: m.DataQualityPanel })),
);
import {
  clearAnalyses,
  loadAnalyses,
  saveAnalysis,
  type SavedAnalysis,
} from "@/lib/analyses-history";


export const Route = createFileRoute("/")({
  ssr: false,
  beforeLoad: async () => {
    const { data } = await supabase.auth.getUser();
    if (!data.user) throw redirect({ to: "/login", search: { next: "/" } });
    return { user: data.user };
  },
  head: () => ({
    meta: [
      { title: "ViralScan — Analyse un compte ou une vidéo TikTok par lien" },
      {
        name: "description",
        content:
          "Colle un lien TikTok : score de viralité de la vidéo, santé du compte, niche détectée et hashtags à utiliser. Gratuit et instantané.",
      },
      { property: "og:title", content: "ViralScan — Analyse TikTok par lien" },
      {
        property: "og:description",
        content:
          "Un lien suffit : score de percée, analyse du compte, niche et hashtags recommandés.",
      },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "https://trend-hunter-hero.lovable.app/" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "canonical", href: "https://trend-hunter-hero.lovable.app/" }],

  }),
  component: Index,
});

function fmt(n: number) {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}k`;
  return String(Math.round(n));
}

// Format identique à TikTok : troncature à 1 décimale (36 745 -> 36.7K)
function fmtTikTok(n: number) {
  const trunc = (v: number) => (Math.floor(v * 10) / 10).toFixed(1).replace(/\.0$/, "");
  if (n >= 1_000_000_000) return `${trunc(n / 1_000_000_000)}B`;
  if (n >= 1_000_000) return `${trunc(n / 1_000_000)}M`;
  if (n >= 10_000) return `${trunc(n / 1_000)}K`;
  return n.toLocaleString("fr-FR");
}

function StatPill({ icon, value }: { icon: React.ReactNode; value: string }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-md border border-border/60 bg-secondary/70 px-1.5 py-0.5 text-[10px] font-semibold text-foreground/90">
      <span className="text-primary">{icon}</span>
      {value}
    </span>
  );
}

function TopVideoCard({ item }: { item: import("@/lib/report").TopVideoItem }) {
  return (
    <div className="rounded-xl bg-secondary/50 p-3">
      <div className="flex gap-3">
        {item.cover ? (
          <img
            src={item.cover}
            alt=""
            className="h-16 w-10 shrink-0 rounded object-cover"
            loading="lazy"
            referrerPolicy="no-referrer"
          />
        ) : (
          <div className="flex h-16 w-10 shrink-0 items-center justify-center rounded bg-secondary">
            <VideoIcon className="size-4 text-muted-foreground" />
          </div>
        )}
        <div className="min-w-0 flex-1">
          <p className="text-xs font-medium text-primary">{item.reason}</p>
          <p className="line-clamp-2 text-xs text-foreground">
            {item.desc || "Sans description"}
          </p>
          <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10px] text-muted-foreground">
            <span>
              <span className="font-semibold text-foreground">{fmt(item.views)}</span> vues
            </span>
            <span>
              <span className="font-semibold text-foreground">{item.engagement}%</span> eng.
            </span>
            <span>{item.duration}s</span>
          </div>
          {item.hashtags.length > 0 && (
            <p className="mt-1 line-clamp-1 text-[10px] text-primary">
              {item.hashtags.slice(0, 3).map((h) => `#${h.replace(/^#/, "")}`).join(" ")}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}



function fmtDateTime(iso: string) {
  if (!iso) return "—";
  return new Intl.DateTimeFormat("fr-FR", {
    dateStyle: "short",
    timeStyle: "short",
    timeZone: "Europe/Paris",
  }).format(new Date(iso));
}

type RawRow = {
  id: string;
  url: string;
  desc: string;
  views: number;
  likes: number;
  engagement: number;
  publishedAt: string;
  createTime: number;
  enriched: boolean;
};

function rawRowsOf(report: Report): RawRow[] {
  if (report.recent && report.recent.length > 0)
    return report.recent.map((r) => ({
      id: r.id,
      url: r.url,
      desc: r.desc,
      views: r.views,
      likes: r.likes,
      engagement: r.engagement,
      publishedAt: r.publishedAt,
      createTime: r.createTime ?? 0,
      enriched: r.enriched,
    }));
  if (report.video)
    return [
      {
        id: report.video.id,
        url: report.url,
        desc: report.video.desc,
        views: report.video.views,
        likes: report.video.likes,
        engagement: report.video.engagement,
        publishedAt: report.video.publishedAt,
        createTime: report.video.createTime ?? 0,
        enriched: true,
      },
    ];
  return [];
}

function scoreTone(score: number) {
  if (score >= 75) return "text-success";
  if (score >= 55) return "text-primary";
  if (score >= 35) return "text-warning";
  return "text-accent";
}

type DeltaItem = {
  id: string;
  label: string;
  cover?: string;
  views: number;
  likes: number;
};

type Deltas = {
  at: string;
  followers: number;
  hearts: number;
  views: number;
  likes: number;
  items: DeltaItem[];
};

function shortLabel(desc?: string, id?: string) {
  const clean = (desc ?? "").replace(/#\S+/g, "").trim();
  if (clean) return clean.length > 48 ? `${clean.slice(0, 48)}…` : clean;
  return id ? `Vidéo ${id.slice(-6)}` : "Vidéo";
}

function diffReports(prev: Report, next: Report): Deltas {
  let views = 0;
  let likes = 0;
  const items: DeltaItem[] = [];

  if (next.kind === "video" && prev.kind === "video") {
    // même vidéo uniquement, sinon aucun écart
    if (next.video && prev.video && next.video.id === prev.video.id) {
      views = next.video.views - prev.video.views;
      likes = next.video.likes - prev.video.likes;
      if (views !== 0 || likes !== 0) {
        items.push({
          id: next.video.id,
          label: shortLabel(next.video.desc, next.video.id),
          cover: next.video.cover,
          views,
          likes,
        });
      }
    }
  } else {
    // on ne compare que les vidéos présentes dans les deux analyses
    const before = new Map((prev.recent ?? []).map((v) => [v.id, v]));
    for (const v of next.recent ?? []) {
      const old = before.get(v.id);
      if (!old) continue;
      const dv = v.views - old.views;
      const dl = v.likes - old.likes;
      views += dv;
      likes += dl;
      if (dv !== 0 || dl !== 0) {
        items.push({ id: v.id, label: shortLabel(v.desc, v.id), cover: v.cover, views: dv, likes: dl });
      }
    }
    items.sort((a, b) => b.views - a.views);
  }

  return {
    at: next.fetchedAt,
    followers: next.author.followers - prev.author.followers,
    hearts: next.author.hearts - prev.author.hearts,
    views,
    likes,
    items,
  };
}



function HookGenerator({ report }: { report: Report }) {
  const [hooks, setHooks] = useState<string[]>([]);
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null);

  useEffect(() => {
    setHooks([]);
  }, [report]);

  const generate = () => {
    setHooks(generateHooks(report, 5));
  };

  const copy = (text: string, idx: number) => {
    void navigator.clipboard.writeText(text);
    setCopiedIdx(idx);
    setTimeout(() => setCopiedIdx(null), 2000);
  };

  return (
    <section className="surface-card surface-card-hover p-5 sm:p-6">
      <h2 className="flex items-center gap-2 font-semibold">
        <Lightbulb className="size-4 text-primary" /> Générateur d'accroches virales
      </h2>
      <p className="mt-1 text-sm text-muted-foreground">
        Basé sur les patterns de tes meilleures vidéos, la niche détectée et tes hashtags les plus performants.
      </p>
      <button
        onClick={generate}
        className="mt-4 inline-flex items-center gap-2 rounded-full bg-primary px-5 py-2.5 text-sm font-medium text-primary-foreground transition hover:opacity-90"
      >
        <Sparkles className="size-4" />
        Générer 5 accroches
      </button>

      {hooks.length > 0 && (
        <div className="mt-5 space-y-3">
          {hooks.map((h, i) => (
            <div
              key={i}
              className="flex items-start justify-between gap-3 rounded-xl bg-secondary/50 p-3"
            >
              <p className="text-sm leading-relaxed text-foreground">{h}</p>
              <button
                onClick={() => copy(h, i)}
                className="mt-0.5 shrink-0 rounded-md p-1.5 text-muted-foreground transition hover:bg-secondary hover:text-foreground"
                aria-label="Copier l'accroche"
              >
                {copiedIdx === i ? (
                  <Check className="size-4 text-success" />
                ) : (
                  <Copy className="size-4" />
                )}
              </button>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

function DeltaChip({ label, value }: { label: string; value: number }) {
  if (value === 0) return null;
  return (
    <span
      className={`rounded-full border px-2 py-0.5 text-xs ${
        value > 0 ? "border-success/40 text-success" : "border-destructive/40 text-destructive"
      }`}
    >
      {value > 0 ? "+" : ""}
      {fmt(value)} {label}
    </span>
  );
}

function Index() {
  const { user } = Route.useRouteContext();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [displayName, setDisplayName] = useState("");
  const [editingProfile, setEditingProfile] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function loadProfile() {
      const { data } = await supabase.from("profiles").select("display_name").eq("user_id", user.id).maybeSingle();
      if (!active) return;
      const name = data?.display_name || (typeof user.user_metadata?.['display_name'] === "string" ? user.user_metadata['display_name'] : "");
      setDisplayName(name);
      if (!data) void supabase.from("profiles").upsert({ user_id: user.id, display_name: name || null }, { onConflict: "user_id" });
    }
    void loadProfile();
    return () => { active = false; };
  }, [user.id, user.user_metadata]);

  async function saveProfile() {
    const { error } = await supabase.from("profiles").upsert({ user_id: user.id, display_name: displayName.trim() || null }, { onConflict: "user_id" });
    if (error) { setProfileError("Impossible d’enregistrer ton nom pour le moment."); return; }
    setProfileError(null);
    setEditingProfile(false);
  }

  async function signOut() {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    await navigate({ to: "/login", search: { next: "/" }, replace: true });
  }
  const analyze = useServerFn(analyzeTikTok);
  const [url, setUrl] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [report, setReport] = useState<Report | null>(null);
  const [history, setHistory] = useState<string[]>([]);
  const [copied, setCopied] = useState(false);
  const [hooks, setHooks] = useState<string[]>([]);
  const [auto, setAuto] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [deltas, setDeltas] = useState<Deltas | null>(null);
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [refreshError, setRefreshError] = useState<string | null>(null);
  const [fromCache, setFromCache] = useState(false);
  const [saved, setSaved] = useState<SavedAnalysis[]>([]);
  const lastUrl = useRef<string>("");
  const rawRows = useMemo(() => (report ? rawRowsOf(report) : []), [report]);


  useEffect(() => {
    try {
      const raw = localStorage.getItem("viralscan:history");
      if (raw) setHistory(JSON.parse(raw) as string[]);
    } catch {
      /* ignore */
    }
    setSaved(loadAnalyses());
  }, []);

  const pushHistory = (value: string) => {
    setHistory((prev) => {
      const next = [value, ...prev.filter((x) => x.toLowerCase() !== value.toLowerCase())].slice(0, 6);
      try {
        localStorage.setItem("viralscan:history", JSON.stringify(next));
      } catch {
        /* ignore */
      }
      return next;
    });
  };

  const copyReport = async (r: Report) => {
    const lines = [
      `ViralScan — @${r.author.uniqueId}`,
      `Abonnés : ${r.author.followers} · Likes : ${r.author.hearts} · Vidéos : ${r.author.videoCount}`,
      `État du compte : ${r.account.grade}`,
      `Niche : ${r.niche.name} (${r.niche.confidence}%)`,
      r.video ? `Score de la vidéo : ${r.video.score}/100 — ${r.video.verdict}` : "",
      r.timing?.best ?? "",
      "",
      "Conseils :",
      ...(r.tips ?? r.video?.advices ?? []).map((t) => `- ${t}`),
      "",
      `Hashtags à tester : ${r.suggestedHashtags.join(" ")}`,
    ].filter(Boolean);
    try {
      await navigator.clipboard.writeText(lines.join("\n"));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* ignore */
    }
  };

  const track = (r: Report) => {
    saveLastReport(r);
    recordSnapshot({
      handle: r.author.uniqueId,
      nickname: r.author.nickname,
      avatar: r.author.avatar,
      at: r.fetchedAt,
      followers: r.author.followers,
      hearts: r.author.hearts,
      videoCount: r.author.videoCount,
    });

    const found = detectAlerts(r);
    setAlerts(found.length ? found : loadAlerts(r.author.uniqueId));
    setSaved(saveAnalysis(r));
  };

  const openSaved = (entry: SavedAnalysis) => {
    setReport(entry.report);
    setDeltas(null);
    setError(null);
    setRefreshError(null);
    setFromCache(true);
    lastUrl.current = entry.url;
    setUrl(entry.url);
  };

  useEffect(() => {
    const id = takePendingAnalysis();
    if (!id) return;
    const entry = loadAnalyses().find((a) => a.id === id);
    if (entry) openSaved(entry);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);


  const run = async (value: string) => {
    if (!value.trim() || loading) return;
    setLoading(true);
    setError(null);
    setRefreshError(null);
    setDeltas(null);
    try {
      const res = await analyze({ data: { url: value.trim() } });
      if (res.error || !res.report) {
        setError(res.error ?? "Analyse impossible : TikTok n'a renvoyé aucune donnée exploitable.");
        setReport(null);
        setFromCache(false);
      } else {
        setReport(res.report);
        setFromCache(false);
        track(res.report);
        lastUrl.current = value.trim();
        pushHistory(value.trim());
      }
    } catch {
      setError(
        "Impossible de contacter la source pour le moment (réseau ou TikTok indisponible). Aucune donnée n'a été inventée : réessaie dans un instant.",
      );
    } finally {
      setLoading(false);
    }
  };

  const refresh = async () => {
    const target = lastUrl.current;
    if (!target || loading || refreshing) return;
    setRefreshing(true);
    setRefreshError(null);
    try {
      const res = await analyze({ data: { url: target } });
      if (res.report) {
        track(res.report);
        setFromCache(false);
        setReport((prev) => {
          if (prev) setDeltas(diffReports(prev, res.report!));
          return res.report;
        });
      } else {
        // On conserve les dernières données réelles, en le signalant clairement.
        setFromCache(true);
        setRefreshError(
          `Actualisation impossible : ${res.error ?? "la source n'a rien renvoyé"}. Les valeurs affichées sont celles de la dernière récupération réussie.`,
        );
      }
    } catch {
      setFromCache(true);
      setRefreshError(
        "Actualisation impossible (source injoignable). Les valeurs affichées sont celles de la dernière récupération réussie.",
      );
    } finally {
      setRefreshing(false);
    }
  };

  useEffect(() => {
    if (!auto || !report) return;
    const id = setInterval(() => {
      if (document.visibilityState === "visible" && document.hasFocus()) void refresh();
    }, 120000);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [auto, report]);


  const v = report?.video;

  return (
    <main className="mx-auto w-full max-w-5xl px-4 pb-24 pt-12 sm:px-6">
      <header className="text-center">
        <div className="mb-10 flex flex-wrap items-center justify-end gap-2 text-sm">
          {editingProfile ? (
            <div className="flex flex-wrap items-center justify-end gap-2">
              <Input aria-label="Nom du profil" value={displayName} maxLength={60} onChange={(e) => setDisplayName(e.target.value)} className="w-48" />
              <Button type="button" size="sm" onClick={() => void saveProfile()}>Enregistrer</Button>
              <Button type="button" size="sm" variant="ghost" onClick={() => setEditingProfile(false)}>Annuler</Button>
              {profileError && <span role="alert" className="text-destructive">{profileError}</span>}
            </div>
          ) : (
            <Button type="button" variant="ghost" size="sm" onClick={() => setEditingProfile(true)} title="Modifier le nom du profil" className="min-w-0 max-w-full truncate">
              <UserRound className="size-4" /> <span className="truncate">{displayName || user.email || "Mon compte"}</span>
            </Button>
          )}
          <Button type="button" variant="outline" size="sm" onClick={() => void signOut()} title="Se déconnecter">
            <LogOut className="size-4" /> Déconnexion
          </Button>
        </div>
        <Badge variant="outline" className="mb-4 border-primary/40 text-primary">
          Un lien suffit
        </Badge>
        <h1 className="text-4xl font-bold leading-tight sm:text-5xl">
          Analyse ton <span className="text-gradient">TikTok</span> en 3 secondes
        </h1>
        <p className="mx-auto mt-4 max-w-xl text-muted-foreground">
          Colle le lien d&apos;une vidéo ou d&apos;un compte. On te dit si ça peut percer, ce qui
          cloche sur le compte, ta niche et les hashtags à utiliser.
        </p>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void run(url);
          }}
          className="surface-card mx-auto mt-8 flex max-w-2xl flex-col gap-3 p-3 sm:flex-row"
        >
          <div className="flex flex-1 items-center gap-2 px-2">
            <Search className="size-4 shrink-0 text-muted-foreground" />
            <Input
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://www.tiktok.com/@compte/video/123... ou @compte"
              className="border-0 bg-transparent focus-visible:ring-0"
              aria-label="Lien TikTok"
            />
          </div>
          <Button type="submit" disabled={loading} className="glow sm:w-40">
            {loading ? <Loader2 className="size-4 animate-spin" /> : "Analyser"}
          </Button>
        </form>

        <div className="mt-5 flex flex-wrap items-center justify-center gap-2 text-xs text-muted-foreground">
          {["Score de percée", "Santé du compte", "Niche & hashtags", "Objectif 10k"].map((f) => (
            <span
              key={f}
              className="rounded-full border border-border/70 bg-card/40 px-3 py-1 backdrop-blur"
            >
              {f}
            </span>
          ))}
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
          <Link
            to="/evolution"
            className="inline-flex items-center gap-2 rounded-full border border-primary/40 px-4 py-1.5 text-xs font-semibold text-primary transition hover:bg-primary/10"
          >
            <TrendingUp className="size-3.5" /> Voir l&apos;évolution du compte
          </Link>
          <Link
            to="/alertes"
            className="inline-flex items-center gap-2 rounded-full border border-primary/40 px-4 py-1.5 text-xs font-semibold text-primary transition hover:bg-primary/10"
          >
            <Bell className="size-3.5" /> Historique des alertes
          </Link>
          <Link
            to="/chatbot"
            className="inline-flex items-center gap-2 rounded-full border border-primary/40 px-4 py-1.5 text-xs font-semibold text-primary transition hover:bg-primary/10"
          >
            <Sparkles className="size-3.5" /> Assistant IA
          </Link>
          <Link
            to="/suivi"
            className="inline-flex items-center gap-2 rounded-full border border-primary/40 px-4 py-1.5 text-xs font-semibold text-primary transition hover:bg-primary/10"
          >
            <Users className="size-3.5" /> Suivi multi-comptes
          </Link>
          <Link
            to="/historique"
            className="inline-flex items-center gap-2 rounded-full border border-border px-4 py-1.5 text-xs font-semibold text-muted-foreground transition hover:border-primary/50 hover:text-primary"
          >
            <History className="size-3.5" /> Historique des analyses
          </Link>
          <Link
            to="/calendrier"
            className="inline-flex items-center gap-2 rounded-full border border-border px-4 py-1.5 text-xs font-semibold text-muted-foreground transition hover:border-primary/50 hover:text-primary"
          >
            <Calendar className="size-3.5" /> Calendrier de contenu
          </Link>
          <Link
            to="/rapport"
            className="inline-flex items-center gap-2 rounded-full border border-border px-4 py-1.5 text-xs font-semibold text-muted-foreground transition hover:border-primary/50 hover:text-primary"
          >
            <FileText className="size-3.5" /> Rapport partageable
          </Link>
          <Link
            to="/comparer"
            className="inline-flex items-center gap-2 rounded-full border border-border px-4 py-1.5 text-xs font-semibold text-muted-foreground transition hover:border-primary/50 hover:text-primary"
          >
            <Swords className="size-3.5" /> Comparer deux comptes
          </Link>
          <Link
            to="/parametres"
            className="inline-flex items-center gap-2 rounded-full border border-border px-4 py-1.5 text-xs font-semibold text-muted-foreground transition hover:border-primary/50 hover:text-primary"
          >
            <Settings className="size-3.5" /> Paramètres
          </Link>
        </div>


        {error && <p className="mt-4 text-sm text-destructive">{error}</p>}

        {history.length > 0 && (
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
            <span className="text-xs text-muted-foreground">Récents :</span>
            {history.map((h) => (
              <button
                key={h}
                type="button"
                onClick={() => {
                  setUrl(h);
                  void run(h);
                }}
                className="rounded-full border border-border px-3 py-1 text-xs text-muted-foreground transition hover:border-primary/50 hover:text-primary"
              >
                {h.replace(/^https?:\/\/(www\.)?tiktok\.com\//, "").slice(0, 28)}
              </button>
            ))}
          </div>
        )}
      </header>

      {saved.length > 0 && (
        <section className="surface-card mt-10 p-5 text-left">
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="text-sm font-semibold">Analyses sauvegardées</h2>
            <span className="text-xs text-muted-foreground">
              {saved.length} analyse{saved.length > 1 ? "s" : ""} réellement récupérée
              {saved.length > 1 ? "s" : ""} · stockées sur cet appareil
            </span>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              className="ml-auto"
              onClick={() => setSaved(clearAnalyses())}
            >
              Vider l&apos;historique
            </Button>
          </div>
          <ul className="mt-4 grid gap-2 sm:grid-cols-2">
            {saved.map((a) => (
              <li key={a.id}>
                <button
                  type="button"
                  onClick={() => openSaved(a)}
                  className="flex w-full items-center gap-3 rounded-xl border border-border/60 bg-secondary/40 p-2 text-left transition hover:border-primary/40"
                >
                  {a.cover ? (
                    <img src={a.cover} alt="" className="h-12 w-9 shrink-0 rounded object-cover" loading="lazy" />
                  ) : null}
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold">
                      @{a.handle} · {a.kind === "video" ? "vidéo" : "compte"}
                    </span>
                    <span className="block truncate text-xs text-muted-foreground">
                      {a.views !== null ? `${a.views.toLocaleString("fr-FR")} vues · ` : ""}
                      analysée le {fmtDateTime(a.analyzedAt)}
                    </span>
                  </span>
                  <span className="shrink-0 text-xs">
                    {a.quality === "complete" ? "🟢" : a.quality === "partial" ? "🟡" : "🔴"}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {report && (
        <div className="rise-in mt-12 space-y-6 text-left">
          <Suspense fallback={<div className="surface-card h-24 animate-pulse" />}>
            <DataQualityPanel
              report={report}
              refreshing={refreshing}
              refreshError={refreshError}
              fromCache={fromCache}
              onRefresh={() => void refresh()}
            />
          </Suspense>


          <section className="surface-card flex flex-wrap items-center gap-3 p-4 text-sm">
            <span className="flex items-center gap-2 text-muted-foreground">
              {refreshing ? <Loader2 className="size-4 animate-spin text-primary" /> : null}
              Dernière mise à jour : {fmtDateTime(report.fetchedAt)}
            </span>
            <div className="flex flex-wrap items-center gap-2">
              {deltas ? (
                <>
                  <DeltaChip label="abonnés" value={deltas.followers} />
                  <DeltaChip label="vues" value={deltas.views} />
                  <DeltaChip label="likes" value={deltas.likes} />
                  {deltas.followers === 0 && deltas.views === 0 && deltas.likes === 0 && (
                    <span className="text-xs text-muted-foreground">Aucun changement</span>
                  )}
                </>
              ) : null}
            </div>
            <div className="ml-auto flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setAuto((a) => !a)}
                className={auto ? "border-primary/50 text-primary" : ""}
              >
                {auto ? "Auto : 60 s" : "Auto : off"}
              </Button>
              <Button
                type="button"
                size="sm"
                variant="secondary"
                disabled={refreshing || loading}
                onClick={() => void refresh()}
              >
                Actualiser
              </Button>
            </div>

            {deltas && deltas.items.length > 0 && (
              <div className="w-full space-y-2 border-t border-border/50 pt-3">
                <p className="text-xs uppercase tracking-wide text-muted-foreground">
                  Où ça a bougé depuis la dernière mise à jour
                </p>
                <ul className="space-y-2">
                  {deltas.items.map((it) => (
                    <li key={it.id} className="flex items-center gap-3">
                      {it.cover ? (
                        <img
                          src={it.cover}
                          alt=""
                          className="h-10 w-7 shrink-0 rounded object-cover"
                          loading="lazy"
                        />
                      ) : null}
                      <span className="min-w-0 flex-1 truncate text-xs text-foreground/80">{it.label}</span>
                      <span className="flex shrink-0 items-center gap-1.5">
                        <DeltaChip label="vues" value={it.views} />
                        <DeltaChip label="likes" value={it.likes} />
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>

          <AccountHistoryCard handle={report.author.uniqueId} stamp={report.fetchedAt} />



          <section className="surface-card flex items-start gap-4 p-5">
            <SafeAvatar
              src={report.author.avatar}
              alt={`Photo de profil de ${report.author.nickname}`}
              className="size-16 shrink-0 rounded-full object-cover"
            />
            <div className="min-w-0 flex-1">
              <h2 className="flex items-center gap-2 text-lg font-semibold">
                {report.author.nickname}
                {report.author.verified && <BadgeCheck className="size-4 text-primary" />}
              </h2>
              <p className="text-sm text-muted-foreground">@{report.author.uniqueId}</p>
              {report.author.signature && (
                <p className="mt-1 max-w-xl text-sm text-muted-foreground">{report.author.signature}</p>
              )}
              <div className="mt-3 flex flex-wrap items-baseline gap-x-6 gap-y-1 text-sm">
                <span>
                  <strong className="font-bold text-foreground">{report.author.following.toLocaleString("fr-FR")}</strong>{" "}
                  <span className="text-muted-foreground">Suivis</span>
                </span>
                <span>
                  <strong className="font-bold text-foreground">{report.author.followers.toLocaleString("fr-FR")}</strong>{" "}
                  <span className="text-muted-foreground">Abonnés</span>
                </span>
                <span title={`${fmtTikTok(report.author.hearts)} j'aime au total`}>
                  <strong className="font-bold text-foreground">{report.author.hearts.toLocaleString("fr-FR")}</strong>{" "}
                  <span className="text-muted-foreground">J'aime</span>
                </span>
                <span>
                  <strong className="font-bold text-foreground">{report.author.videoCount.toLocaleString("fr-FR")}</strong>{" "}
                  <span className="text-muted-foreground">Vidéos</span>
                </span>
              </div>
            </div>
          </section>

          {v && (
            <section className="surface-card surface-card-hover p-5 sm:p-6">
              <div className="flex flex-col gap-5 sm:flex-row">
                {v.cover && (
                  <img
                    src={v.cover}
                    alt="Miniature de la vidéo analysée"
                    className="h-56 w-40 shrink-0 rounded-xl object-cover"
                    loading="lazy"
                  />
                )}
                <div className="flex-1">
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <h2 className="font-semibold">Score de percée</h2>
                      <p className="mt-1 max-w-xl text-sm text-muted-foreground">{v.desc}</p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {v.duration}s · son : {v.music || "—"}
                      </p>
                      <div className="mt-2 space-y-0.5 text-xs text-muted-foreground">
                        <p>
                          Date de publication :{" "}
                          <span className="text-foreground">
                            {hasPublishTime(v.createTime) ? publishDate(v.createTime) : v.publishedAt || NO_TIME}
                          </span>
                        </p>
                        <p>
                          🕐 Heure de publication :{" "}
                          <span className="text-foreground">{publishTime(v.createTime)}</span>
                        </p>
                        {hasPublishTime(v.createTime) && (
                          <>
                            <p>
                              Fuseau horaire : <span className="text-foreground">{PUBLISH_TZ}</span>
                            </p>
                            <p>{publishedAgo(v.createTime)}</p>
                          </>
                        )}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className={`text-4xl font-bold ${scoreTone(v.score)}`}>{v.score}</div>
                      <div className="text-xs text-muted-foreground">/100</div>
                    </div>
                  </div>
                  <Progress value={v.score} className="mt-4" />
                  <p className={`mt-2 text-sm font-medium ${scoreTone(v.score)}`}>
                    <Flame className="mr-1 inline size-4" />
                    {v.verdict}
                  </p>

                  <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
                    <Metric label="Vues" value={fmt(v.views)} />
                    <Metric label="Likes" value={fmt(v.likes)} />
                    <Metric label="Commentaires" value={fmt(v.comments)} />
                    <Metric label="Partages" value={fmt(v.shares)} />
                    <Metric label="Engagement" value={`${v.engagement}%`} />
                    <Metric label="Taux de partage" value={`${v.shareRate}%`} />
                    <Metric label="Enregistrements" value={fmt(v.saves)} />
                    <Metric label="Vues / abonnés" value={`x${v.reach}`} />
                  </div>
                </div>
              </div>

              <div className="mt-6 grid gap-4 sm:grid-cols-2">
                <div>
                  <h3 className="mb-3 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
                    Détail du score
                  </h3>
                  <div className="space-y-3">
                    {v.breakdown.map((b) => (
                      <div key={b.label}>
                        <div className="mb-1 flex justify-between text-xs">
                          <span>{b.label}</span>
                          <span className="text-muted-foreground">{Math.round(b.value)}%</span>
                        </div>
                        <Progress value={b.value} />
                      </div>
                    ))}
                  </div>
                </div>
                <div>
                  <h3 className="mb-3 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
                    Ce qu&apos;il faut corriger
                  </h3>
                  <ul className="space-y-2 text-sm text-muted-foreground">
                    {v.advices.length === 0 && <li>Rien à corriger : reproduis ce format.</li>}
                    {v.advices.map((a) => (
                      <li key={a} className="flex gap-2">
                        <span className="text-primary">→</span>
                        {a}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </section>
          )}

          <Suspense fallback={<div className="surface-card h-32 animate-pulse" />}>
            <WhyItWorksSection report={report} />
          </Suspense>



          {report.recent && report.recent.length > 0 && (
            <section className="surface-card surface-card-hover p-5 sm:p-6">
              <h2 className="flex items-center gap-2 font-semibold">
                <VideoIcon className="size-4 text-primary" /> Dernières vidéos
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Stats publiques réelles des {report.recent.length} publications les plus récentes.
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                Les aperçus ne sont pas cliquables : on évite d&apos;ouvrir TikTok et de générer des vues.
              </p>
              <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
                {report.recent.map((r) => (
                  <div
                    key={r.id}
                    className="group overflow-hidden rounded-xl bg-secondary/50"
                  >
                    <div className="relative aspect-[9/16] w-full overflow-hidden bg-black">
                      {r.cover ? (
                        <img
                          src={r.cover}
                          alt={r.desc ? `Aperçu : ${r.desc.slice(0, 60)}` : "Aperçu de la vidéo TikTok"}
                          className="size-full scale-[1.02] object-cover object-center"
                          loading="lazy"
                          referrerPolicy="no-referrer"
                        />
                      ) : (
                        <div className="flex size-full items-center justify-center text-muted-foreground">
                          <VideoIcon className="size-6" />
                        </div>
                      )}
                      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-black/80 to-transparent" />
                      <span className="absolute bottom-1.5 left-2 flex items-center gap-1 text-xs font-semibold text-white drop-shadow">
                        <Play className="size-3 fill-white" />
                        {fmt(r.views)}
                      </span>
                      {r.enriched && (
                        <span
                          className={`absolute right-2 top-2 rounded-md bg-background/85 px-1.5 py-0.5 text-xs font-bold ${scoreTone(r.score)}`}
                        >
                          {r.score}
                        </span>
                      )}
                    </div>
                    <div className="space-y-2 p-2.5">
                      {r.hashtags.length > 0 ? (
                        <p className="line-clamp-1 text-[11px] font-medium text-primary">
                          {r.hashtags.slice(0, 4).map((h) => `#${h.replace(/^#/, "")}`).join(" ")}
                        </p>
                      ) : (
                        <p className="line-clamp-1 text-[11px] text-muted-foreground">
                          {r.desc || "Sans description"}
                        </p>
                      )}

                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-muted-foreground">
                        <span className="font-semibold text-foreground">{fmt(r.views)}</span> vues
                        {r.enriched && (
                          <>
                            <span className="font-semibold text-foreground">{fmt(r.likes)}</span> likes
                            <span className="font-semibold text-emerald-400">{r.engagement}%</span> eng.
                          </>
                        )}
                      </div>

                      {r.enriched && (
                        <div className="flex flex-wrap gap-1.5">
                          <StatPill icon={<Heart className="size-3 fill-current" />} value={fmt(r.likes)} />
                          <StatPill icon={<MessageCircle className="size-3" />} value={fmt(r.comments)} />
                          <StatPill icon={<Send className="size-3" />} value={fmt(r.shares)} />
                          <StatPill icon={<Bookmark className="size-3" />} value={fmt(r.saves)} />
                          <StatPill
                            icon={<Calendar className="size-3" />}
                            value={
                              hasPublishTime(r.createTime)
                                ? `${publishDate(r.createTime)} · ${publishTime(r.createTime)}`
                                : `🕐 ${NO_TIME}`
                            }
                          />
                        </div>
                      )}
                    </div>

                  </div>
                ))}
              </div>
            </section>
          )}

          {report.shadowban && (
            <section className="surface-card surface-card-hover p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="flex items-center gap-2 font-semibold">
                  <ShieldAlert
                    className={`size-4 ${
                      report.shadowban.level === "risk"
                        ? "text-destructive"
                        : report.shadowban.level === "watch"
                          ? "text-amber-400"
                          : "text-primary"
                    }`}
                  />
                  Portée & diffusion
                </h2>
                <span
                  className={`rounded-full px-3 py-1 text-xs font-semibold ${
                    report.shadowban.level === "risk"
                      ? "bg-destructive/15 text-destructive"
                      : report.shadowban.level === "watch"
                        ? "bg-amber-400/15 text-amber-400"
                        : "bg-primary/15 text-primary"
                  }`}
                >
                  {report.shadowban.verdict} · {report.shadowban.risk}%
                </span>
              </div>
              <p className="mt-1 text-sm text-muted-foreground">{report.shadowban.summary}</p>
              <Progress value={report.shadowban.risk} className="mt-3 h-2" />

              <div className="mt-4 grid gap-3 sm:grid-cols-3">
                {[
                  { label: "Vues médianes", value: report.shadowban.medianViews },
                  { label: "Moy. vidéos récentes", value: report.shadowban.recentAvgViews },
                  { label: "Moy. avant", value: report.shadowban.baselineAvgViews },
                ].map((s) => (
                  <div key={s.label} className="rounded-xl border border-border/60 bg-secondary/40 p-3">
                    <div className="text-xs text-muted-foreground">{s.label}</div>
                    <div className="text-lg font-semibold">{s.value.toLocaleString("fr-FR")}</div>
                  </div>
                ))}
              </div>

              <div className="mt-5 space-y-2">
                {report.shadowban.signals.map((sig) => (
                  <div
                    key={sig.label}
                    className="flex gap-3 rounded-xl border border-border/60 bg-secondary/30 p-3 text-sm"
                  >
                    <span className={sig.hit ? "text-destructive" : "text-primary"}>
                      {sig.hit ? "✕" : "✓"}
                    </span>
                    <div>
                      <div className="font-medium">{sig.label}</div>
                      <p className="text-xs text-muted-foreground">{sig.detail}</p>
                    </div>
                  </div>
                ))}
              </div>

              <h3 className="mt-6 text-sm font-semibold">Vidéo par vidéo</h3>
              <div className="mt-3 space-y-2">
                {report.shadowban.videos.map((v) => (
                  <div
                    key={v.id}
                    className={`rounded-xl border p-2 text-sm ${
                      v.flagged ? "border-destructive/40 bg-destructive/5" : "border-border/60 bg-secondary/30"
                    }`}
                  >
                    <div className="flex items-center gap-3">
                    {v.cover && (
                      <img
                        src={v.cover}
                        alt=""
                        loading="lazy"
                        className="h-14 w-10 rounded-md object-cover"
                      />
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="truncate font-medium">{v.desc || "Sans description"}</div>
                      <p className="text-xs text-muted-foreground">{v.note}</p>
                    </div>
                    <span className="shrink-0 text-xs text-muted-foreground">{v.reach}%</span>
                    </div>
                    {v.fixes?.length > 0 && (
                      <div className="mt-2 rounded-lg border border-border/50 bg-background/40 p-2">
                        <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                          À améliorer
                        </p>
                        <ul className="mt-1 space-y-1 text-xs text-muted-foreground">
                          {v.fixes.map((f) => (
                            <li key={f} className="flex gap-2">
                              <span className="text-primary">→</span>
                              <span>{f}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                ))}
              </div>

              <h3 className="mt-6 text-sm font-semibold">Quoi faire</h3>
              <ul className="mt-3 space-y-2 text-sm text-muted-foreground">
                {report.shadowban.actions.map((a) => (
                  <li key={a} className="flex gap-2">
                    <span className="text-primary">→</span>
                    <span>{a}</span>
                  </li>
                ))}
              </ul>
              <p className="mt-4 text-xs text-muted-foreground">
                Estimation basée sur les statistiques disponibles. Cela ne constitue pas une preuve
                d'une limitation TikTok.
              </p>
            </section>
          )}



          {report.topVideos && (
            <section className="surface-card surface-card-hover p-5 sm:p-6">
              <h2 className="flex items-center gap-2 font-semibold">
                <Sparkles className="size-4 text-primary" /> Vidéos à reproduire
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Les formats qui ont le plus fonctionné sur tes dernières publications. Double sur ceux-là.
              </p>

              <div className="mt-5 grid gap-4 sm:grid-cols-3">
                <div className="space-y-3">
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Top vues
                  </h3>
                  {report.topVideos.byViews.map((item) => (
                    <TopVideoCard key={item.id} item={item} />
                  ))}
                </div>
                <div className="space-y-3">
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Top engagement
                  </h3>
                  {report.topVideos.byEngagement.map((item) => (
                    <TopVideoCard key={item.id} item={item} />
                  ))}
                </div>
                <div className="space-y-3">
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Top partages
                  </h3>
                  {report.topVideos.byShares.map((item) => (
                    <TopVideoCard key={item.id} item={item} />
                  ))}
                </div>
              </div>

              <div className="mt-6">
                <h3 className="text-sm font-semibold">Patterns gagnants</h3>
                <div className="mt-3 flex flex-wrap gap-2">
                  {report.topVideos.patterns.map((p) => (
                    <span
                      key={p.label}
                      className="inline-flex items-center rounded-full border border-border/70 bg-secondary/50 px-3 py-1 text-xs"
                    >
                      <span className="text-muted-foreground">{p.label} :</span>
                      <span className="ml-1 font-medium text-foreground">{p.value}</span>
                    </span>
                  ))}
                </div>
              </div>

              <div className="mt-6">
                <h3 className="text-sm font-semibold">Ce qu'il faut faire</h3>
                <ul className="mt-3 space-y-2 text-sm text-muted-foreground">
                  {report.topVideos.takeaways.map((t) => (
                    <li key={t} className="flex gap-2">
                      <span className="text-primary">→</span>
                      <span>{t}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </section>
          )}

          {report.kind === "profile" && report.topVideos && (
            <HookGenerator report={report} />
          )}

          {report.monetization && (
            <section className="surface-card surface-card-hover p-5 sm:p-6">
              <h2 className="flex items-center gap-2 font-semibold">
                <Trophy className="size-4 text-primary" /> Objectif 10 000 abonnés (monétisation)
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                {report.monetization.reached
                  ? "Palier atteint : tu peux demander l'accès au programme Creator Rewards."
                  : `Il te manque ${report.monetization.missing.toLocaleString("fr-FR")} abonnés pour débloquer la monétisation.`}
              </p>

              <Progress
                className="mt-4"
                value={Math.min(100, (report.monetization.followers / 10000) * 100)}
              />
              <div className="mt-2 flex justify-between text-xs text-muted-foreground">
                <span>{report.monetization.followers.toLocaleString("fr-FR")} abonnés</span>
                <span>10 000</span>
              </div>

              {!report.monetization.reached && report.monetization.videosNeeded > 0 && (
                <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {[
                    { k: "Abonnés / vidéo", v: `~${report.monetization.newFollowersPerVideo}` },
                    { k: "Vidéos restantes", v: `~${report.monetization.videosNeeded}` },
                    { k: "Délai estimé", v: `~${report.monetization.weeksNeeded} sem.` },
                    { k: "Rythme visé", v: `${report.monetization.postsPerWeek}/sem.` },
                  ].map((c) => (
                    <div key={c.k} className="rounded-xl bg-secondary/50 p-3">
                      <p className="text-xs text-muted-foreground">{c.k}</p>
                      <p className="mt-1 text-lg font-semibold">{c.v}</p>
                    </div>
                  ))}
                </div>
              )}

              <div className="mt-5 grid gap-5 lg:grid-cols-2">
                <div>
                  <h3 className="text-sm font-medium">Conditions de monétisation</h3>
                  <ul className="mt-3 space-y-2 text-sm">
                    {report.monetization.requirements.map((r) => (
                      <li key={r.label} className="flex gap-2">
                        <span className={r.done ? "text-success" : "text-muted-foreground"}>
                          {r.done ? "✓" : "○"}
                        </span>
                        <span>
                          <span className="font-medium">{r.label}</span>
                          <span className="block text-xs text-muted-foreground">{r.detail}</span>
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
                <div>
                  <h3 className="text-sm font-medium">Plan d'action</h3>
                  <ul className="mt-3 space-y-2 text-sm text-muted-foreground">
                    {report.monetization.steps.map((t) => (
                      <li key={t} className="flex gap-2">
                        <span className="text-primary">→</span>
                        <span>{t}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
              <p className="mt-4 text-xs text-muted-foreground">
                Estimation basée sur tes vues réelles récentes, avec une conversion moyenne de 1,2 % des vues en
                abonnés.
              </p>
            </section>
          )}

          {rawRows.length > 0 && (
            <section className="surface-card surface-card-hover p-5 sm:p-6">
              <h2 className="flex items-center gap-2 font-semibold">
                <Database className="size-4 text-primary" /> Valeurs brutes récupérées
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Chiffres exacts lus sur TikTok, sans arrondi. Extraction du {fmtDateTime(report.fetchedAt)}{" "}
                (heure de Paris).
              </p>
              <div className="mt-4 overflow-x-auto">
                <table className="w-full min-w-[560px] text-left text-sm">
                  <thead className="text-xs uppercase text-muted-foreground">
                    <tr className="border-b border-border">
                      <th className="py-2 pr-3 font-medium">Vidéo</th>
                      <th className="py-2 pr-3 font-medium">Vues</th>
                      <th className="py-2 pr-3 font-medium">Likes</th>
                      <th className="py-2 pr-3 font-medium">Engagement</th>
                      <th className="py-2 pr-3 font-medium">Publiée le</th>
                      <th className="py-2 font-medium">Extraite le</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rawRows.map((r) => (
                      <tr key={r.id} className="border-b border-border/50 last:border-0">
                        <td className="max-w-[220px] py-2 pr-3">
                          <span className="line-clamp-1 text-foreground">
                            {r.desc || "Sans description"}
                          </span>
                        </td>
                        <td className="py-2 pr-3 tabular-nums">{r.views.toLocaleString("fr-FR")}</td>
                        <td className="py-2 pr-3 tabular-nums">
                          {r.enriched ? r.likes.toLocaleString("fr-FR") : "—"}
                        </td>
                        <td className="py-2 pr-3 tabular-nums">{r.enriched ? `${r.engagement}%` : "—"}</td>
                        <td className="py-2 pr-3 text-muted-foreground">
                          {hasPublishTime(r.createTime)
                            ? `${publishDate(r.createTime)} · ${publishTime(r.createTime)}`
                            : r.publishedAt || "—"}
                        </td>
                        <td className="py-2 text-muted-foreground">{fmtDateTime(report.fetchedAt)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}



          {report.tips && report.tips.length > 0 && (
            <section className="surface-card surface-card-hover p-5 sm:p-6">
              <h2 className="flex items-center gap-2 font-semibold">
                <Flame className="size-4 text-primary" /> Conseils pour progresser
              </h2>
              <ul className="mt-3 space-y-2 text-sm text-muted-foreground">
                {report.tips.map((t) => (
                  <li key={t} className="flex gap-2">
                    <span className="text-primary">→</span>
                    {t}
                  </li>
                ))}
              </ul>
            </section>
          )}

          {report.timing && (
            <section className="surface-card surface-card-hover p-5 sm:p-6">
              <h2 className="flex items-center gap-2 font-semibold">
                <Clock className="size-4 text-primary" /> Meilleurs moments pour publier
              </h2>
              <p className="mt-2 text-sm text-muted-foreground">{report.timing.best}</p>
              <p className="mt-1 text-xs text-muted-foreground">Créneaux calculés en heure de Paris, sur tes dernières vidéos publiques.</p>
              <div className="mt-4 grid gap-6 sm:grid-cols-2">
                <div>
                  <h3 className="mb-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Par créneau horaire
                  </h3>
                  <div className="space-y-3">
                    {report.timing.slots.map((s, i) => (
                      <div key={s.label}>
                        <div className="mb-1 flex justify-between text-xs">
                          <span>
                            {s.label} · {s.count} vidéo(s)
                          </span>
                          <span className="text-muted-foreground">{fmt(s.avgViews)} vues moy.</span>
                        </div>
                        <Progress
                          value={(s.avgViews / Math.max(report.timing!.slots[0]!.avgViews, 1)) * 100}
                          className={i === 0 ? "opacity-100" : "opacity-70"}
                        />
                      </div>
                    ))}
                  </div>
                </div>
                <div>
                  <h3 className="mb-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Par jour
                  </h3>
                  <div className="space-y-3">
                    {report.timing.days.map((d) => (
                      <div key={d.label}>
                        <div className="mb-1 flex justify-between text-xs">
                          <span>
                            {d.label} · {d.count} vidéo(s)
                          </span>
                          <span className="text-muted-foreground">{fmt(d.avgViews)} vues moy.</span>
                        </div>
                        <Progress value={(d.avgViews / Math.max(report.timing!.days[0]!.avgViews, 1)) * 100} />
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </section>
          )}

          {report.hashtagStats && report.hashtagStats.length > 0 && (
            <section className="surface-card surface-card-hover p-5 sm:p-6">
              <h2 className="flex items-center gap-2 font-semibold">
                <Hash className="size-4 text-primary" /> Performance réelle de tes hashtags
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Uniquement les hashtags utilisés sur au moins 2 vidéos. x1,0 = dans ta moyenne de vues.
              </p>
              <div className="mt-4 grid gap-2 sm:grid-cols-2">
                {report.hashtagStats.map((h) => (
                  <div
                    key={h.tag}
                    className="flex items-center justify-between rounded-lg bg-secondary/60 px-3 py-2 text-sm"
                  >
                    <span className="truncate">{h.tag}</span>
                    <span className="ml-3 shrink-0 text-xs text-muted-foreground">
                      {h.count} vidéos · {fmt(h.avgViews)} vues ·{" "}
                      <span className={h.lift >= 1 ? "text-success" : "text-accent"}>x{h.lift}</span>
                    </span>
                  </div>
                ))}
              </div>
            </section>
          )}

          <div className="grid gap-6 md:grid-cols-2">
            <section className="surface-card surface-card-hover p-5 sm:p-6">
              <h2 className="flex items-center gap-2 font-semibold">
                <Target className="size-4 text-primary" /> État du compte
              </h2>
              <p className="mt-2 text-lg font-semibold text-primary">{report.account.grade}</p>
              <div className="mt-4 grid grid-cols-2 gap-3">
                <Metric label="Likes / vidéo (moy.)" value={fmt(report.account.avgLikesPerVideo)} />
                <Metric label="Likes / abonné" value={`x${report.account.likesPerFollower}`} />
                <Metric label="Régularité" value={report.account.consistency} />
                <Metric label="Abonnés / abonnements" value={`x${report.account.followerRatio}`} />
              </div>
              <ul className="mt-4 space-y-2 text-sm text-muted-foreground">
                {report.account.insights.map((i) => (
                  <li key={i} className="flex gap-2">
                    <span className="text-accent">→</span>
                    {i}
                  </li>
                ))}
              </ul>
            </section>

            <section className="surface-card surface-card-hover p-5 sm:p-6">
              <h2 className="flex items-center gap-2 font-semibold">
                <MessageCircle className="size-4 text-primary" /> Niche
              </h2>
              <p className="mt-2 text-lg font-semibold">{report.niche.name}</p>
              <p className="text-sm text-muted-foreground">
                Cohérence du contenu : {report.niche.confidence}%
              </p>
              <div className="mt-4 space-y-3">
                {report.niche.ranking.length === 0 && (
                  <p className="text-sm text-muted-foreground">
                    Pas assez de mots-clés dans la description ou la bio pour identifier la niche.
                  </p>
                )}
                {report.niche.ranking.map((r) => (
                  <div key={r.name}>
                    <div className="mb-1 flex justify-between text-xs">
                      <span>{r.name}</span>
                      <span className="text-muted-foreground">{r.hits} signaux</span>
                    </div>
                    <Progress value={Math.min(100, r.hits * 20)} />
                  </div>
                ))}
              </div>
            </section>
          </div>

          <section className="surface-card surface-card-hover p-5 sm:p-6">
            <h2 className="flex items-center gap-2 font-semibold">
              <Hash className="size-4 text-primary" /> Hashtags
            </h2>
            {v && v.hashtags.length > 0 && (
              <>
                <p className="mt-3 text-sm text-muted-foreground">Utilisés sur cette vidéo</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {v.hashtags.map((h) => (
                    <Badge key={h} variant="secondary">
                      {h}
                    </Badge>
                  ))}
                </div>
              </>
            )}
            <p className="mt-4 text-sm text-muted-foreground">À tester dans ta niche</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {report.suggestedHashtags.map((h) => (
                <Badge key={h} variant="outline" className="border-primary/40 text-primary">
                  {h}
                </Badge>
              ))}
            </div>
            <p className="mt-3 text-xs text-muted-foreground">
              Recette : 1 hashtag large + 2 de niche + 1 de tendance, 5 maximum.
            </p>
          </section>

          <AlertsPanel
            alerts={alerts}
            handle={report.author.uniqueId}
            onClear={() => {
              clearAlerts(report.author.uniqueId);
              setAlerts([]);
            }}
          />



          <div className="flex flex-col items-center gap-3">
            <Button variant="outline" onClick={() => void copyReport(report)}>
              {copied ? <Check className="size-4" /> : <Copy className="size-4" />}
              {copied ? "Rapport copié" : "Copier le rapport"}
            </Button>
            <p className="flex items-center justify-center gap-2 text-xs text-muted-foreground">
              <Send className="size-3" /> Données publiques TikTok au moment de l&apos;analyse.
            </p>
          </div>
        </div>
      )}
      <Suspense fallback={null}>
        <AiAssistant report={report} />
      </Suspense>
    </main>
  );

}


function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg bg-secondary/60 px-3 py-2">
      <p className="text-[11px] text-muted-foreground">{label}</p>
      <p className="text-sm font-semibold">{value}</p>
    </div>
  );
}

function AlertsPanel({
  alerts,
  handle,
  onClear,
}: {
  alerts: Alert[];
  handle: string;
  onClear: () => void;
}) {
  const styles: Record<Alert["level"], string> = {
    good: "border-success/40 bg-success/5",
    warn: "border-destructive/40 bg-destructive/5",
    info: "border-primary/40 bg-primary/5",
  };
  const icons: Record<Alert["level"], typeof Bell> = {
    good: ArrowUpRight,
    warn: AlertTriangle,
    info: Hash,
  };

  return (
    <section className="glass-card rounded-2xl p-5">
      <div className="flex items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 text-lg font-semibold">
          <Bell className="size-5 text-primary" /> Alertes du compte
        </h2>
        <div className="flex items-center gap-1">
          <Link
            to="/alertes"
            className="rounded-full border border-primary/40 px-3 py-1 text-xs font-semibold text-primary transition hover:bg-primary/10"
          >
            Historique
          </Link>
        {alerts.length > 0 && (
          <Button variant="ghost" size="sm" onClick={onClear}>
            Effacer
          </Button>
        )}
        </div>
      </div>
      <p className="mt-1 text-xs text-muted-foreground">
        Comparaison automatique avec le dernier relevé de @{handle} : pics d&apos;abonnés ou de
        J&apos;aime, hashtags qui décollent, chute d&apos;engagement, changement de niche.
      </p>

      {alerts.length === 0 ? (
        <p className="mt-4 rounded-xl border border-border/60 bg-secondary/40 p-4 text-sm text-muted-foreground">
          Aucune alerte pour l&apos;instant. Le premier scan sert de référence : les alertes
          apparaissent dès la prochaine analyse (ou au rafraîchissement auto) si les chiffres bougent.
        </p>
      ) : (
        <ul className="mt-4 space-y-3">
          {alerts.map((a) => {
            const Icon = icons[a.level];
            return (
              <li key={a.id} className={`rounded-xl border p-4 ${styles[a.level]}`}>
                <div className="flex items-start gap-3">
                  <Icon className="mt-0.5 size-4 shrink-0" />
                  <div className="min-w-0">
                    <p className="text-sm font-semibold">{a.title}</p>
                    <p className="mt-0.5 text-xs text-muted-foreground">{a.detail}</p>
                    <p className="mt-2 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                      Causes probables
                    </p>
                    <ul className="mt-1 space-y-1 text-xs text-muted-foreground">
                      {a.causes.map((c, i) => (
                        <li key={i}>• {c}</li>
                      ))}
                    </ul>
                    <AlertEvidenceList evidence={a.evidence} tags={a.triggerTags} />
                    <Suspense fallback={null}>
                      <AlertDetailDialog alert={a} />
                    </Suspense>
                    <p className="mt-2 text-[11px] text-muted-foreground/70">
                      {new Date(a.at).toLocaleString("fr-FR", { timeZone: "Europe/Paris" })}
                    </p>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
