import { randomInt } from "node:crypto";
import { expect, test as base } from "@playwright/test";

// The end-to-end server trusts the x-forwarded-for header for the client address
// (see scripts/e2e/serve.ts). Giving each test its own address keeps their rate limits apart.
function randomAddress(): string {
  return `10.${randomInt(256)}.${randomInt(256)}.${randomInt(1, 255)}`;
}

export const test = base.extend<{ failOnCspViolation: boolean }>({
  failOnCspViolation: [true, { option: true }],

  extraHTTPHeaders: async ({}, use) => {
    await use({ "x-forwarded-for": randomAddress() });
  },

  // A page that breaks the Content-Security-Policy, throws, or logs a browser error fails its
  // test, wherever that happens. (Failed network requests, such as a deliberate 404, are not
  // counted: the status code is what those tests assert.)
  page: async ({ page, failOnCspViolation }, use) => {
    const violations: string[] = [];
    const problems: string[] = [];
    page.on("console", (message) => {
      const text = message.text();
      if (text.includes("Content Security Policy")) violations.push(text);
      else if (message.type() === "error" && !text.startsWith("Failed to load resource")) {
        problems.push(text);
      }
    });
    page.on("pageerror", (error) => problems.push(error.message));
    await use(page);
    if (failOnCspViolation) expect(violations, "Content-Security-Policy violations").toEqual([]);
    expect(problems, "Unexpected browser errors").toEqual([]);
  },
});

export { expect };
