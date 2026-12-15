import { describe, expect, it } from "vitest";
import { safeReturnPath } from "./redirect";

describe("safeReturnPath", () => {
  it("keeps same-site paths, including query strings", () => {
    expect(safeReturnPath("/account")).toBe("/account");
    expect(safeReturnPath("/creator/fox?tab=portfolio")).toBe("/creator/fox?tab=portfolio");
  });

  it("falls back for empty values", () => {
    expect(safeReturnPath(undefined)).toBe("/account");
    expect(safeReturnPath(null)).toBe("/account");
    expect(safeReturnPath("")).toBe("/account");
  });

  it.each([
    "https://evil.example",
    "//evil.example",
    "/\\evil.example",
    "javascript:alert(1)",
    "account",
    "/ok\r\nSet-Cookie: x=1",
  ])("rejects %j", (value) => {
    expect(safeReturnPath(value)).toBe("/account");
  });
});
