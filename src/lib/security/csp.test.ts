import { describe, expect, it } from "vitest";
import { buildContentSecurityPolicy, createNonce } from "./csp";

function directive(policy: string, name: string): string | undefined {
  return policy.split("; ").find((part) => part === name || part.startsWith(`${name} `));
}

describe("buildContentSecurityPolicy", () => {
  const nonce = "abc123";
  const production = buildContentSecurityPolicy({ nonce, isDev: false });

  it("allows scripts only through the per-request nonce in production", () => {
    const scripts = directive(production, "script-src");
    expect(scripts).toContain(`'nonce-${nonce}'`);
    expect(scripts).toContain("'strict-dynamic'");
    expect(scripts).not.toContain("'unsafe-inline'");
    expect(scripts).not.toContain("'unsafe-eval'");
  });

  it("uses the nonce for styles in production", () => {
    const styles = directive(production, "style-src");
    expect(styles).toContain(`'nonce-${nonce}'`);
    expect(styles).not.toContain("'unsafe-inline'");
  });

  it("blocks plugins, framing, and foreign bases and form targets", () => {
    expect(directive(production, "object-src")).toBe("object-src 'none'");
    expect(directive(production, "frame-ancestors")).toBe("frame-ancestors 'none'");
    expect(directive(production, "base-uri")).toBe("base-uri 'self'");
    expect(directive(production, "form-action")).toBe("form-action 'self'");
  });

  it("upgrades insecure requests in production only", () => {
    expect(directive(production, "upgrade-insecure-requests")).toBe("upgrade-insecure-requests");
    expect(
      directive(buildContentSecurityPolicy({ nonce, isDev: true }), "upgrade-insecure-requests"),
    ).toBeUndefined();
  });

  it("relaxes only what React's development tooling needs", () => {
    const development = buildContentSecurityPolicy({ nonce, isDev: true });
    expect(directive(development, "script-src")).toContain("'unsafe-eval'");
    expect(directive(development, "style-src")).toContain("'unsafe-inline'");
  });
});

describe("createNonce", () => {
  it("returns a different base64 value every call", () => {
    const nonces = new Set(Array.from({ length: 50 }, () => createNonce()));
    expect(nonces.size).toBe(50);
    for (const nonce of nonces) {
      expect(nonce).toMatch(/^[A-Za-z0-9+/=]+$/);
    }
  });
});
