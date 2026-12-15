import { describe, expect, it } from "vitest";
import { getErrorDigest } from "./errors";

describe("getErrorDigest", () => {
  it("reads the digest Next.js attaches to server errors", () => {
    const error = Object.assign(new Error("boom"), { digest: "1234567890" });
    expect(getErrorDigest(error)).toBe("1234567890");
  });

  it("returns undefined for anything without a string digest", () => {
    expect(getErrorDigest(new Error("boom"))).toBeUndefined();
    expect(getErrorDigest({ digest: 42 })).toBeUndefined();
    expect(getErrorDigest(null)).toBeUndefined();
    expect(getErrorDigest("oops")).toBeUndefined();
    expect(getErrorDigest(undefined)).toBeUndefined();
  });
});
