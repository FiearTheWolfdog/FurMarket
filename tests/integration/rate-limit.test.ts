import { describe, expect, it } from "vitest";
import {
  MAX_RULE_WINDOW_SECONDS,
  consumeRateLimit,
  pruneRateLimitBuckets,
} from "@/server/rate-limit/limiter";

let counter = 0;
const key = () => `test:${Date.now()}:${++counter}`;

describe("Postgres rate limiter", () => {
  it("allows requests up to the limit and then blocks with a retry time", async () => {
    const k = key();
    const results = [];
    for (let i = 0; i < 4; i++) results.push(await consumeRateLimit(k, { window: 60, max: 3 }));

    expect(results.map((r) => r.allowed)).toEqual([true, true, true, false]);
    expect(results[0]?.retryAfter).toBeNull();
    const blocked = results[3];
    expect(blocked?.retryAfter).toBeGreaterThan(0);
    expect(blocked?.retryAfter).toBeLessThanOrEqual(60);
  });

  it("keeps separate keys independent", async () => {
    const [a, b] = [key(), key()];
    await consumeRateLimit(a, { window: 60, max: 1 });
    expect((await consumeRateLimit(a, { window: 60, max: 1 })).allowed).toBe(false);
    expect((await consumeRateLimit(b, { window: 60, max: 1 })).allowed).toBe(true);
  });

  it("is atomic: concurrent requests cannot all slip past a stale read", async () => {
    const k = key();
    const results = await Promise.all(
      Array.from({ length: 30 }, () => consumeRateLimit(k, { window: 60, max: 5 })),
    );
    expect(results.filter((r) => r.allowed)).toHaveLength(5);
    expect(results.filter((r) => !r.allowed)).toHaveLength(25);
  });

  it("starts a fresh window once the old one has elapsed", async () => {
    const k = key();
    expect((await consumeRateLimit(k, { window: 1, max: 1 })).allowed).toBe(true);
    expect((await consumeRateLimit(k, { window: 1, max: 1 })).allowed).toBe(false);
    await new Promise((resolve) => setTimeout(resolve, 1_200));
    expect((await consumeRateLimit(k, { window: 1, max: 1 })).allowed).toBe(true);
  });

  it("stores one row per key, not one per request", async () => {
    const { getDb } = await import("@/server/db/client");
    const k = key();
    for (let i = 0; i < 10; i++) await consumeRateLimit(k, { window: 60, max: 100 });
    expect(await getDb().rateLimitBucket.count({ where: { key: k } })).toBe(1);
  });

  it("refuses a rule whose window is longer than what pruning allows for", async () => {
    await expect(
      consumeRateLimit(key(), { window: MAX_RULE_WINDOW_SECONDS + 1, max: 1 }),
    ).rejects.toThrow(/may not exceed/);
  });
});

describe("pruning expired rate-limit rows", () => {
  it("removes rows past the longest allowed window and keeps everything else", async () => {
    const { getDb } = await import("@/server/db/client");
    const db = getDb();
    const stale = key();
    const recent = key();
    const justInside = key();
    await db.$executeRaw`
      INSERT INTO rate_limit_buckets (key, window_start, count) VALUES
        (${stale}, now() - interval '8 days', 3),
        (${justInside}, now() - interval '6 days', 3),
        (${recent}, now(), 1)`;

    await pruneRateLimitBuckets();

    const remaining = (await db.rateLimitBucket.findMany({ select: { key: true } })).map(
      (row) => row.key,
    );
    expect(remaining).not.toContain(stale);
    expect(remaining).toContain(justInside);
    expect(remaining).toContain(recent);
  });

  it("works through expired rows in bounded batches", async () => {
    const { getDb } = await import("@/server/db/client");
    const db = getDb();
    const prefix = key();
    await db.$executeRaw`
      INSERT INTO rate_limit_buckets (key, window_start, count)
      SELECT ${prefix} || ':' || n, now() - interval '9 days', 1 FROM generate_series(1, 5) AS n`;

    expect(await pruneRateLimitBuckets(2)).toBe(2);
    expect(await pruneRateLimitBuckets(2)).toBe(2);
    expect(await pruneRateLimitBuckets(2)).toBe(1);
    expect(await pruneRateLimitBuckets(2)).toBe(0);
  });
});
