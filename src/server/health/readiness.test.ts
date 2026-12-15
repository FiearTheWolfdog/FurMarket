import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ queryRaw: vi.fn(), logError: vi.fn() }));
vi.mock("@/server/db/client", () => ({ getDb: () => ({ $queryRaw: mocks.queryRaw }) }));
vi.mock("@/server/logging/logger", () => ({ getLogger: () => ({ error: mocks.logError }) }));

import { isDatabaseReady } from "./readiness";

describe("isDatabaseReady", () => {
  beforeEach(() => {
    mocks.queryRaw.mockReset();
    mocks.logError.mockReset();
  });

  it("is ready when the database answers", async () => {
    mocks.queryRaw.mockResolvedValue([{ "?column?": 1 }]);

    expect(await isDatabaseReady()).toBe(true);
    expect(mocks.logError).not.toHaveBeenCalled();
  });

  it("is not ready, and logs the cause, when the database cannot be reached", async () => {
    const failure = new Error("connect ECONNREFUSED 127.0.0.1:5432");
    mocks.queryRaw.mockRejectedValue(failure);

    expect(await isDatabaseReady()).toBe(false);
    expect(mocks.logError).toHaveBeenCalledWith(
      expect.objectContaining({ err: failure }),
      expect.stringContaining("not reachable"),
    );
  });
});
