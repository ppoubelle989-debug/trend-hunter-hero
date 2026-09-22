import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  Bell,
  BellRing,
  Loader2,
  Plus,
  RefreshCw,
  Trash2,
  Users,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { analyzeTikTok } from "@/lib/tiktok.functions";
import { detectAlerts, type Alert } from "@/lib/alerts";
import { recordSnapshot } from "@/lib/snapshots";
import {
  notifyEnabled,
  notifyState,
  pushNotification,
  requestNotify,
  setNotifyEnabled,
} from "@/lib/notify";
import {
  deltaOf,
  loadWatchlist,
  profileUrlOf,
  removeWatched,
  upsertWatched,
  type WatchedAccount,
} from "@/lib/watchlist";

export const Route = createFileRoute("/suivi")({
  head: () => ({
    meta: [
      { title: "Suivi multi-comptes TikTok en continu | ViralScan" },
      {
        name: "description",
        content:
          "Surveille plusieurs comptes TikTok en continu : relevés automatiques, alertes de pics et de chutes, et comparaison des performances compte par compte.",
      },
      { property: "og:title", content: "Suivi multi-comptes TikTok en continu" },
      {
        property: "og:description",
        content:
          "Ajoute tes comptes et ceux de tes concurrents, laisse ViralScan relever les chiffres et te prévenir des changements.",
      },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "https://trend-hunter-hero.lovable.app/suivi" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "canonical", href: "https://trend-hunter-hero.lovable.app/suivi" }],
  }),
  component: WatchPage,
});

const REFRESH_MS = 15 * 60 * 1000;

function fmt(n: number) {
  return n.toLocaleString("fr-FR");
}

function fmtDate(iso: string) {
  return new Date(iso).toLocaleString("fr-FR", {
    timeZone: "Europe/Paris",
    dateStyle: "short",
    timeStyle: "short",
  });
}

function Delta({ value, unit }: { value: number; unit?: "percent" }) {
  if (!value) return <span className="text-muted-foreground">=</span>;
  const up = value > 0;
  const text = `${up ? "+" : ""}${unit === "percent" ? value.toFixed(2) + " pt" : fmt(value)}`;
  return (
    <span className={up ? "text-success font-semibold" : "text-destructive font-semibold"}>
      {text}
    </span>
  );
}

function WatchPage() {
  const analyze = useServerFn(analyzeTikTok);
  const [accounts, setAccounts] = useState<WatchedAccount[]>([]);
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [lastRun, setLastRun] = useState<string | null>(null);
  const running = useRef(false);
  const [notifOn, setNotifOn] = useState(false);
  const [notifSupported, setNotifSupported] = useState(true);

  useEffect(() => {
    setAccounts(loadWatchlist());
    setNotifSupported(notifyState() !== "unsupported");
    setNotifOn(notifyEnabled());
  }, []);

  const toggleNotif = useCallback(async () => {
    if (notifOn) {
      setNotifyEnabled(false);
      setNotifOn(false);
      return;
    }
    const ok = await requestNotify();
    setNotifOn(ok);
    if (!ok) setError("Les notifications sont bloquées dans les réglages du navigateur.");
  }, [notifOn]);

  const check = useCallback(
    async (url: string) => {
      const res = await analyze({ data: { url } });
      if (!res.report) throw new Error(res.error ?? "Analyse impossible.");
      const report = res.report;
      const list = upsertWatched(report);
      recordSnapshot({
        handle: report.author.uniqueId,
        nickname: report.author.nickname,
        avatar: report.author.avatar,
        at: report.fetchedAt,
        followers: report.author.followers,
        hearts: report.author.hearts,
        videoCount: report.author.videoCount,
      });
      const fresh = detectAlerts(report);
      return { list, fresh };
    },
    [analyze],
  );

  const add = useCallback(async () => {
    const url = profileUrlOf(input);
    if (!url) return;
    setError(null);
    setBusy("add");
    try {
      const { list } = await check(url);
      setAccounts(list);
      setInput("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Analyse impossible.");
    } finally {
      setBusy(null);
    }
  }, [check, input]);

  const refreshAll = useCallback(async () => {
    if (running.current) return;
    const list = loadWatchlist();
    if (list.length === 0) return;
    running.current = true;
    setBusy("all");
    setError(null);
    const collected: Alert[] = [];
    try {
      for (const a of list) {
        try {
          const res = await check(`https://www.tiktok.com/@${a.handle}`);
          setAccounts(res.list);
          collected.push(...res.fresh);
        } catch {
          /* on continue avec les autres comptes */
        }
      }
      const sorted = collected.sort((x, y) => y.at.localeCompare(x.at)).slice(0, 12);
      setAlerts(sorted);
      for (const al of sorted.slice(0, 3)) {
        pushNotification(`@${al.handle} — ${al.title}`, al.detail, al.id);
      }
      setLastRun(new Date().toISOString());
    } finally {
      running.current = false;
      setBusy(null);
    }
  }, [check]);

  useEffect(() => {
    const id = window.setInterval(() => {
      void refreshAll();
    }, REFRESH_MS);
    return () => window.clearInterval(id);
  }, [refreshAll]);

  const ranked = [...accounts].sort((a, b) => b.followers - a.followers);
  const bestGrowth = ranked
    .map((a) => ({ a, d: deltaOf(a) }))
    .filter((x) => x.d && x.d.followers > 0)
    .sort((x, y) => (y.d?.followers ?? 0) - (x.d?.followers ?? 0))[0];

  return (
    <main className="mx-auto w-full max-w-5xl px-4 py-10">
      <Link
        to="/"
        className="inline-flex items-center gap-2 text-sm text-muted-foreground transition hover:text-primary"
      >
        <ArrowLeft className="size-4" /> Retour à l&apos;analyse
      </Link>

      <h1 className="mt-6 flex items-center gap-2 text-2xl font-bold">
        <Users className="size-6 text-primary" /> Suivi multi-comptes
      </h1>
      <p className="mt-2 text-sm text-muted-foreground">
        Ajoute les comptes à surveiller : ViralScan relève leurs chiffres, détecte les
        changements et compare leurs performances. Le relevé se relance automatiquement
        toutes les 15 minutes tant que cette page reste ouverte.
      </p>

      <div className="mt-6 flex flex-wrap gap-2">
        <Input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") void add();
          }}
          placeholder="@pseudo ou lien du compte TikTok"
          aria-label="Compte TikTok à surveiller"
          className="max-w-xs"
        />
        <Button onClick={() => void add()} disabled={busy !== null || !input.trim()}>
          {busy === "add" ? (
            <Loader2 className="size-4 animate-spin" />
          ) : (
            <Plus className="size-4" />
          )}
          Ajouter
        </Button>
        <Button
          variant="outline"
          onClick={() => void refreshAll()}
          disabled={busy !== null || accounts.length === 0}
        >
          {busy === "all" ? (
            <Loader2 className="size-4 animate-spin" />
          ) : (
            <RefreshCw className="size-4" />
          )}
          Tout actualiser
        </Button>
        {notifSupported && (
          <Button
            variant={notifOn ? "secondary" : "outline"}
            onClick={() => void toggleNotif()}
            aria-pressed={notifOn}
          >
            <BellRing className="size-4" />
            {notifOn ? "Notifications activées" : "Activer les notifications"}
          </Button>
        )}
      </div>

      {error && <p className="mt-3 text-sm text-destructive">{error}</p>}
      {lastRun && (
        <p className="mt-3 text-xs text-muted-foreground">
          Dernier relevé complet : {fmtDate(lastRun)}
        </p>
      )}

      <section className="mt-8">
        <h2 className="text-lg font-semibold">Comptes surveillés</h2>
        {accounts.length === 0 ? (
          <p className="mt-2 text-sm text-muted-foreground">
            Aucun compte pour l&apos;instant. Ajoute un premier compte ci-dessus.
          </p>
        ) : (
          <div className="mt-3 overflow-x-auto rounded-xl border border-border">
            <table className="w-full min-w-[720px] text-sm">
              <thead className="bg-muted/40 text-left text-xs uppercase text-muted-foreground">
                <tr>
                  <th className="px-3 py-2">Compte</th>
                  <th className="px-3 py-2">Abonnés</th>
                  <th className="px-3 py-2">J&apos;aime</th>
                  <th className="px-3 py-2">Vues moy.</th>
                  <th className="px-3 py-2">Engagement</th>
                  <th className="px-3 py-2">Relevé</th>
                  <th className="px-3 py-2" />
                </tr>
              </thead>
              <tbody>
                {ranked.map((a) => {
                  const d = deltaOf(a);
                  return (
                    <tr key={a.handle} className="border-t border-border/60">
                      <td className="px-3 py-2">
                        <div className="flex items-center gap-2">
                          {a.avatar ? (
                            <img
                              src={a.avatar}
                              alt=""
                              loading="lazy"
                              decoding="async"
                              className="size-8 rounded-full object-cover"
                            />
                          ) : null}
                          <div>
                            <div className="font-semibold">@{a.handle}</div>
                            {a.niche && (
                              <Badge variant="secondary" className="mt-0.5 text-[10px]">
                                {a.niche}
                              </Badge>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="px-3 py-2">
                        {fmt(a.followers)}
                        {d && (
                          <div className="text-xs">
                            <Delta value={d.followers} />
                          </div>
                        )}
                      </td>
                      <td className="px-3 py-2">
                        {fmt(a.hearts)}
                        {d && (
                          <div className="text-xs">
                            <Delta value={d.hearts} />
                          </div>
                        )}
                      </td>
                      <td className="px-3 py-2">
                        {fmt(a.avgViews)}
                        {d && (
                          <div className="text-xs">
                            <Delta value={d.avgViews} />
                          </div>
                        )}
                      </td>
                      <td className="px-3 py-2">
                        {a.avgEngagement}%
                        {d && (
                          <div className="text-xs">
                            <Delta value={d.avgEngagement} unit="percent" />
                          </div>
                        )}
                      </td>
                      <td className="px-3 py-2 text-xs text-muted-foreground">
                        {fmtDate(a.checkedAt)}
                      </td>
                      <td className="px-3 py-2 text-right">
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label={`Retirer @${a.handle} du suivi`}
                          onClick={() => setAccounts(removeWatched(a.handle))}
                        >
                          <Trash2 className="size-4" />
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {bestGrowth?.d && (
        <p className="mt-4 rounded-lg border border-success/40 bg-success/5 p-3 text-sm">
          Meilleure progression depuis le relevé précédent :{" "}
          <strong>@{bestGrowth.a.handle}</strong> avec +{fmt(bestGrowth.d.followers)} abonnés.
        </p>
      )}

      <section className="mt-10">
        <h2 className="flex items-center gap-2 text-lg font-semibold">
          <Bell className="size-4 text-primary" /> Alertes du dernier relevé
        </h2>
        {alerts.length === 0 ? (
          <p className="mt-2 text-sm text-muted-foreground">
            Aucune alerte pour le moment. Elles apparaissent dès qu&apos;un compte suivi
            change nettement.{" "}
            <Link to="/alertes" className="text-primary underline">
              Voir tout l&apos;historique
            </Link>
            .
          </p>
        ) : (
          <ul className="mt-3 space-y-2">
            {alerts.map((al) => (
              <li key={al.id} className="rounded-lg border border-border p-3 text-sm">
                <div className="font-semibold">
                  @{al.handle} — {al.title}
                </div>
                <p className="text-xs text-muted-foreground">{al.detail}</p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
