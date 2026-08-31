import { ToolError } from "@lovable.dev/mcp-js";

/**
 * Simple in-memory throttling for the public MCP tools.
 * Prevents the unauthenticated endpoint from being used as a free,
 * unlimited TikTok scraping proxy.
 */
type Bucket = { count: number; resetAt: number };

const WINDOW_MS = 60_000;
const MAX_PER_CALLER = 10; // calls / minute / caller
const MAX_GLOBAL = 60; // calls / minute across all anonymous callers

const callers = new Map<string, Bucket>();
let globalBucket: Bucket = { count: 0, resetAt: 0 };

function hit(bucket: Bucket, max: number, now: number): boolean {
  if (now > bucket.resetAt) {
    bucket.count = 0;
    bucket.resetAt = now + WINDOW_MS;
  }
  bucket.count += 1;
  return bucket.count <= max;
}

type MaybeCtx = {
  getClientId?: () => string | undefined | null;
  getUserId?: () => string | undefined | null;
} | undefined;

function callerKey(ctx: MaybeCtx): string {
  const id = ctx?.getUserId?.() ?? ctx?.getClientId?.();
  return typeof id === "string" && id.length > 0 ? id : "anonymous";
}

/** Throws a ToolError when the caller (or the server) exceeds its quota. */
export function enforceRateLimit(ctx?: MaybeCtx): void {
  const now = Date.now();

  if (now > globalBucket.resetAt && globalBucket.count === 0) {
    globalBucket = { count: 0, resetAt: now + WINDOW_MS };
  }
  if (!hit(globalBucket, MAX_GLOBAL, now)) {
    throw new ToolError(
      "Service momentanément saturé (limite globale atteinte). Réessaie dans une minute.",
    );
  }

  const key = callerKey(ctx);
  let bucket = callers.get(key);
  if (!bucket) {
    bucket = { count: 0, resetAt: now + WINDOW_MS };
    callers.set(key, bucket);
  }
  if (!hit(bucket, MAX_PER_CALLER, now)) {
    throw new ToolError(
      `Limite d'appels atteinte (${MAX_PER_CALLER} analyses par minute). Réessaie dans une minute.`,
    );
  }

  // Opportunistic cleanup so the map cannot grow without bound.
  if (callers.size > 500) {
    for (const [k, b] of callers) {
      if (now > b.resetAt) callers.delete(k);
    }
  }
}
