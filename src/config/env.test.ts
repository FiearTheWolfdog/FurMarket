import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseServerEnv } from "./env";

const secret = "x".repeat(32);
const databaseUrl = "postgresql://furmarket_app:pw@127.0.0.1:54329/furmarket";
const base = { DATABASE_URL: databaseUrl, AUTH_SECRET: secret };

describe("parseServerEnv", () => {
  it("applies development defaults outside production", () => {
    const env = parseServerEnv({ NODE_ENV: "development", ...base });
    expect(env.APP_URL).toBe("http://localhost:3000");
    expect(env.MAIL_TRANSPORT).toBe("file");
    expect(env.MAILBOX_DIR).toBe(".data/mailbox");
    expect(env.DATABASE_POOL_MAX).toBe(5);
    expect(env.MAIL_FROM).toContain("@");
  });

  it("lets explicit values override development defaults", () => {
    const env = parseServerEnv({ NODE_ENV: "test", ...base, APP_URL: "http://localhost:3100" });
    expect(env.APP_URL).toBe("http://localhost:3100");
  });

  it("strips trailing slashes from APP_URL", () => {
    const env = parseServerEnv({
      NODE_ENV: "production",
      ...base,
      APP_URL: "http://localhost:3100//",
      MAIL_FROM: "FurMarket <hello@example.com>",
    });
    expect(env.APP_URL).toBe("http://localhost:3100");
  });

  it("requires a database URL and a long auth secret, with a pointer to db:start", () => {
    expect(() => parseServerEnv({ NODE_ENV: "development" })).toThrow(/DATABASE_URL/);
    expect(() => parseServerEnv({ NODE_ENV: "development" })).toThrow(/npm run db:start/);
    expect(() =>
      parseServerEnv({ NODE_ENV: "development", DATABASE_URL: databaseUrl, AUTH_SECRET: "short" }),
    ).toThrow(/AUTH_SECRET/);
  });

  it("treats empty values like missing ones", () => {
    expect(() =>
      parseServerEnv({ NODE_ENV: "development", DATABASE_URL: "", AUTH_SECRET: secret }),
    ).toThrow(/DATABASE_URL/);
  });

  it("rejects non-postgres database URLs and non-http app URLs", () => {
    expect(() =>
      parseServerEnv({ NODE_ENV: "development", ...base, DATABASE_URL: "mysql://u:p@h/db" }),
    ).toThrow(/DATABASE_URL/);
    expect(() =>
      parseServerEnv({ NODE_ENV: "development", ...base, APP_URL: "javascript:alert(1)" }),
    ).toThrow(/APP_URL/);
    expect(() =>
      parseServerEnv({ NODE_ENV: "development", ...base, APP_URL: "not a url" }),
    ).toThrow(/APP_URL/);
  });

  it("fails closed in production when APP_URL or MAIL_FROM is missing", () => {
    expect(() => parseServerEnv({ NODE_ENV: "production", ...base })).toThrow(/APP_URL/);
    expect(() =>
      parseServerEnv({ NODE_ENV: "production", ...base, APP_URL: "https://example.com" }),
    ).toThrow(/MAIL_FROM/);
  });

  it("requires https on public production hosts but allows loopback prod-like runs", () => {
    const production = { NODE_ENV: "production", ...base, MAIL_FROM: "a@b.co" };
    expect(() => parseServerEnv({ ...production, APP_URL: "http://example.com" })).toThrow(/https/);
    expect(parseServerEnv({ ...production, APP_URL: "http://localhost:3100" }).APP_URL).toBe(
      "http://localhost:3100",
    );
  });

  it("refuses the file mailer on a public production host", () => {
    expect(() =>
      parseServerEnv({
        NODE_ENV: "production",
        ...base,
        APP_URL: "https://example.com",
        MAIL_FROM: "a@b.co",
        MAIL_TRANSPORT: "file",
        TRUSTED_PROXY_HEADER: "x-real-ip",
      }),
    ).toThrow(/MAIL_TRANSPORT/);
  });

  it("requires a trusted proxy header on a public production host, and lists every problem at once", () => {
    const attempt = () =>
      parseServerEnv({
        NODE_ENV: "production",
        ...base,
        APP_URL: "http://example.com",
        MAIL_FROM: "a@b.co",
      });

    expect(attempt).toThrow(/TRUSTED_PROXY_HEADER/);
    expect(attempt).toThrow(/https/);
    expect(attempt).toThrow(/MAIL_TRANSPORT/);
  });

  it("does not require a trusted proxy header for loopback production-like runs", () => {
    const env = parseServerEnv({
      NODE_ENV: "production",
      ...base,
      APP_URL: "http://localhost:3100",
      MAIL_FROM: "a@b.co",
    });
    expect(env.TRUSTED_PROXY_HEADER).toBeUndefined();
  });

  it("validates the trusted proxy header name", () => {
    expect(
      parseServerEnv({ NODE_ENV: "development", ...base, TRUSTED_PROXY_HEADER: "x-real-ip" })
        .TRUSTED_PROXY_HEADER,
    ).toBe("x-real-ip");
    expect(() =>
      parseServerEnv({ NODE_ENV: "development", ...base, TRUSTED_PROXY_HEADER: "X Forwarded" }),
    ).toThrow(/TRUSTED_PROXY_HEADER/);
  });

  it("ignores undefined values in the source", () => {
    const env = parseServerEnv({ NODE_ENV: "development", ...base, APP_URL: undefined });
    expect(env.APP_URL).toBe("http://localhost:3000");
  });
});

describe(".env.example", () => {
  const text = readFileSync(new URL("../../.env.example", import.meta.url), "utf8");
  const keys = text
    .split(/\r?\n/)
    .filter((line) => /^[A-Z][A-Z0-9_]*=/.test(line))
    .map((line) => line.slice(0, line.indexOf("=")));

  it("documents every variable the app reads, except those the runtime provides", () => {
    // NODE_ENV is set by the runtime. MIGRATION_DATABASE_URL is read only by the Prisma CLI.
    expect([...keys].sort()).toEqual(
      [
        "APP_URL",
        "AUTH_SECRET",
        "DATABASE_POOL_MAX",
        "DATABASE_URL",
        "LOG_LEVEL",
        "MAILBOX_DIR",
        "MAIL_FROM",
        "MAIL_TRANSPORT",
        "MIGRATION_DATABASE_URL",
        "TRUSTED_PROXY_HEADER",
      ].sort(),
    );
  });

  it("holds no real secret values", () => {
    expect(text).not.toMatch(/AUTH_SECRET=[A-Za-z0-9+/_-]{20,}/);
    expect(text).not.toMatch(/:\/\/[^:\s]+:[^@\s]{8,}@/);
  });

  it("never exposes secret-looking variables to the browser", () => {
    const publicSecrets = keys.filter(
      (key) => key.startsWith("NEXT_PUBLIC_") && /SECRET|KEY|PASSWORD|TOKEN/.test(key),
    );
    expect(publicSecrets).toEqual([]);
  });
});
