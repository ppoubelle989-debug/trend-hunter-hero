export type Snapshot = {
  handle: string;
  nickname: string;
  avatar: string;
  at: string; // ISO
  followers: number;
  hearts: number;
  videoCount: number;
};

const KEY = "viralscan:snapshots";
const MAX = 800;

export function loadSnapshots(): Snapshot[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as Snapshot[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function save(list: Snapshot[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(list.slice(-MAX)));
  } catch {
    /* ignore */
  }
}

/** Enregistre un point d'historique. On garde un point par heure et par compte,
 *  sauf si les chiffres ont changé (dans ce cas on met à jour le dernier point). */
export function recordSnapshot(s: Snapshot): Snapshot[] {
  if (!s.handle) return loadSnapshots();
  const list = loadSnapshots();
  const mine = list.filter((x) => x.handle === s.handle);
  const last = mine[mine.length - 1];
  if (last) {
    const sameValues =
      last.followers === s.followers &&
      last.hearts === s.hearts &&
      last.videoCount === s.videoCount;
    const withinHour = Date.now() - new Date(last.at).getTime() < 3_600_000;
    if (sameValues) {
      save(list);
      return list;
    }
    if (withinHour) {
      const idx = list.lastIndexOf(last);
      list[idx] = s;
      save(list);
      return list;
    }
  }
  const next = [...list, s];
  save(next);
  return next;
}

export function clearSnapshots(handle?: string) {
  const list = handle ? loadSnapshots().filter((s) => s.handle !== handle) : [];
  save(list);
  return list;
}

export function handlesOf(list: Snapshot[]): string[] {
  return Array.from(new Set(list.map((s) => s.handle)));
}

export type Point = {
  at: string;
  label: string;
  followers: number;
  hearts: number;
  videoCount: number;
};

/** Agrège les points par jour (dernière valeur connue du jour). */
export function byDay(list: Snapshot[]): Point[] {
  const map = new Map<string, Snapshot>();
  for (const s of [...list].sort((a, b) => a.at.localeCompare(b.at))) {
    const day = new Intl.DateTimeFormat("fr-CA", {
      timeZone: "Europe/Paris",
      dateStyle: "short",
    }).format(new Date(s.at));
    map.set(day, s);
  }
  return [...map.entries()].map(([day, s]) => ({
    at: s.at,
    label: day.slice(5).split("-").reverse().join("/"),
    followers: s.followers,
    hearts: s.hearts,
    videoCount: s.videoCount,
  }));
}

export function growthSince(points: Point[], days: number) {
  if (points.length === 0) return null;
  const last = points[points.length - 1]!;
  const cutoff = Date.now() - days * 86_400_000;
  const older = points.filter((p) => new Date(p.at).getTime() <= cutoff);
  const base = older.length > 0 ? older[older.length - 1]! : points[0]!;
  if (base === last) return null;
  return {
    followers: last.followers - base.followers,
    hearts: last.hearts - base.hearts,
    videoCount: last.videoCount - base.videoCount,
    from: base.at,
  };
}
