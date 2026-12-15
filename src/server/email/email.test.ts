import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { createFileMailer } from "./file-mailer";
import { existingAccountEmail, verificationEmail } from "./templates";

const directories: string[] = [];
afterEach(() => {
  for (const directory of directories.splice(0))
    rmSync(directory, { recursive: true, force: true });
});

describe("email templates", () => {
  it("escapes the link in HTML but keeps the plain text readable", () => {
    const message = verificationEmail({
      to: "a@b.co",
      url: `https://example.com/verify?token=a&b="c"`,
    });

    expect(message.html).toContain("token=a&amp;b=&quot;c&quot;");
    expect(message.text).toContain(`https://example.com/verify?token=a&b="c"`);
    expect(message.subject).toBe("Confirm your email for FurMarket");
  });

  it("escapes names in HTML for the existing-account notice", () => {
    const message = existingAccountEmail({
      to: "a@b.co",
      name: `<img src=x onerror=alert(1)>`,
      signInUrl: "https://example.com/sign-in",
    });

    expect(message.html).not.toContain("<img");
    expect(message.html).toContain("&lt;img");
  });

  it("tells an existing owner about a sign-up attempt without giving the attacker a way in", () => {
    const message = existingAccountEmail({
      to: "owner@example.com",
      name: "Fox",
      signInUrl: "https://example.com/sign-in",
    });
    expect(message.text).toContain("https://example.com/sign-in");
    expect(message.text).toMatch(/not you|unchanged/i);
    expect(message.text).not.toMatch(/token|password/i);
  });
});

describe("file mailer", () => {
  it("writes each message as a JSON file with the sender", async () => {
    const directory = mkdtempSync(join(tmpdir(), "furmarket-mailer-"));
    directories.push(directory);
    const mailer = createFileMailer({
      directory: join(directory, "box"),
      from: "FurMarket <a@b.co>",
    });

    await mailer.send({ to: "x@y.co", subject: "Hi", text: "text", html: "<p>html</p>" });
    await mailer.send({ to: "z@y.co", subject: "Again", text: "t2", html: "<p>2</p>" });

    const files = readdirSync(join(directory, "box"));
    expect(files).toHaveLength(2);
    const first = JSON.parse(readFileSync(join(directory, "box", files[0] ?? ""), "utf8"));
    expect(first).toMatchObject({ from: "FurMarket <a@b.co>", to: expect.any(String) });
  });
});
