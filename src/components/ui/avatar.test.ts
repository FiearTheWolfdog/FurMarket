import { describe, expect, it } from "vitest";
import { initialsOf } from "./avatar";

describe("initialsOf", () => {
  it("uses the first and last word", () => {
    expect(initialsOf("Fox Girl")).toBe("FG");
    expect(initialsOf("Mary Jane Watson")).toBe("MW");
  });

  it("uses one letter for a single word, upper-cased", () => {
    expect(initialsOf("wolf")).toBe("W");
  });

  it("ignores extra whitespace", () => {
    expect(initialsOf("  fox   girl  ")).toBe("FG");
  });

  it("keeps whole characters, including accents and emoji", () => {
    expect(initialsOf("Émile Zola")).toBe("ÉZ");
    expect(initialsOf("🦊 Fox")).toBe("🦊F");
  });

  it("falls back to a question mark when there is no name", () => {
    expect(initialsOf("")).toBe("?");
    expect(initialsOf("   ")).toBe("?");
  });
});
