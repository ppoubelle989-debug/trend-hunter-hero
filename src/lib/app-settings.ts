import { notifyLocalChange } from "@/lib/cloud-sync";
export type ChatTone = "direct" | "pedagogue" | "amical";
export type ChatLength = "court" | "detaille";
export type Theme = "sombre" | "clair";

export type AppSettings = {
  tone: ChatTone;
  length: ChatLength;
  useTikTokContext: boolean;
  keepHistory: boolean;
  autoRefresh: boolean;
  animations: boolean;
  theme: Theme;
  customInstructions: string;
};

export const DEFAULT_SETTINGS: AppSettings = {
  tone: "direct",
  length: "court",
  useTikTokContext: true,
  keepHistory: true,
  autoRefresh: true,
  animations: true,
  theme: "sombre",
  customInstructions: "",
};

const KEY = "viralscan:settings";

export function loadSettings(): AppSettings {
  if (typeof window === "undefined") return DEFAULT_SETTINGS;
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return DEFAULT_SETTINGS;
    return { ...DEFAULT_SETTINGS, ...(JSON.parse(raw) as Partial<AppSettings>) };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(settings: AppSettings) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(KEY, JSON.stringify(settings));
  } catch {
    /* stockage indisponible */
  }
  notifyLocalChange();
}
