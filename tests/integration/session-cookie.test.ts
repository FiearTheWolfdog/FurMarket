import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { resetData } from "../helpers/db";
import { clearMailbox, linkIn, waitForMail } from "../helpers/mailbox";

const person = {
  displayName: "Fox",
  username: "fox_girl",
  email: "fox@example.com",
  password: "correct horse battery",
  ageGroup: "ADULT" as const,
  acceptTerms: "on" as const,
};

beforeEach(async () => {
  await resetData();
  clearMailbox();
});

afterEach(async () => {
  const { getDb } = await import("@/server/db/client");
  await getDb().$disconnect();
  vi.unstubAllEnvs();
  vi.resetModules();
});

// Registers, confirms, and signs in with whatever APP_URL is configured right now. Modules are
// loaded fresh, because configuration is read once per process.
async function signInAndGetSessionCookie(): Promise<string> {
  const { getAuth } = await import("@/server/auth/auth");
  const { registerAccount } = await import("@/modules/accounts/service");

  await registerAccount({ headers: new Headers() }, person);
  const mail = await waitForMail((m) => m.to === person.email && m.subject.includes("Confirm"));
  const token = new URL(linkIn(mail)).searchParams.get("token");
  if (!token) throw new Error("verification link has no token");
  await getAuth().api.verifyEmail({ query: { token }, headers: new Headers() });

  const { headers } = await getAuth().api.signInEmail({
    body: { email: person.email, password: person.password },
    headers: new Headers(),
    returnHeaders: true,
  });
  const cookie = headers.getSetCookie().find((entry) => entry.includes("session_token"));
  if (!cookie) throw new Error("sign-in did not set a session cookie");
  return cookie;
}

describe("the session cookie", () => {
  it("is HttpOnly and SameSite=Lax, and not Secure on plain http (local development)", async () => {
    vi.stubEnv("APP_URL", "http://localhost:3100");
    const cookie = await signInAndGetSessionCookie();

    expect(cookie.startsWith("furmarket.session_token=")).toBe(true);
    expect(cookie).toMatch(/;\s*HttpOnly/i);
    expect(cookie).toMatch(/;\s*SameSite=Lax/i);
    expect(cookie).toMatch(/;\s*Path=\//i);
    expect(cookie).not.toMatch(/;\s*Secure/i);
  });

  it("is Secure with the __Secure- prefix when the site is served over https", async () => {
    vi.stubEnv("APP_URL", "https://furmarket.example");
    const cookie = await signInAndGetSessionCookie();

    expect(cookie.startsWith("__Secure-furmarket.session_token=")).toBe(true);
    expect(cookie).toMatch(/;\s*HttpOnly/i);
    expect(cookie).toMatch(/;\s*SameSite=Lax/i);
    expect(cookie).toMatch(/;\s*Secure/i);
    // A session lasts at most 7 days.
    const maxAge = Number(/Max-Age=(\d+)/i.exec(cookie)?.[1]);
    expect(maxAge).toBeGreaterThan(0);
    expect(maxAge).toBeLessThanOrEqual(7 * 24 * 60 * 60);
  });
});
