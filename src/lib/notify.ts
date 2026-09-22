// Notifications navigateur pour les alertes du suivi multi-comptes.
// Aucune donnée n'est envoyée : tout reste dans le navigateur.

const KEY = "viralscan:notify";

export type NotifyState = "unsupported" | "granted" | "denied" | "default";

export function notifyState(): NotifyState {
  if (typeof window === "undefined" || !("Notification" in window)) return "unsupported";
  return Notification.permission as NotifyState;
}

export function notifyEnabled(): boolean {
  if (typeof window === "undefined") return false;
  return notifyState() === "granted" && window.localStorage.getItem(KEY) === "on";
}

export function setNotifyEnabled(on: boolean) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(KEY, on ? "on" : "off");
  } catch {
    /* ignore */
  }
}

/** Demande l'autorisation puis active les notifications. Renvoie true si actif. */
export async function requestNotify(): Promise<boolean> {
  if (notifyState() === "unsupported") return false;
  const perm =
    Notification.permission === "granted"
      ? "granted"
      : await Notification.requestPermission();
  const ok = perm === "granted";
  setNotifyEnabled(ok);
  return ok;
}

/** Envoie une notification si l'utilisateur l'a activée. */
export function pushNotification(title: string, body: string, tag?: string) {
  if (!notifyEnabled()) return;
  try {
    new Notification(title, {
      body,
      tag: tag ?? title,
      icon: "/favicon.ico",
    });
  } catch {
    /* ignore */
  }
}
