import { describe, expect, it } from "vitest";
import { THEME_COOKIE, defaultTheme, parseTheme, themeCookie } from "./theme";

describe("parseTheme", () => {
  it.each(["dark", "light", "system"] as const)("accepts %s", (theme) => {
    expect(parseTheme(theme)).toBe(theme);
  });

  it("starts in dark, the project default", () => {
    expect(defaultTheme).toBe("dark");
    expect(parseTheme(undefined)).toBe("dark");
    expect(parseTheme(null)).toBe("dark");
    expect(parseTheme("")).toBe("dark");
  });

  it("falls back to dark for anything it does not recognise, including tampered values", () => {
    for (const value of ["DARK", "Light", "blue", "dark; Path=/", '"><script>', "__proto__"]) {
      expect(parseTheme(value)).toBe("dark");
    }
  });
});

describe("themeCookie", () => {
  it("is a year-long, site-wide, same-site preference cookie", () => {
    const cookie = themeCookie("light", false);
    expect(cookie).toContain(`${THEME_COOKIE}=light`);
    expect(cookie).toContain("Path=/");
    expect(cookie).toContain("SameSite=Lax");
    expect(cookie).toContain("Max-Age=31536000");
    expect(cookie).not.toContain("Secure");
  });

  it("is Secure over https", () => {
    expect(themeCookie("system", true)).toContain("Secure");
  });
});
