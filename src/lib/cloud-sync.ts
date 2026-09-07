export const LOCAL_CHANGE_EVENT = "viralscan:local-change";
export const CLOUD_LOADED_EVENT = "viralscan:cloud-loaded";

/** Signale qu'une donnée locale a changé (déclenche la sauvegarde en ligne). */
export function notifyLocalChange() {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent(LOCAL_CHANGE_EVENT));
}
