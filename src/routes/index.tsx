import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  Flame,
  Hash,
  Plus,
  Sparkles,
  Target,
  Trash2,
  TrendingDown,
  TrendingUp,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  accountEvolution,
  analyzeHashtags,
  detectNiche,
  scoreVideo,
  suggestHashtags,
  type VideoEntry,
} from "@/lib/analysis";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "ViralScan — Analyse tes vidéos et ton compte TikTok" },
      {
        name: "description",
        content:
          "Colle les stats de tes vidéos TikTok : score de viralité, évolution du compte, niche détectée et hashtags qui performent.",
      },
      { property: "og:title", content: "ViralScan — Analyse TikTok" },
      {
        property: "og:description",
        content:
          "Score de viralité par vidéo, évolution du compte, niche et hashtags gagnants. Gratuit, sans connexion.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

const STORAGE_KEY = "viralscan.videos.v1";

const EMPTY = {
  title: "",
  url: "",
  description: "",
  date: "",
  views: "",
  likes: "",
  comments: "",
  shares: "",
  saves: "",
  followers: "",
};

const DEMO: VideoEntry[] = [
  {
    id: "d1",
    title: "3 astuces pour filmer comme un pro",
    url: "",
    description: "astuce tuto lumière #astuce #tuto #pourtoi",
    date: "2026-06-02",
    views: 12400,
    likes: 940,
    comments: 61,
    shares: 88,
    saves: 210,
    followers: 3200,
  },
  {
    id: "d2",
    title: "Mon setup à 200€",
    url: "",
    description: "tech setup micro #tech #setup #pourtoi",
    date: "2026-06-19",
    views: 48000,
    likes: 5100,
    comments: 320,
    shares: 640,
    saves: 1400,
    followers: 3600,
  },
  {
    id: "d3",
    title: "Pourquoi tes vidéos ne percent pas",
    url: "",
    description: "astuce conseil accroche #astuce #conseil #viral",
    date: "2026-07-11",
    views: 156000,
    likes: 21000,
    comments: 1450,
    shares: 3100,
    saves: 6200,
    followers: 5400,
  },
];

function fmt(n: number) {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}k`;
  return String(Math.round(n));
}

function scoreTone(score: number) {
  if (score >= 75) return "text-success";
  if (score >= 55) return "text-primary";
  if (score >= 35) return "text-warning";
  return "text-accent";
}

function Index() {
  const [videos, setVideos] = useState<VideoEntry[]>([]);
  const [form, setForm] = useState({ ...EMPTY });
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) setVideos(JSON.parse(raw) as VideoEntry[]);
    } catch {
      /* ignore */
    }
    setLoaded(true);
  }, []);

  useEffect(() => {
    if (loaded) localStorage.setItem(STORAGE_KEY, JSON.stringify(videos));
  }, [videos, loaded]);

  const scored = useMemo(() => videos.map(scoreVideo), [videos]);
  const niche = useMemo(() => detectNiche(videos), [videos]);
  const hashtags = useMemo(() => analyzeHashtags(scored), [scored]);
  const evo = useMemo(() => accountEvolution(scored), [scored]);
  const suggestions = useMemo(
    () => suggestHashtags(niche.name, hashtags.map((h) => h.tag)),
    [niche.name, hashtags],
  );

  const set = (k: keyof typeof EMPTY, v: string) => setForm((f) => ({ ...f, [k]: v }));
  const num = (v: string) => Math.max(0, Number(v.replace(/\s/g, "")) || 0);

  const add = (e: React.FormEvent) => {
    e.preventDefault();
    const entry: VideoEntry = {
      id: crypto.randomUUID(),
      title: form.title.trim() || "Vidéo sans titre",
      url: form.url.trim(),
      description: form.description.trim(),
      date: form.date || new Date().toISOString().slice(0, 10),
      views: num(form.views),
      likes: num(form.likes),
      comments: num(form.comments),
      shares: num(form.shares),
      saves: num(form.saves),
      followers: num(form.followers),
    };
    setVideos((v) => [...v, entry]);
    setForm({ ...EMPTY, followers: form.followers });
  };

  const hasData = scored.length > 0;

  return (
    <main className="mx-auto w-full max-w-6xl px-4 pb-24 pt-10 sm:px-6">
      <header className="mb-10">
        <Badge variant="outline" className="mb-4 border-primary/40 text-primary">
          Analyse TikTok · sans connexion
        </Badge>
        <h1 className="text-4xl font-bold leading-tight sm:text-5xl">
          Est-ce que ta vidéo <span className="text-gradient">va percer</span> ?
        </h1>
        <p className="mt-4 max-w-2xl text-muted-foreground">
          Entre les stats de tes vidéos (vues, likes, partages…). ViralScan calcule un score de
          viralité, suit l&apos;évolution de ton compte, détecte ta niche et te dit quels hashtags
          fonctionnent.
        </p>
      </header>

      <div className="grid gap-6 lg:grid-cols-[380px_1fr]">
        <section className="surface-card h-fit p-5">
          <h2 className="mb-4 flex items-center gap-2 text-lg font-semibold">
            <Plus className="size-4 text-primary" /> Ajouter une vidéo
          </h2>
          <form onSubmit={add} className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="title">Titre / accroche</Label>
              <Input id="title" value={form.title} onChange={(e) => set("title", e.target.value)} placeholder="Mon setup à 200€" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="url">Lien TikTok (optionnel)</Label>
              <Input id="url" value={form.url} onChange={(e) => set("url", e.target.value)} placeholder="https://www.tiktok.com/@..." />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="description">Description + hashtags</Label>
              <Textarea
                id="description"
                rows={3}
                value={form.description}
                onChange={(e) => set("description", e.target.value)}
                placeholder="astuce tournage #astuce #tuto #pourtoi"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="date">Date</Label>
                <Input id="date" type="date" value={form.date} onChange={(e) => set("date", e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="followers">Abonnés</Label>
                <Input id="followers" inputMode="numeric" value={form.followers} onChange={(e) => set("followers", e.target.value)} placeholder="3200" />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="views">Vues</Label>
                <Input id="views" inputMode="numeric" value={form.views} onChange={(e) => set("views", e.target.value)} placeholder="12400" />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="likes">Likes</Label>
                <Input id="likes" inputMode="numeric" value={form.likes} onChange={(e) => set("likes", e.target.value)} placeholder="940" />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="comments">Commentaires</Label>
                <Input id="comments" inputMode="numeric" value={form.comments} onChange={(e) => set("comments", e.target.value)} placeholder="61" />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="shares">Partages</Label>
                <Input id="shares" inputMode="numeric" value={form.shares} onChange={(e) => set("shares", e.target.value)} placeholder="88" />
              </div>
              <div className="space-y-1.5 col-span-2">
                <Label htmlFor="saves">Enregistrements</Label>
                <Input id="saves" inputMode="numeric" value={form.saves} onChange={(e) => set("saves", e.target.value)} placeholder="210" />
              </div>
            </div>
            <Button type="submit" className="w-full glow">
              Analyser cette vidéo
            </Button>
            {!hasData && (
              <Button type="button" variant="secondary" className="w-full" onClick={() => setVideos(DEMO)}>
                Charger un exemple
              </Button>
            )}
          </form>
        </section>

        <section className="space-y-6">
          {!hasData ? (
            <div className="surface-card flex min-h-[320px] flex-col items-center justify-center p-10 text-center">
              <Sparkles className="mb-4 size-8 text-primary" />
              <h2 className="text-xl font-semibold">Aucune vidéo analysée</h2>
              <p className="mt-2 max-w-sm text-sm text-muted-foreground">
                Ajoute au moins une vidéo à gauche pour voir ton score de viralité, ta niche et tes
                hashtags gagnants.
              </p>
            </div>
          ) : (
            <>
              <div className="grid gap-4 sm:grid-cols-3">
                <StatCard label="Score moyen" value={`${evo.avgScore}/100`} icon={<Flame className="size-4 text-accent" />} hint={`${scored.length} vidéo(s)`} />
                <StatCard
                  label="Tendance des vues"
                  value={`${evo.viewsTrend > 0 ? "+" : ""}${evo.viewsTrend}%`}
                  icon={evo.viewsTrend >= 0 ? <TrendingUp className="size-4 text-success" /> : <TrendingDown className="size-4 text-destructive" />}
                  hint="2e moitié vs 1re moitié"
                />
                <StatCard label="Niche détectée" value={niche.name} icon={<Target className="size-4 text-primary" />} hint={`${niche.confidence}% de cohérence`} />
              </div>

              <Tabs defaultValue="videos">
                <TabsList className="grid w-full grid-cols-4">
                  <TabsTrigger value="videos">Vidéos</TabsTrigger>
                  <TabsTrigger value="compte">Compte</TabsTrigger>
                  <TabsTrigger value="niche">Niche</TabsTrigger>
                  <TabsTrigger value="hashtags">Hashtags</TabsTrigger>
                </TabsList>

                <TabsContent value="videos" className="mt-4 space-y-4">
                  {[...scored].sort((a, b) => b.score - a.score).map((v) => (
                    <article key={v.id} className="surface-card p-5">
                      <div className="flex items-start justify-between gap-4">
                        <div>
                          <h3 className="font-semibold">{v.title}</h3>
                          <p className="text-xs text-muted-foreground">
                            {v.date} · {fmt(v.views)} vues · {fmt(v.likes)} likes
                          </p>
                        </div>
                        <div className="flex items-center gap-3">
                          <div className="text-right">
                            <div className={`text-2xl font-bold ${scoreTone(v.score)}`}>{v.score}</div>
                            <div className="text-[11px] text-muted-foreground">/100</div>
                          </div>
                          <Button size="icon" variant="ghost" aria-label="Supprimer" onClick={() => setVideos((prev) => prev.filter((p) => p.id !== v.id))}>
                            <Trash2 className="size-4" />
                          </Button>
                        </div>
                      </div>
                      <Progress value={v.score} className="mt-3" />
                      <p className={`mt-2 text-sm font-medium ${scoreTone(v.score)}`}>{v.verdict}</p>
                      <div className="mt-4 grid grid-cols-2 gap-3 text-xs sm:grid-cols-4">
                        <Metric label="Engagement" value={`${v.engagement.toFixed(1)}%`} />
                        <Metric label="Partages" value={`${v.shareRate.toFixed(2)}%`} />
                        <Metric label="Enregistrés" value={`${v.saveRate.toFixed(2)}%`} />
                        <Metric label="Vues / abonnés" value={`x${v.reach.toFixed(1)}`} />
                      </div>
                      {v.advices.length > 0 && (
                        <ul className="mt-4 space-y-1.5 text-sm text-muted-foreground">
                          {v.advices.map((a) => (
                            <li key={a} className="flex gap-2">
                              <span className="text-primary">→</span>
                              {a}
                            </li>
                          ))}
                        </ul>
                      )}
                    </article>
                  ))}
                </TabsContent>

                <TabsContent value="compte" className="mt-4 space-y-4">
                  <div className="surface-card p-5">
                    <h3 className="mb-4 font-semibold">Évolution des vues</h3>
                    <div className="h-64">
                      <ResponsiveContainer width="100%" height="100%">
                        <AreaChart data={evo.series}>
                          <defs>
                            <linearGradient id="v" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="0%" stopColor="var(--color-chart-1)" stopOpacity={0.6} />
                              <stop offset="100%" stopColor="var(--color-chart-1)" stopOpacity={0} />
                            </linearGradient>
                          </defs>
                          <CartesianGrid stroke="var(--color-border)" vertical={false} />
                          <XAxis dataKey="date" stroke="var(--color-muted-foreground)" fontSize={11} />
                          <YAxis stroke="var(--color-muted-foreground)" fontSize={11} tickFormatter={(v: number) => fmt(v)} />
                          <Tooltip
                            contentStyle={{
                              background: "var(--color-card)",
                              border: "1px solid var(--color-border)",
                              borderRadius: 12,
                              color: "var(--color-foreground)",
                            }}
                          />
                          <Area type="monotone" dataKey="vues" stroke="var(--color-chart-1)" fill="url(#v)" strokeWidth={2} />
                        </AreaChart>
                      </ResponsiveContainer>
                    </div>
                  </div>

                  <div className="surface-card p-5">
                    <h3 className="mb-4 font-semibold">Score de viralité dans le temps</h3>
                    <div className="h-56">
                      <ResponsiveContainer width="100%" height="100%">
                        <LineChart data={evo.series}>
                          <CartesianGrid stroke="var(--color-border)" vertical={false} />
                          <XAxis dataKey="date" stroke="var(--color-muted-foreground)" fontSize={11} />
                          <YAxis domain={[0, 100]} stroke="var(--color-muted-foreground)" fontSize={11} />
                          <Tooltip
                            contentStyle={{
                              background: "var(--color-card)",
                              border: "1px solid var(--color-border)",
                              borderRadius: 12,
                              color: "var(--color-foreground)",
                            }}
                          />
                          <Line type="monotone" dataKey="score" stroke="var(--color-chart-2)" strokeWidth={2} dot={false} />
                        </LineChart>
                      </ResponsiveContainer>
                    </div>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="surface-card p-5">
                      <p className="text-xs uppercase tracking-wide text-muted-foreground">Ce qui a changé</p>
                      <ul className="mt-3 space-y-2 text-sm">
                        <li>
                          Vues moyennes : <strong className={evo.viewsTrend >= 0 ? "text-success" : "text-destructive"}>{evo.viewsTrend > 0 ? "+" : ""}{evo.viewsTrend}%</strong>
                        </li>
                        <li>
                          Qualité (score) : <strong className={evo.scoreTrend >= 0 ? "text-success" : "text-destructive"}>{evo.scoreTrend > 0 ? "+" : ""}{evo.scoreTrend}%</strong>
                        </li>
                        <li>Engagement moyen : <strong>{evo.avgEngagement}%</strong></li>
                      </ul>
                    </div>
                    <div className="surface-card p-5">
                      <p className="text-xs uppercase tracking-wide text-muted-foreground">Repères</p>
                      <ul className="mt-3 space-y-2 text-sm">
                        <li>Meilleure vidéo : <strong>{evo.best?.title ?? "—"}</strong> ({evo.best?.score ?? 0}/100)</li>
                        <li>Plus faible : <strong>{evo.worst?.title ?? "—"}</strong> ({evo.worst?.score ?? 0}/100)</li>
                        <li className="text-muted-foreground">
                          Reproduis le format de ta meilleure vidéo : même longueur, même type d&apos;accroche.
                        </li>
                      </ul>
                    </div>
                  </div>
                </TabsContent>

                <TabsContent value="niche" className="mt-4 space-y-4">
                  <div className="surface-card p-5">
                    <h3 className="font-semibold">Niche dominante : {niche.name}</h3>
                    <p className="mt-1 text-sm text-muted-foreground">
                      Cohérence du contenu : {niche.confidence}%. Plus c&apos;est haut, plus l&apos;algorithme
                      identifie clairement ton audience.
                    </p>
                    <div className="mt-4 space-y-3">
                      {niche.ranking.length === 0 && (
                        <p className="text-sm text-muted-foreground">
                          Ajoute des descriptions plus détaillées pour affiner la détection.
                        </p>
                      )}
                      {niche.ranking.map((r) => (
                        <div key={r.name}>
                          <div className="mb-1 flex justify-between text-sm">
                            <span>{r.name}</span>
                            <span className="text-muted-foreground">{r.hits} signaux</span>
                          </div>
                          <Progress value={Math.min(100, r.hits * 20)} />
                        </div>
                      ))}
                    </div>
                  </div>
                  <div className="surface-card p-5 text-sm">
                    <h3 className="mb-2 font-semibold">Conseils de positionnement</h3>
                    <ul className="space-y-1.5 text-muted-foreground">
                      <li>→ Garde 80% de tes vidéos dans la même niche pendant 3 semaines.</li>
                      <li>→ Un format récurrent (même intro) accélère la reconnaissance par l&apos;audience.</li>
                      <li>→ Teste 1 vidéo hors-niche max par semaine pour élargir sans casser le ciblage.</li>
                    </ul>
                  </div>
                </TabsContent>

                <TabsContent value="hashtags" className="mt-4 space-y-4">
                  <div className="surface-card p-5">
                    <h3 className="mb-4 flex items-center gap-2 font-semibold">
                      <Hash className="size-4 text-primary" /> Tes hashtags
                    </h3>
                    {hashtags.length === 0 ? (
                      <p className="text-sm text-muted-foreground">
                        Aucun hashtag détecté dans tes descriptions.
                      </p>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full text-sm">
                          <thead className="text-left text-xs uppercase text-muted-foreground">
                            <tr>
                              <th className="pb-2">Hashtag</th>
                              <th className="pb-2">Utilisé</th>
                              <th className="pb-2">Vues moy.</th>
                              <th className="pb-2">Score moy.</th>
                            </tr>
                          </thead>
                          <tbody>
                            {hashtags.map((h) => (
                              <tr key={h.tag} className="border-t border-border/60">
                                <td className="py-2 font-medium">{h.tag}</td>
                                <td className="py-2 text-muted-foreground">{h.uses}x</td>
                                <td className="py-2 text-muted-foreground">{fmt(h.avgViews)}</td>
                                <td className={`py-2 font-semibold ${scoreTone(h.avgScore)}`}>{h.avgScore}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                  <div className="surface-card p-5">
                    <h3 className="mb-3 font-semibold">À tester dans ta niche</h3>
                    <div className="flex flex-wrap gap-2">
                      {suggestions.map((s) => (
                        <Badge key={s} variant="outline" className="border-primary/40 text-primary">
                          {s}
                        </Badge>
                      ))}
                    </div>
                    <p className="mt-3 text-xs text-muted-foreground">
                      Recette : 1 hashtag large + 2 de niche + 1 de tendance. Maximum 5.
                    </p>
                  </div>
                </TabsContent>
              </Tabs>
            </>
          )}
        </section>
      </div>
    </main>
  );
}

function StatCard({ label, value, hint, icon }: { label: string; value: string; hint: string; icon: React.ReactNode }) {
  return (
    <div className="surface-card p-4">
      <div className="flex items-center justify-between">
        <p className="text-xs uppercase tracking-wide text-muted-foreground">{label}</p>
        {icon}
      </div>
      <p className="mt-2 truncate text-xl font-bold">{value}</p>
      <p className="text-xs text-muted-foreground">{hint}</p>
    </div>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg bg-secondary/60 px-3 py-2">
      <p className="text-[11px] text-muted-foreground">{label}</p>
      <p className="font-semibold">{value}</p>
    </div>
  );
}
