const TEMP_KEYS = ["viralscan:last-report", "viralscan:open-analysis", "viralscan:history"];

/** Taille approximative (en Ko) des données ViralScan stockées dans le navigateur. */
export function storageSizeKb(): number {
  if (typeof window === "undefined") return 0;
  let bytes = 0;
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (k?.startsWith("viralscan:")) bytes += (k.length + (localStorage.getItem(k)?.length ?? 0)) * 2;
  }
  return Math.round(bytes / 1024);
}

/** Vide les caches temporaires (garde l'historique, le calendrier et les réglages). */
export async function clearTempCache() {
  if (typeof window === "undefined") return;
  TEMP_KEYS.forEach((k) => localStorage.removeItem(k));
  sessionStorage.clear();
  // Allège les relevés : garde les 30 derniers par compte
  try {
    const raw = localStorage.getItem("viralscan:snapshots");
    if (raw) {
      const data = JSON.parse(raw);
      if (data && typeof data === "object" && !Array.isArray(data)) {
        for (const key of Object.keys(data)) if (Array.isArray(data[key])) data[key] = data[key].slice(-30);
        localStorage.setItem("viralscan:snapshots", JSON.stringify(data));
      } else if (Array.isArray(data)) {
        localStorage.setItem("viralscan:snapshots", JSON.stringify(data.slice(-200)));
      }
    }
  } catch { /* ignore */ }
  if ("caches" in window) {
    const names = await caches.keys();
    await Promise.all(names.map((n) => caches.delete(n)));
  }
}

/** Efface toutes les données ViralScan de ce navigateur. */
export function clearAllLocal() {
  if (typeof window === "undefined") return;
  Object.keys(localStorage).filter((k) => k.startsWith("viralscan:")).forEach((k) => localStorage.removeItem(k));
  sessionStorage.clear();
}
