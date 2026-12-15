import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "./support/fixtures";

type CspWindow = Window & { __cspViolations: string[] };

test.describe("landing page", () => {
  test("renders the honest under-construction page", async ({ page }) => {
    await page.goto("/");

    await expect(page.getByRole("heading", { level: 1, name: "FurMarket" })).toBeVisible();
    await expect(page).toHaveTitle(/FurMarket/);
    await expect(page.locator("html")).toHaveAttribute("lang", "en");

    // Honest UI: only the two features that exist today are offered, and nothing else.
    await expect(page.getByRole("button")).toHaveCount(0);
    await expect(page.getByRole("navigation", { name: "Account" }).getByRole("link")).toHaveText([
      "Sign in",
      "Create account",
    ]);
    await expect(
      page.getByRole("navigation", { name: "Get started" }).getByRole("link"),
    ).toHaveText(["Create an account", "Sign in"]);
  });

  test("has the page landmarks and a working skip link", async ({ page }) => {
    await page.goto("/");

    await expect(page.getByRole("banner")).toBeVisible();
    await expect(page.getByRole("main")).toHaveCount(1);
    await expect(page.getByRole("contentinfo")).toBeVisible();

    await page.keyboard.press("Tab");
    const skip = page.getByRole("link", { name: "Skip to main content" });
    await expect(skip).toBeFocused();
    await expect(skip).toBeVisible();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("main")).toBeFocused();
  });

  test("is hidden from search engines until launch", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
      "content",
      "noindex, nofollow",
    );
  });

  test("has no automatically detectable accessibility violations", async ({ page }) => {
    await page.goto("/");
    const results = await new AxeBuilder({ page }).analyze();
    expect(results.violations).toEqual([]);
  });

  test("raises no Content-Security-Policy violations", async ({ page }) => {
    await page.addInitScript(() => {
      const violations: string[] = [];
      (window as unknown as CspWindow).__cspViolations = violations;
      document.addEventListener("securitypolicyviolation", (event) => {
        violations.push(`${event.violatedDirective} ${event.blockedURI}`);
      });
    });

    await page.goto("/");
    await page.waitForLoadState("networkidle");

    const violations = await page.evaluate(() => (window as unknown as CspWindow).__cspViolations);
    expect(violations).toEqual([]);
  });

  test.describe("when a violation is provoked on purpose", () => {
    test.use({ failOnCspViolation: false });

    test("actually enforces the policy: an inline handler without a nonce is blocked", async ({
      page,
    }) => {
      await page.addInitScript(() => {
        const violations: string[] = [];
        (window as unknown as CspWindow).__cspViolations = violations;
        document.addEventListener("securitypolicyviolation", (event) => {
          violations.push(event.violatedDirective);
        });
      });
      await page.goto("/");

      const result = await page.evaluate(async () => {
        const probe = window as unknown as CspWindow & { __probeRan?: boolean };
        document.body.insertAdjacentHTML(
          "beforeend",
          '<img alt="" src="data:image/gif;base64,R0lGODlhAQABAAAAACw=" onload="window.__probeRan = true">',
        );
        await new Promise((resolve) => setTimeout(resolve, 200));
        return { ran: probe.__probeRan === true, violations: probe.__cspViolations };
      });

      expect(result.ran).toBe(false);
      expect(result.violations.join(" ")).toContain("script-src");
    });
  });
});

test.describe("security headers", () => {
  test("sets the baseline headers on pages", async ({ request }) => {
    const headers = (await request.get("/")).headers();

    expect(headers["x-content-type-options"]).toBe("nosniff");
    expect(headers["x-frame-options"]).toBe("DENY");
    expect(headers["referrer-policy"]).toBe("strict-origin-when-cross-origin");
    expect(headers["permissions-policy"]).toContain("camera=()");
    expect(headers["cross-origin-opener-policy"]).toBe("same-origin");
    expect(headers["strict-transport-security"]).toContain("max-age=");
    expect(headers["x-powered-by"]).toBeUndefined();

    const csp = headers["content-security-policy"] ?? "";
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain("object-src 'none'");
    expect(csp).not.toContain("'unsafe-inline'");
    expect(csp).not.toContain("'unsafe-eval'");
  });

  test("issues a fresh nonce per request and applies it to scripts", async ({ request }) => {
    const nonceOf = (csp: string | undefined) => /'nonce-([^']+)'/.exec(csp ?? "")?.[1];

    const first = await request.get("/");
    const second = await request.get("/");
    const firstNonce = nonceOf(first.headers()["content-security-policy"]);
    const secondNonce = nonceOf(second.headers()["content-security-policy"]);

    expect(firstNonce).toBeTruthy();
    expect(secondNonce).toBeTruthy();
    expect(firstNonce).not.toBe(secondNonce);
    expect(await first.text()).toContain(`nonce="${firstNonce}"`);
  });
});

test.describe("system routes", () => {
  test("liveness endpoint reports ok and is never cached", async ({ request }) => {
    const response = await request.get("/api/health/live");
    expect(response.status()).toBe(200);
    expect(await response.json()).toEqual({ status: "ok" });
    expect(response.headers()["cache-control"]).toContain("no-store");
  });

  test("readiness endpoint reports ok against the real database and is never cached", async ({
    request,
  }) => {
    const response = await request.get("/api/health/ready");
    expect(response.status()).toBe(200);
    expect(await response.json()).toEqual({ status: "ok" });
    expect(response.headers()["cache-control"]).toContain("no-store");
  });

  test("unknown routes return the 404 page", async ({ page }) => {
    const response = await page.goto("/this-page-does-not-exist");
    expect(response?.status()).toBe(404);
    await expect(page.getByRole("heading", { level: 1, name: "Page not found" })).toBeVisible();
  });
});
