// Export / import de toutes les données ViralScan de ce navigateur (fichier JSON local).
// Aucune donnée n'est envoyée en ligne : le fichier passe uniquement par l'appareil.

import { notifyLocalChange } from "@/lib/cloud-sync";

export function downloadBackup() {
  if (typeof window === "undefined") return;
  const data: Record<string, string> = {};
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (k?.startsWith("viralscan:")) data[k] = localStorage.getItem(k) ?? "";
  }
  const payload = JSON.stringify({ app: "ViralScan", exportedAt: new Date().toISOString(), data });
  const blob = new Blob([payload], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `viralscan-sauvegarde-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

/** Restaure un fichier de sauvegarde. Renvoie le nombre de rubriques restaurées. */
export function importBackup(raw: string): number {
  const parsed = JSON.parse(raw) as { app?: string; data?: Record<string, unknown> };
  const data = parsed.data;
  if (!data || typeof data !== "object") throw new Error("format invalide");
  let count = 0;
  for (const [k, v] of Object.entries(data)) {
    if (!k.startsWith("viralscan:") || typeof v !== "string") continue;
    localStorage.setItem(k, v);
    count++;
  }
  notifyLocalChange();
  return count;
}
