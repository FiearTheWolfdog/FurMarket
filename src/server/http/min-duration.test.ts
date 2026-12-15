import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { withMinimumDuration } from "./min-duration";

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "performance"] });
});
afterEach(() => {
  vi.useRealTimers();
});

// Settles a promise into a plain record, so a rejection is observed instead of left unhandled.
function track<T>(promise: Promise<T>) {
  const state: { settled: boolean; value?: T; error?: unknown } = { settled: false };
  promise.then(
    (value) => Object.assign(state, { settled: true, value }),
    (error: unknown) => Object.assign(state, { settled: true, error }),
  );
  return state;
}

describe("withMinimumDuration", () => {
  it("holds back a quick success until the minimum has passed", async () => {
    const state = track(withMinimumDuration(100, async () => "done"));

    await vi.advanceTimersByTimeAsync(99);
    expect(state.settled).toBe(false);
    await vi.advanceTimersByTimeAsync(2);
    expect(state).toMatchObject({ settled: true, value: "done" });
  });

  it("holds back a quick failure just the same, so failing is not faster than succeeding", async () => {
    const failure = new Error("username taken");
    const state = track(
      withMinimumDuration(100, async () => {
        throw failure;
      }),
    );

    await vi.advanceTimersByTimeAsync(99);
    expect(state.settled).toBe(false);
    await vi.advanceTimersByTimeAsync(2);
    expect(state).toMatchObject({ settled: true, error: failure });
  });

  it("waits only for what is left when the work already took part of the time", async () => {
    const state = track(
      withMinimumDuration(100, async () => {
        await new Promise((resolve) => setTimeout(resolve, 60));
        return "done";
      }),
    );

    await vi.advanceTimersByTimeAsync(60);
    expect(state.settled).toBe(false);
    await vi.advanceTimersByTimeAsync(39);
    expect(state.settled).toBe(false);
    await vi.advanceTimersByTimeAsync(2);
    expect(state).toMatchObject({ settled: true, value: "done" });
  });

  it("adds no delay when the work already took longer than the minimum", async () => {
    const state = track(
      withMinimumDuration(100, async () => {
        await new Promise((resolve) => setTimeout(resolve, 250));
        return "slow";
      }),
    );

    await vi.advanceTimersByTimeAsync(250);
    expect(state).toMatchObject({ settled: true, value: "slow" });
  });
});
