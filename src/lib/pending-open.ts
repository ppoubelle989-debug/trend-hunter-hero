const KEY = "viralscan:open-analysis";

export function setPendingAnalysis(id: string) {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(KEY, id);
  } catch {
    /* stockage indisponible */
  }
}

export function takePendingAnalysis(): string | null {
  if (typeof window === "undefined") return null;
  try {
    const id = window.sessionStorage.getItem(KEY);
    if (id) window.sessionStorage.removeItem(KEY);
    return id;
  } catch {
    return null;
  }
}
