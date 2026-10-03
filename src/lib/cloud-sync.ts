export const LOCAL_CHANGE_EVENT = "viralscan:local-change";
export const CLOUD_LOADED_EVENT = "viralscan:cloud-loaded";
export const CLOUD_STATUS_EVENT = "viralscan:cloud-status";

let cloudOnline = false;

export function isCloudOnline() {
  return cloudOnline;
}

export function setCloudOnline(value: boolean) {
  cloudOnline = value;
  if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent(CLOUD_STATUS_EVENT, { detail: value }));
}

/** Signale qu'une donnée locale a changé (déclenche la sauvegarde en ligne). */
export function notifyLocalChange() {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent(LOCAL_CHANGE_EVENT));
}
