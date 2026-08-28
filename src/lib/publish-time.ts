/**
 * Formatage de l'heure de publication réelle.
 * L'heure provient uniquement du timestamp Unix retourné par la source (createTime).
 * Aucune estimation, aucune valeur par défaut : si le timestamp est absent -> "Non disponible".
 */

export const PUBLISH_TZ = "Europe/Paris";
export const NO_TIME = "Non disponible";

function toDate(createTime?: number | null): Date | null {
  if (!createTime || !Number.isFinite(createTime) || createTime <= 0) return null;
  const d = new Date(createTime * 1000);
  return Number.isNaN(d.getTime()) ? null : d;
}

export function hasPublishTime(createTime?: number | null): boolean {
  return toDate(createTime) !== null;
}

export function publishDate(createTime?: number | null): string {
  const d = toDate(createTime);
  if (!d) return NO_TIME;
  return d.toLocaleDateString("fr-FR", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: PUBLISH_TZ,
  });
}

export function publishTime(createTime?: number | null): string {
  const d = toDate(createTime);
  if (!d) return NO_TIME;
  return d.toLocaleTimeString("fr-FR", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: PUBLISH_TZ,
  });
}

export function publishDateTime(createTime?: number | null): string {
  const d = toDate(createTime);
  if (!d) return NO_TIME;
  return `${publishDate(createTime)} à ${publishTime(createTime)}`;
}

/** "Publié il y a X heures" — calculé à partir du timestamp réel uniquement. */
export function publishedAgo(createTime?: number | null): string {
  const d = toDate(createTime);
  if (!d) return NO_TIME;
  const diff = Math.floor((Date.now() - d.getTime()) / 1000);
  if (diff < 60) return "Publié il y a moins d'une minute";
  const min = Math.floor(diff / 60);
  if (min < 60) return `Publié il y a ${min} minute${min > 1 ? "s" : ""}`;
  const h = Math.floor(min / 60);
  if (h < 24) return `Publié il y a ${h} heure${h > 1 ? "s" : ""}`;
  const j = Math.floor(h / 24);
  if (j < 30) return `Publié il y a ${j} jour${j > 1 ? "s" : ""}`;
  const m = Math.floor(j / 30);
  if (m < 12) return `Publié il y a ${m} mois`;
  const a = Math.floor(m / 12);
  return `Publié il y a ${a} an${a > 1 ? "s" : ""}`;
}
