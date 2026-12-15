import { beforeEach, describe, expect, it, vi } from "vitest";

const isDatabaseReady = vi.hoisted(() => vi.fn<() => Promise<boolean>>());
vi.mock("@/server/health/readiness", () => ({ isDatabaseReady }));

import { GET } from "@/app/api/health/ready/route";

describe("GET /api/health/ready", () => {
  beforeEach(() => isDatabaseReady.mockReset());

  it("answers 200 and is never cached when the database is ready", async () => {
    isDatabaseReady.mockResolvedValue(true);

    const response = await GET();
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ status: "ok" });
    expect(response.headers.get("cache-control")).toBe("no-store");
  });

  it("answers 503 with no details when it is not", async () => {
    isDatabaseReady.mockResolvedValue(false);

    const response = await GET();
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ status: "unavailable" });
    expect(response.headers.get("cache-control")).toBe("no-store");
  });
});
