import { useEffect, useMemo, useState } from "react";
import { History } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { loadSnapshots, type Snapshot } from "@/lib/snapshots";

const fmt = (n: number) => n.toLocaleString("fr-FR");

function delta(n: number) {
  if (n === 0) return <span className="text-muted-foreground">—</span>;
  const up = n > 0;
  return (
    <span className={up ? "text-primary" : "text-destructive"}>
      {up ? "+" : ""}
      {fmt(n)}
    </span>
  );
}

/** Historique local du compte analysé (points enregistrés à chaque analyse). */
export function AccountHistoryCard({ handle, stamp }: { handle: string; stamp: string }) {
  const [snaps, setSnaps] = useState<Snapshot[]>([]);

  useEffect(() => {
    setSnaps(loadSnapshots().filter((s) => s.handle === handle));
  }, [handle, stamp]);

  const rows = useMemo(() => {
    const list = [...snaps].sort((a, b) => a.at.localeCompare(b.at));
    return list
      .map((s, i) => {
        const prev = i > 0 ? list[i - 1] : null;
        return {
          ...s,
          dFollowers: prev ? s.followers - prev.followers : 0,
          dHearts: prev ? s.hearts - prev.hearts : 0,
          dVideos: prev ? s.videoCount - prev.videoCount : 0,
        };
      })
      .reverse()
      .slice(0, 8);
  }, [snaps]);

  if (rows.length === 0) return null;

  const first = snaps[0];
  const last = snaps[snaps.length - 1];

  return (
    <section className="surface-card p-5">
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="flex items-center gap-2 text-sm font-semibold">
          <History className="size-4 text-primary" /> Historique de ce compte
        </h2>
        <span className="text-xs text-muted-foreground">
          {snaps.length} relevé{snaps.length > 1 ? "s" : ""} enregistré
          {snaps.length > 1 ? "s" : ""} sur cet appareil · données réelles horodatées
        </span>
        <Link
          to="/evolution"
          className="ml-auto text-xs font-semibold text-primary hover:underline"
        >
          Voir la courbe complète
        </Link>
      </div>

      {first && last && snaps.length > 1 && (
        <p className="mt-3 text-xs text-muted-foreground">
          Depuis le premier relevé ({new Date(first.at).toLocaleDateString("fr-FR")}) :{" "}
          {delta(last.followers - first.followers)} abonnés ·{" "}
          {delta(last.hearts - first.hearts)} J&apos;aime ·{" "}
          {delta(last.videoCount - first.videoCount)} vidéos
        </p>
      )}

      <div className="mt-4 overflow-x-auto">
        <table className="w-full min-w-[520px] text-left text-xs">
          <thead className="text-muted-foreground">
            <tr className="border-b border-border/60">
              <th className="py-2 pr-3 font-medium">Date</th>
              <th className="py-2 pr-3 font-medium">Abonnés</th>
              <th className="py-2 pr-3 font-medium">J&apos;aime</th>
              <th className="py-2 font-medium">Vidéos</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.at} className="border-b border-border/30 last:border-0">
                <td className="py-2 pr-3 text-muted-foreground">
                  {new Date(r.at).toLocaleString("fr-FR", {
                    day: "2-digit",
                    month: "2-digit",
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </td>
                <td className="py-2 pr-3">
                  {fmt(r.followers)} <span className="ml-1">{delta(r.dFollowers)}</span>
                </td>
                <td className="py-2 pr-3">
                  {fmt(r.hearts)} <span className="ml-1">{delta(r.dHearts)}</span>
                </td>
                <td className="py-2">
                  {fmt(r.videoCount)} <span className="ml-1">{delta(r.dVideos)}</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
