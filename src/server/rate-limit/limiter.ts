import "server-only";
import { getDb } from "@/server/db/client";
import { getLogger } from "@/server/logging/logger";

export interface RateLimitRule {
  /** Window length in seconds. */
  window: number;
  max: number;
}

export interface RateLimitResult {
  allowed: boolean;
  retryAfter: number | null;
}

// A key's row is dead once its window has passed, and no rule may use a window longer than this,
// so rows older than it can be removed without ever weakening a limit.
export const MAX_RULE_WINDOW_SECONDS = 7 * 24 * 60 * 60;

// With nothing else to run a cleanup (no scheduled job exists yet), about one call in a hundred
// removes a batch of expired rows, so attacker-chosen keys cannot grow the table without bound.
const PRUNE_PROBABILITY = 0.01;
const PRUNE_BATCH = 500;

export async function pruneRateLimitBuckets(batch = PRUNE_BATCH): Promise<number> {
  return getDb().$executeRaw`
    DELETE FROM rate_limit_buckets WHERE key IN (
      SELECT key FROM rate_limit_buckets
      WHERE window_start < now() - make_interval(secs => ${MAX_RULE_WINDOW_SECONDS}::double precision)
      LIMIT ${batch}
    )`;
}

// Fixed window per key, stored in one row that resets in place. The check and the increment
// happen in a single atomic statement, so concurrent requests cannot all slip past a stale read.
export async function consumeRateLimit(key: string, rule: RateLimitRule): Promise<RateLimitResult> {
  if (rule.window > MAX_RULE_WINDOW_SECONDS) {
    throw new Error(`Rate limit windows may not exceed ${MAX_RULE_WINDOW_SECONDS} seconds`);
  }

  const rows = await getDb().$queryRaw<{ count: number; retry_after: number }[]>`
    INSERT INTO rate_limit_buckets AS bucket (key, window_start, count)
    VALUES (${key}, now(), 1)
    ON CONFLICT (key) DO UPDATE SET
      window_start = CASE
        WHEN bucket.window_start + make_interval(secs => ${rule.window}::double precision) <= now()
        THEN now() ELSE bucket.window_start END,
      count = CASE
        WHEN bucket.window_start + make_interval(secs => ${rule.window}::double precision) <= now()
        THEN 1 ELSE bucket.count + 1 END
    RETURNING
      bucket.count AS count,
      GREATEST(0, CEIL(EXTRACT(EPOCH FROM (
        bucket.window_start + make_interval(secs => ${rule.window}::double precision) - now()
      ))))::int AS retry_after`;

  const row = rows[0];
  if (!row) throw new Error("Rate limit upsert returned no row");

  if (Math.random() < PRUNE_PROBABILITY) {
    // Best effort: a failed cleanup must never fail the request that happened to trigger it.
    await pruneRateLimitBuckets().catch((error: unknown) => {
      getLogger().warn({ err: error }, "Could not prune expired rate-limit rows");
    });
  }

  return row.count <= rule.max
    ? { allowed: true, retryAfter: null }
    : { allowed: false, retryAfter: row.retry_after };
}
