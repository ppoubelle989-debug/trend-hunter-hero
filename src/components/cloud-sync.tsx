import { useEffect, useRef } from "react";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { getCloudState, syncCloudState } from "@/lib/sync.functions";
import { loadAnalyses, setAnalyses, type SavedAnalysis } from "@/lib/analyses-history";
import { loadPlan, savePlan } from "@/lib/content-calendar";
import { loadSettings, saveSettings } from "@/lib/app-settings";
import { loadMarks, saveMarks, saveAlertsMap } from "@/lib/alerts";
import type { Alert } from "@/lib/alerts";
import { CLOUD_LOADED_EVENT, LOCAL_CHANGE_EVENT, setCloudOnline } from "@/lib/cloud-sync";

const ALERTS_KEY = "viralscan:alerts";
const OWNER_KEY = "viralscan:sync-owner";

function loadAlertsMap(): Record<string, Alert[]> {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(ALERTS_KEY);
    return raw ? (JSON.parse(raw) as Record<string, Alert[]>) : {};
  } catch {
    return {};
  }
}

function collectLocalState() {
  return {
    analyses: loadAnalyses(),
    plan: loadPlan(),
    settings: loadSettings(),
    marks: loadMarks(),
    alerts: loadAlertsMap(),
  };
}

/** Synchronise l'historique, le calendrier, les réglages et les alertes avec le compte connecté. */
export function CloudSync() {
  const pull = useServerFn(getCloudState);
  const push = useServerFn(syncCloudState);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const ready = useRef(false);
  const currentUser = useRef<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function pushNow() {
      if (!ready.current) return;
      const { data } = await supabase.auth.getSession();
      if (!data.session || data.session.user.id !== currentUser.current || !navigator.onLine) {
        setCloudOnline(false);
        return;
      }
      try {
        await push({ data: collectLocalState() as never });
        setCloudOnline(true);
      } catch {
        setCloudOnline(false);
      }
    }

    async function pullNow() {
      const { data } = await supabase.auth.getSession();
      if (!data.session) return;
      const user = data.session.user;
      if (currentUser.current === user.id && ready.current) return;
      ready.current = false;
      setCloudOnline(false);
      currentUser.current = user.id;
      try {
        const name = typeof user.user_metadata?.['display_name'] === "string" ? user.user_metadata['display_name'].trim().slice(0, 60) : "";
        const { error: profileError } = await supabase.from("profiles").upsert(
          { user_id: user.id, display_name: name || null },
          { onConflict: "user_id", ignoreDuplicates: true },
        );
        if (profileError) throw profileError;
        const cloud = await pull();
        if (cancelled || currentUser.current !== user.id) return;
        const local = collectLocalState();
        const cloudHasData =
          cloud.analyses.length > 0 || cloud.plan !== null || cloud.settings !== null ||
          Object.keys(cloud.marks).length > 0 || Object.keys(cloud.alerts).length > 0;
        const previousOwner = window.localStorage.getItem(OWNER_KEY);

        const sameOwner = !previousOwner || previousOwner === user.id;
        const localOnly = sameOwner ? local.analyses.filter((entry) =>
          !cloud.analyses.some((saved) => saved.url === entry.url && saved.analyzedAt >= entry.analyzedAt),
        ) : [];
        if (cloudHasData) {
          setAnalyses([...localOnly, ...cloud.analyses].sort((a, b) => b.analyzedAt.localeCompare(a.analyzedAt)) as SavedAnalysis[]);
          if (cloud.plan) savePlan(cloud.plan);
          else if (!sameOwner) window.localStorage.removeItem("viralscan:calendar");
          if (cloud.settings) saveSettings(cloud.settings);
          else if (!sameOwner) window.localStorage.removeItem("viralscan:settings");
          saveMarks(sameOwner ? { ...cloud.marks, ...local.marks } : cloud.marks);
          saveAlertsMap(sameOwner ? { ...cloud.alerts, ...local.alerts } : cloud.alerts);
        } else if (previousOwner && previousOwner !== user.id) {
          setAnalyses([]);
          saveMarks({});
          saveAlertsMap({});
          window.localStorage.removeItem("viralscan:calendar");
          window.localStorage.removeItem("viralscan:settings");
        }
        window.localStorage.setItem(OWNER_KEY, user.id);
        ready.current = true;
        const needsUpload = sameOwner && (localOnly.length > 0 ||
          (!cloudHasData && (local.plan !== null || Object.keys(local.marks).length > 0 || Object.keys(local.alerts).length > 0)));
        if (!needsUpload) setCloudOnline(true);
        window.dispatchEvent(new CustomEvent(CLOUD_LOADED_EVENT));
        if (needsUpload) {
          void pushNow();
        }
      } catch {
        setCloudOnline(false);
      }
    }

    void pullNow();

    const onChange = () => {
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => void pushNow(), 1500);
    };
    window.addEventListener(LOCAL_CHANGE_EVENT, onChange);

    const { data: sub } = supabase.auth.onAuthStateChange((event) => {
      if (event === "SIGNED_IN") void pullNow();
      if (event === "SIGNED_OUT") {
        ready.current = false;
        currentUser.current = null;
        setCloudOnline(false);
      }
    });
    const onOnline = () => { if (ready.current) void pushNow(); else void pullNow(); };
    const onOffline = () => setCloudOnline(false);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);

    return () => {
      cancelled = true;
      if (timer.current) clearTimeout(timer.current);
      window.removeEventListener(LOCAL_CHANGE_EVENT, onChange);
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
      sub.subscription.unsubscribe();
    };
  }, [pull, push]);

  return null;
}
