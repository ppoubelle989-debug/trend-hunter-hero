import type { Report } from "@/lib/report";

const KEY = "viralscan:last-report";

export function saveLastReport(report: Report) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(KEY, JSON.stringify(report));
  } catch {
    /* stockage indisponible */
  }
}

export function loadLastReport(): Report | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as Report) : null;
  } catch {
    return null;
  }
}
