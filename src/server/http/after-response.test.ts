import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ after: vi.fn(), logError: vi.fn() }));
vi.mock("next/server", () => ({ after: mocks.after }));
vi.mock("@/server/logging/logger", () => ({ getLogger: () => ({ error: mocks.logError }) }));

import { runAfterResponse } from "./after-response";

beforeEach(() => {
  mocks.after.mockReset();
  mocks.logError.mockReset();
});

describe("runAfterResponse", () => {
  it("starts the work at once and hands that same promise to Next's after()", async () => {
    let started = false;

    runAfterResponse(async () => {
      started = true;
    }, "test work");

    expect(started).toBe(true);
    expect(mocks.after).toHaveBeenCalledOnce();
    const handedOver: unknown = mocks.after.mock.calls[0]?.[0];
    expect(handedOver).toBeInstanceOf(Promise);
    await expect(handedOver).resolves.toBeUndefined();
  });

  it("logs a failure instead of throwing, and the promise handed to after() still resolves", async () => {
    const failure = new Error("mail server unreachable");

    expect(() =>
      runAfterResponse(async () => {
        throw failure;
      }, "sending mail"),
    ).not.toThrow();

    await expect(mocks.after.mock.calls[0]?.[0]).resolves.toBeUndefined();
    expect(mocks.logError).toHaveBeenCalledWith(
      expect.objectContaining({ err: failure }),
      expect.stringContaining("sending mail"),
    );
  });

  it("still runs the work when after() is unavailable, as in scripts and tests", async () => {
    mocks.after.mockImplementation(() => {
      throw new Error("`after` was called outside a request scope");
    });
    let ran = false;

    expect(() =>
      runAfterResponse(async () => {
        ran = true;
      }, "test work"),
    ).not.toThrow();
    await Promise.resolve();

    expect(ran).toBe(true);
    expect(mocks.logError).not.toHaveBeenCalled();
  });
});
