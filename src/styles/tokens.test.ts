import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// Reads the real stylesheet, so the palette that ships is the palette that is checked.
const css = readFileSync(new URL("./globals.css", import.meta.url), "utf8");

type Tokens = Record<string, string>;

function blockOf(pattern: RegExp): string {
  const block = pattern.exec(css)?.[1];
  if (!block) throw new Error(`Token block not found: ${pattern}`);
  return block;
}

function colorsIn(block: string): Tokens {
  const tokens: Tokens = {};
  for (const [, name, value] of block.matchAll(/--([a-z0-9-]+):\s*(#[0-9a-fA-F]{6})\s*;/g)) {
    if (name && value) tokens[name] = value.toLowerCase();
  }
  return tokens;
}

const themes: Record<string, Tokens> = {
  dark: colorsIn(blockOf(/:root\s*\{([^}]*)\}/)),
  light: colorsIn(blockOf(/:root\[data-theme="light"\]\s*\{([^}]*)\}/)),
  system: colorsIn(
    blockOf(
      /@media \(prefers-color-scheme: light\)\s*\{\s*:root\[data-theme="system"\]\s*\{([^}]*)\}/,
    ),
  ),
};

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((index) => {
    const channel = parseInt(hex.slice(index, index + 2), 16) / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * (r ?? 0) + 0.7152 * (g ?? 0) + 0.0722 * (b ?? 0);
}

function contrast(first: string, second: string): number {
  const [lighter, darker] = [luminance(first), luminance(second)].sort((a, b) => b - a);
  return ((lighter ?? 0) + 0.05) / ((darker ?? 0) + 0.05);
}

const surfaces = ["page", "chrome", "raised", "overlay"];
const fieldSurfaces = [...surfaces, "input"];

// WCAG 2.2 AA: 4.5:1 for text (1.4.3), 3:1 for UI components and focus indicators (1.4.11).
const pairs: { foreground: string; backgrounds: string[]; minimum: number; what: string }[] = [
  { foreground: "fg", backgrounds: fieldSurfaces, minimum: 4.5, what: "body text" },
  { foreground: "fg-strong", backgrounds: fieldSurfaces, minimum: 4.5, what: "headings" },
  { foreground: "muted", backgrounds: fieldSurfaces, minimum: 4.5, what: "secondary text" },
  { foreground: "link", backgrounds: surfaces, minimum: 4.5, what: "links" },
  { foreground: "danger", backgrounds: surfaces, minimum: 4.5, what: "error text" },
  { foreground: "success", backgrounds: surfaces, minimum: 4.5, what: "success text" },
  { foreground: "warning", backgrounds: surfaces, minimum: 4.5, what: "warning text" },
  { foreground: "info", backgrounds: surfaces, minimum: 4.5, what: "info text" },
  { foreground: "primary-fg", backgrounds: ["primary"], minimum: 4.5, what: "primary button" },
  {
    foreground: "primary-fg",
    backgrounds: ["primary-hover"],
    minimum: 4.5,
    what: "primary button, hovered",
  },
  {
    foreground: "danger-solid-fg",
    backgrounds: ["danger-solid"],
    minimum: 4.5,
    what: "destructive button",
  },
  {
    foreground: "danger-solid-fg",
    backgrounds: ["danger-solid-hover"],
    minimum: 4.5,
    what: "destructive button, hovered",
  },
  { foreground: "input-border", backgrounds: surfaces, minimum: 3, what: "field outline" },
  { foreground: "focus", backgrounds: surfaces, minimum: 3, what: "focus indicator" },
  { foreground: "primary", backgrounds: surfaces, minimum: 3, what: "primary button shape" },
  { foreground: "danger-solid", backgrounds: surfaces, minimum: 3, what: "destructive shape" },
];

describe.each(Object.entries(themes))("the %s theme", (_name, tokens) => {
  it.each(
    pairs.flatMap(({ foreground, backgrounds, minimum, what }) =>
      backgrounds.map((background) => ({ foreground, background, minimum, what })),
    ),
  )("$what: $foreground on $background is at least $minimum:1", (pair) => {
    const first = tokens[pair.foreground];
    const second = tokens[pair.background];
    expect(first, `--${pair.foreground} is defined`).toBeDefined();
    expect(second, `--${pair.background} is defined`).toBeDefined();
    const ratio = contrast(first ?? "#000000", second ?? "#000000");
    expect(ratio, `${first} on ${second} is ${ratio.toFixed(2)}:1`).toBeGreaterThanOrEqual(
      pair.minimum,
    );
  });
});

describe("the theme blocks stay in step", () => {
  it("define the same tokens", () => {
    expect(Object.keys(themes.light ?? {}).sort()).toEqual(Object.keys(themes.dark ?? {}).sort());
  });

  it("make the system theme exactly the light theme", () => {
    expect(themes.system).toEqual(themes.light);
  });

  it("use a valid contrast calculation", () => {
    expect(contrast("#000000", "#ffffff")).toBeCloseTo(21, 5);
    expect(contrast("#777777", "#ffffff")).toBeCloseTo(4.48, 1);
  });
});
