import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import type { SupabaseClient } from "@supabase/supabase-js";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Database, Json } from "@/integrations/supabase/types";
import type { SavedAnalysis } from "@/lib/analyses-history";
import type { CalendarPlan } from "@/lib/content-calendar";
import type { AppSettings } from "@/lib/app-settings";
import type { Mark, Alert } from "@/lib/alerts";

const JsonSchema: z.ZodType<unknown> = z.lazy(() =>
  z.union([z.string(), z.number(), z.boolean(), z.null(), z.record(z.string(), JsonSchema), z.array(JsonSchema)])
);

const SavedAnalysisSchema = z.object({
  id: z.string(),
  url: z.string(),
  kind: z.enum(["video", "profile"]),
  handle: z.string(),
  nickname: z.string(),
  cover: z.string(),
  analyzedAt: z.string(),
  publishedAt: z.string(),
  views: z.number().nullable(),
  likes: z.number().nullable(),
  comments: z.number().nullable(),
  shares: z.number().nullable(),
  score: z.number().nullable(),
  quality: z.enum(["complete", "partial", "insufficient"]),
  report: JsonSchema,
});

const CalendarPlanSchema = z.object({
  pseudo: z.string(),
  niche: z.string(),
  createdAt: z.string(),
  items: z.array(z.record(z.string(), z.any())),
});

const AppSettingsSchema = z.object({
  tone: z.enum(["direct", "pedagogue", "amical"]),
  length: z.enum(["court", "detaille"]),
  useTikTokContext: z.boolean(),
  keepHistory: z.boolean(),
  autoRefresh: z.boolean(),
  animations: z.boolean(),
  theme: z.enum(["sombre", "clair"]).default("sombre"),
  customInstructions: z.string().max(800).default(""),
});

const MarkSchema = z.object({
  handle: z.string(),
  at: z.string(),
  followers: z.number(),
  hearts: z.number(),
  videoCount: z.number(),
  avgViews: z.number(),
  avgEngagement: z.number(),
  niche: z.string(),
  hashtags: z.array(z.record(z.string(), z.any())),
  videos: z.array(z.record(z.string(), z.any())),
});

const AlertSchema = z.object({
  id: z.string(),
  handle: z.string(),
  kind: z.string(),
  score: z.number(),
  level: z.enum(["good", "warn", "info"]),
  title: z.string(),
  detail: z.string(),
  causes: z.array(z.string()),
  evidence: z.array(z.record(z.string(), z.any())).optional(),
  triggerTags: z.array(z.string()).optional(),
  metrics: z.array(z.record(z.string(), z.any())).optional(),
  since: z.string().optional(),
  at: z.string(),
});

const SyncPayloadSchema = z.object({
  analyses: z.array(SavedAnalysisSchema).default([]),
  plan: CalendarPlanSchema.nullable().default(null),
  settings: AppSettingsSchema.nullable().default(null),
  marks: z.record(z.string(), MarkSchema).default({}),
  alerts: z.record(z.string(), z.array(AlertSchema)).default({}),
});

function getTypedSupabase(context: unknown) {
  const ctx = context as { supabase: SupabaseClient<Database>; userId: string };
  return { supabase: ctx.supabase, userId: ctx.userId };
}

function toTimestamp(value: string): string | null {
  if (!value) return null;
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return null;
  return d.toISOString();
}

export const getCloudState = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = getTypedSupabase(context);

    const [{ data: analyses }, { data: plan }, { data: settings }, { data: marks }, { data: alerts }] =
      await Promise.all([
        supabase
          .from("saved_analyses")
          .select("*")
          .eq("user_id", userId)
          .order("analyzed_at", { ascending: false }),
        supabase.from("calendar_plans").select("*").eq("user_id", userId).maybeSingle(),
        supabase.from("app_settings").select("*").eq("user_id", userId).maybeSingle(),
        supabase.from("user_marks").select("*").eq("user_id", userId),
        supabase.from("user_alerts").select("*").eq("user_id", userId),
      ]);

    return {
      analyses:
        (analyses?.map((a) => ({
          id: a.id,
          url: a.url,
          kind: a.kind as "video" | "profile",
          handle: a.handle,
          nickname: a.nickname,
          cover: a.cover,
          analyzedAt: a.analyzed_at,
          publishedAt: a.published_at ?? "",
          views: a.views,
          likes: a.likes,
          comments: a.comments,
          shares: a.shares,
          score: a.score,
          quality: a.quality as "complete" | "partial" | "insufficient",
          report: a.report,
        })) as SavedAnalysis[]) ?? [],
      plan: plan
        ? ({
            pseudo: plan.pseudo,
            niche: plan.niche,
            createdAt: plan.created_at,
            items: Array.isArray(plan.plan) ? (plan.plan as CalendarPlan["items"]) : [],
          } as CalendarPlan)
        : null,
      settings: settings
        ? ({
            tone: (settings.settings as AppSettings).tone ?? "direct",
            length: (settings.settings as AppSettings).length ?? "court",
            useTikTokContext: (settings.settings as AppSettings).useTikTokContext ?? true,
            keepHistory: (settings.settings as AppSettings).keepHistory ?? true,
            autoRefresh: (settings.settings as AppSettings).autoRefresh ?? true,
            animations: (settings.settings as AppSettings).animations ?? true,
            theme: (settings.settings as AppSettings).theme ?? "sombre",
            customInstructions: (settings.settings as AppSettings).customInstructions ?? "",
          } as AppSettings)
        : null,
      marks:
        (marks?.reduce((acc, m) => {
          acc[m.handle] = m.mark as unknown as Mark;
          return acc;
        }, {} as Record<string, Mark>)) ?? {},
      alerts:
        (alerts?.reduce((acc, a) => {
          if (!acc[a.handle]) acc[a.handle] = [];
          acc[a.handle]!.push(a.alert as unknown as Alert);
          return acc;
        }, {} as Record<string, Alert[]>)) ?? {},
    };
  });

export const syncCloudState = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((data) => SyncPayloadSchema.parse(data))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = getTypedSupabase(context);

    // Ensure profile exists for referential clarity / future fields.
    await supabase.from("profiles").upsert({ user_id: userId }, { onConflict: "user_id", ignoreDuplicates: true });

    // Replace saved analyses.
    await supabase.from("saved_analyses").delete().eq("user_id", userId);
    if (data.analyses.length > 0) {
      const inserts = data.analyses.map((a) => ({
        user_id: userId,
        url: a.url,
        kind: a.kind,
        handle: a.handle,
        nickname: a.nickname,
        cover: a.cover,
        analyzed_at: toTimestamp(a.analyzedAt) ?? new Date().toISOString(),
        published_at: toTimestamp(a.publishedAt),
        views: a.views,
        likes: a.likes,
        comments: a.comments,
        shares: a.shares,
        score: a.score,
        quality: a.quality,
        report: a.report as Json,
      }));
      await supabase.from("saved_analyses").insert(inserts);
    }

    // Upsert calendar plan.
    if (data.plan) {
      await supabase.from("calendar_plans").upsert(
        {
          user_id: userId,
          pseudo: data.plan.pseudo,
          niche: data.plan.niche,
          plan: data.plan.items as unknown as Json,
        },
        { onConflict: "user_id" },
      );
    }

    // Upsert settings.
    if (data.settings) {
      await supabase.from("app_settings").upsert(
        {
          user_id: userId,
          settings: data.settings as unknown as Json,
        },
        { onConflict: "user_id" },
      );
    }

    // Replace marks.
    await supabase.from("user_marks").delete().eq("user_id", userId);
    const markEntries = Object.entries(data.marks);
    if (markEntries.length > 0) {
      await supabase.from("user_marks").insert(
        markEntries.map(([handle, mark]) => ({
          user_id: userId,
          handle,
          mark: mark as unknown as Json,
        })),
      );
    }

    // Replace alerts.
    await supabase.from("user_alerts").delete().eq("user_id", userId);
    const alertEntries = Object.entries(data.alerts).flatMap(([handle, list]) =>
      list.map((alert) => ({
        id: alert.id,
        user_id: userId,
        handle,
        alert: alert as unknown as Json,
      })),
    );
    if (alertEntries.length > 0) {
      await supabase.from("user_alerts").insert(alertEntries);
    }

    return { ok: true };
  });
