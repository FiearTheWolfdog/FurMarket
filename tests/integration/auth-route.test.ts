import { describe, expect, it } from "vitest";
import { GET } from "@/app/api/auth/[...all]/route";

const call = (path: string) => GET(new Request(`http://localhost:3100${path}`));

describe("/api/auth is not a public API", () => {
  it.each([
    "/api/auth/get-session",
    "/api/auth/sign-in/email",
    "/api/auth/sign-up/email",
    "/api/auth/sign-out",
    "/api/auth/list-sessions",
    "/api/auth/reset-password/some-token",
    "/api/auth/admin/list-users",
    "/api/auth/admin/set-role",
    "/api/auth/admin/impersonate-user",
    "/api/auth/ok",
  ])("answers %s with a plain 404", async (path) => {
    const response = await call(path);
    expect(response.status).toBe(404);
    expect(await response.text()).toBe("");
  });

  it("forwards only the email-confirmation link", async () => {
    const response = await call("/api/auth/verify-email?token=not-a-real-token");
    expect(response.status).not.toBe(404);
    expect(response.status).toBeLessThan(500);
  });

  it("never redirects a confirmation link to another site, whatever callbackURL says", async () => {
    for (const callbackURL of [
      "https://evil.example/phish",
      "//evil.example/phish",
      "http://localhost:3100.evil.example/",
      "javascript:alert(1)",
    ]) {
      const response = await call(
        `/api/auth/verify-email?token=not-a-real-token&callbackURL=${encodeURIComponent(callbackURL)}`,
      );
      expect(response.headers.get("location") ?? "", callbackURL).not.toMatch(
        /evil\.example|javascript:/i,
      );
    }
  });
});
