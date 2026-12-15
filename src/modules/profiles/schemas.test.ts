import { describe, expect, it } from "vitest";
import { displayNameSchema, usernameSchema } from "./schemas";

describe("usernameSchema", () => {
  it.each(["fox", "Fox_Girl", "a1b2c3", "x".repeat(24), "___"])("accepts %s", (value) => {
    expect(usernameSchema.safeParse(value).success).toBe(true);
  });

  it.each([
    ["too short", "ab"],
    ["too long", "x".repeat(25)],
    ["space", "fox girl"],
    ["hyphen", "fox-girl"],
    ["dot", "fox.girl"],
    ["unicode", "fóx"],
    ["empty", ""],
    ["slash", "fox/girl"],
  ])("rejects %s", (_label, value) => {
    expect(usernameSchema.safeParse(value).success).toBe(false);
  });

  it("rejects reserved names in any casing", () => {
    for (const value of ["admin", "ADMIN", "Support", "FurMarket", "login"]) {
      const result = usernameSchema.safeParse(value);
      expect(result.success).toBe(false);
      expect(JSON.stringify(result.error?.issues)).toContain("reserved");
    }
  });

  it("trims surrounding whitespace", () => {
    expect(usernameSchema.parse("  fox  ")).toBe("fox");
  });
});

describe("displayNameSchema", () => {
  it("trims and NFC-normalizes", () => {
    expect(displayNameSchema.parse("  Cafe\u0301 Fox  ")).toBe("Caf\u00e9 Fox");
  });

  it("accepts emoji and non-Latin names", () => {
    expect(displayNameSchema.safeParse("Fox 🦊").success).toBe(true);
    expect(displayNameSchema.safeParse("狐").success).toBe(true);
  });

  it("rejects empty names, long names, control characters, and bidi overrides", () => {
    expect(displayNameSchema.safeParse("   ").success).toBe(false);
    expect(displayNameSchema.safeParse("x".repeat(81)).success).toBe(false);
    expect(displayNameSchema.safeParse("line\nbreak").success).toBe(false);
    expect(displayNameSchema.safeParse("evil\u202Eeman").success).toBe(false);
  });
});
