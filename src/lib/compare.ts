import type { Report } from "@/lib/report";

export type CompareMetric = {
  label: string;
  /** null = donnée non disponible (jamais inventée) */
  a: number | null;
  b: number | null;
  /** format d'affichage */
  format: "int" | "percent" | "days";
  /** true si une valeur plus haute est meilleure */
  higherIsBetter: boolean;
  hint?: string;
};

export type CompareSide = {
  report: Report;
  handle: string;
  nickname: string;
  avatar: string;
  niche: string;
  videosSample: number;
};

function avg(values: number[]): number | null {
  if (values.length === 0) return null;
  return values.reduce((s, v) => s + v, 0) / values.length;
}

function recentOf(r: Report) {
  return (r.recent ?? []).filter((v) => v.enriched || v.views > 0);
}

/** Cadence de publication : jours moyens entre deux vidéos récentes. */
function cadenceDays(r: Report): number | null {
  const times = (r.recent ?? [])
    .map((v) => v.createTime)
    .filter((t) => Number.isFinite(t) && t > 0)
    .sort((x, y) => y - x);
  if (times.length < 2) return null;
  const first = times[0]!;
  const last = times[times.length - 1]!;
  const span = (first - last) / 86400;
  return span > 0 ? span / (times.length - 1) : null;
}

export function sideOf(report: Report): CompareSide {
  return {
    report,
    handle: report.author.uniqueId,
    nickname: report.author.nickname || report.author.uniqueId,
    avatar: report.author.avatar,
    niche: report.niche.name,
    videosSample: recentOf(report).length,
  };
}

export function buildComparison(a: Report, b: Report): CompareMetric[] {
  const mk = (
    label: string,
    pick: (r: Report) => number | null,
    format: CompareMetric["format"],
    higherIsBetter = true,
    hint?: string,
  ): CompareMetric => ({
    label,
    a: pick(a),
    b: pick(b),
    format,
    higherIsBetter,
    ...(hint ? { hint } : {}),
  });

  return [
    mk("Abonnés", (r) => r.author.followers || null, "int"),
    mk("J'aime totaux", (r) => r.author.hearts || null, "int"),
    mk("Vidéos publiées", (r) => r.author.videoCount || null, "int"),
    mk(
      "Vues moyennes (vidéos récentes)",
      (r) => avg(recentOf(r).map((v) => v.views)),
      "int",
      true,
      "Moyenne sur les dernières vidéos récupérées",
    ),
    mk(
      "Engagement moyen",
      (r) => avg(recentOf(r).map((v) => v.engagement)),
      "percent",
      true,
      "(likes + commentaires + partages + favoris) / vues",
    ),
    mk(
      "J'aime moyens par vidéo",
      (r) => avg(recentOf(r).map((v) => v.likes)),
      "int",
    ),
    mk(
      "Commentaires moyens par vidéo",
      (r) => avg(recentOf(r).map((v) => v.comments)),
      "int",
    ),
    mk(
      "Partages moyens par vidéo",
      (r) => avg(recentOf(r).map((v) => v.shares)),
      "int",
    ),
    mk(
      "Rythme de publication",
      cadenceDays,
      "days",
      false,
      "Nombre de jours moyen entre deux vidéos (plus bas = plus régulier)",
    ),
    mk(
      "J'aime par abonné",
      (r) => (r.account.likesPerFollower ? r.account.likesPerFollower : null),
      "percent",
    ),
  ];
}

export function formatMetric(value: number | null, format: CompareMetric["format"]): string {
  if (value === null || !Number.isFinite(value)) return "Non disponible";
  if (format === "percent") return `${value.toFixed(2)} %`;
  if (format === "days") return `${value.toFixed(1)} j`;
  return Math.round(value).toLocaleString("fr-FR");
}

/** Retourne "a", "b" ou null (égalité / donnée manquante). */
export function winnerOf(m: CompareMetric): "a" | "b" | null {
  if (m.a === null || m.b === null) return null;
  if (m.a === m.b) return null;
  const aWins = m.higherIsBetter ? m.a > m.b : m.a < m.b;
  return aWins ? "a" : "b";
}

export function gapLabel(m: CompareMetric): string | null {
  if (m.a === null || m.b === null || m.a === 0 || m.b === 0) return null;
  const ratio = m.a > m.b ? m.a / m.b : m.b / m.a;
  if (!Number.isFinite(ratio) || ratio < 1.05) return null;
  return `×${ratio.toFixed(ratio >= 10 ? 0 : 1)}`;
}

export function takeaways(a: CompareSide, b: CompareSide, metrics: CompareMetric[]): string[] {
  const out: string[] = [];
  const get = (label: string) => metrics.find((m) => m.label === label);

  const eng = get("Engagement moyen");
  if (eng && eng.a !== null && eng.b !== null) {
    const w = winnerOf(eng);
    if (w) {
      const lead = w === "a" ? a : b;
      const other = w === "a" ? b : a;
      out.push(
        `@${lead.handle} a un meilleur engagement moyen (${formatMetric(w === "a" ? eng.a : eng.b, "percent")}) que @${other.handle} (${formatMetric(w === "a" ? eng.b : eng.a, "percent")}).`,
      );
    }
  }

  const cad = get("Rythme de publication");
  if (cad && cad.a !== null && cad.b !== null) {
    const w = winnerOf(cad);
    if (w) {
      const lead = w === "a" ? a : b;
      out.push(
        `@${lead.handle} publie plus souvent (${formatMetric(w === "a" ? cad.a : cad.b, "days")} entre deux vidéos).`,
      );
    }
  }

  const views = get("Vues moyennes (vidéos récentes)");
  if (views && views.a !== null && views.b !== null) {
    const gap = gapLabel(views);
    const w = winnerOf(views);
    if (w && gap) {
      const lead = w === "a" ? a : b;
      out.push(`Écart de vues moyennes : ${gap} en faveur de @${lead.handle}.`);
    }
  }

  if (a.niche && b.niche && a.niche !== b.niche) {
    out.push(`Niches différentes : @${a.handle} → ${a.niche}, @${b.handle} → ${b.niche}. La comparaison directe est à nuancer.`);
  }

  if (a.videosSample < 2 || b.videosSample < 2) {
    out.push("Échantillon de vidéos réduit d'un côté : les moyennes sont indicatives.");
  }

  return out;
}
