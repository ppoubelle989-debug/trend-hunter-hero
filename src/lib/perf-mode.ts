export type PerfMode = "qualite" | "equilibre" | "eco";
const KEY = "viralscan:perf-mode";
export const PERF_EVENT = "viralscan:perf-mode";

export function loadPerfMode(): PerfMode {
  if (typeof window === "undefined") return "qualite";
  const v = localStorage.getItem(KEY);
  return v === "equilibre" || v === "eco" ? v : "qualite";
}

export function applyPerfMode(mode: PerfMode) {
  const c = document.documentElement.classList;
  c.toggle("perf-equilibre", mode === "equilibre");
  c.toggle("perf-eco", mode === "eco");
}

export function savePerfMode(mode: PerfMode) {
  localStorage.setItem(KEY, mode);
  applyPerfMode(mode);
  window.dispatchEvent(new CustomEvent(PERF_EVENT));
}
