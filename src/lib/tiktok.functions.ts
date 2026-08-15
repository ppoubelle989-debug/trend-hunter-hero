import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { scrapeTikTok } from "./tiktok.server";
import { buildReport, type Report } from "./report";

export const analyzeTikTok = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => z.object({ url: z.string().min(3).max(500) }).parse(data))
  .handler(async ({ data }): Promise<{ report: Report | null; error: string | null }> => {
    try {
      const scraped = await scrapeTikTok(data.url);
      return { report: buildReport(scraped), error: null };
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Analyse impossible pour le moment.";
      console.error("analyzeTikTok failed:", message);
      return { report: null, error: message };
    }
  });
