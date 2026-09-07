import { useEffect, useRef } from "react";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { getCloudState, syncCloudState } from "@/lib/sync.functions";
import { loadAnalyses, setAnalyses, type SavedAnalysis } from "@/lib/analyses-history";
import { loadPlan, savePlan } from "@/lib/content-calendar";
import { loadSettings, saveSettings } from "@/lib/app-settings";
import { loadMarks, saveMarks, saveAlertsMap } from "@/lib/alerts";
import type { Alert } from "@/lib/alerts";
import { CLOUD_LOADED_EVENT, LOCAL_CHANGE_EVENT } from "@/lib/cloud-sync";

const ALERTS_KEY = "viralscan:alerts";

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

  useEffect(() => {
    let cancelled = false;

    async function pushNow() {
      if (!ready.current) return;
      const { data } = await supabase.auth.getSession();
      if (!data.session) return;
      try {
        await push({ data: collectLocalState() as never });
      } catch {
        /* hors ligne ou session expirée */
      }
    }

    async function pullNow() {
      const { data } = await supabase.auth.getSession();
      if (!data.session) return;
      try {
        const cloud = await pull();
        if (cancelled) return;
        const local = collectLocalState();
        const cloudHasData =
          cloud.analyses.length > 0 || cloud.plan !== null || Object.keys(cloud.marks).length > 0;

        if (cloudHasData && local.analyses.length === 0 && !local.plan) {
          setAnalyses(cloud.analyses as SavedAnalysis[]);
          if (cloud.plan) savePlan(cloud.plan);
          if (cloud.settings) saveSettings(cloud.settings);
          saveMarks(cloud.marks);
          saveAlertsMap(cloud.alerts);
          ready.current = true;
          window.dispatchEvent(new CustomEvent(CLOUD_LOADED_EVENT));
          return;
        }
        ready.current = true;
        void pushNow();
      } catch {
        ready.current = true;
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
    });

    return () => {
      cancelled = true;
      if (timer.current) clearTimeout(timer.current);
      window.removeEventListener(LOCAL_CHANGE_EVENT, onChange);
      sub.subscription.unsubscribe();
    };
  }, [pull, push]);

  return null;
}
