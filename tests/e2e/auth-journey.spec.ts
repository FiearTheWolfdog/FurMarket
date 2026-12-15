import AxeBuilder from "@axe-core/playwright";
import { readMailbox } from "../helpers/mailbox";
import { expect, test } from "./support/fixtures";
import {
  alertWith,
  confirmEmail,
  confirmationLinks,
  disableBrowserValidation,
  fillRegistration,
  newPerson,
  register,
  registerAndConfirm,
  signIn,
  statusWith,
  submitSignIn,
} from "./support/people";

const sessionCookie = "furmarket.session_token";

test.describe("creating an account and signing in", () => {
  test("registers, confirms the email, signs in, and signs out", async ({ page, context }) => {
    const person = newPerson();

    await page.goto("/");
    await page.getByRole("link", { name: "Create an account" }).click();
    await expect(page).toHaveURL("/register");

    await fillRegistration(page, person);
    await page.getByLabel("I am 18 or older").check();
    await page.getByLabel(/I agree to the/).check();
    await page.getByRole("button", { name: "Create account" }).click();

    const notice = statusWith(page, "Check your inbox");
    await expect(notice).toContainText(person.email);

    await confirmEmail(page, person);
    await expect(page).toHaveURL("/verify-email?confirmed=1");
    await page.getByRole("link", { name: "Go to sign in" }).click();

    await submitSignIn(page, person.email, person.password);
    await expect(page).toHaveURL("/account");
    await expect(page.getByRole("heading", { level: 1, name: "Your account" })).toBeVisible();
    const details = page.getByRole("main");
    await expect(details).toContainText(person.displayName);
    await expect(details).toContainText(`@${person.username}`);
    await expect(details).toContainText(person.email);
    await expect(details).toContainText("18 or older");

    // The session lives in a cookie that scripts on the page cannot read.
    const session = (await context.cookies()).find((cookie) => cookie.name === sessionCookie);
    expect(session).toMatchObject({ httpOnly: true, sameSite: "Lax", path: "/" });
    expect(await page.evaluate(() => document.cookie)).not.toContain("session_token");

    await page.getByRole("button", { name: "Sign out" }).click();
    await expect(page).toHaveURL("/");
    await expect(page.getByRole("link", { name: "Create an account" })).toBeVisible();
    expect((await context.cookies()).some((cookie) => cookie.name === sessionCookie)).toBe(false);

    await page.goto("/account");
    await expect(page).toHaveURL("/sign-in?next=%2Faccount");
  });

  test("shows a 13 to 17 account as such, after the same steps", async ({ page }) => {
    const person = newPerson();
    await page.goto("/register");
    await fillRegistration(page, person);
    await page.getByLabel(/I am 13 to 17/).check();
    await page.getByLabel(/I agree to the/).check();
    await page.getByRole("button", { name: "Create account" }).click();
    await expect(statusWith(page, "Check your inbox")).toBeVisible();

    await confirmEmail(page, person);
    await signIn(page, person);
    await expect(page).toHaveURL("/account");
    await expect(page.getByRole("main")).toContainText("13 to 17");
  });

  test("the header menu shows who is signed in, and can sign out", async ({ page, context }) => {
    const person = newPerson();
    await registerAndConfirm(page, person);
    await signIn(page, person);
    await expect(page).toHaveURL("/account");

    // For a person who is signed out the header offers sign-in links instead.
    const header = page.getByRole("banner");
    await expect(header.getByRole("link", { name: "Sign in" })).toHaveCount(0);

    // Pages for a signed-in person must never be kept by a shared cache or the back button.
    const account = await page.request.get("/account");
    expect(account.headers()["cache-control"]).toContain("no-store");

    await header.getByRole("button", { name: person.displayName }).click();
    await expect(page.getByRole("menuitem", { name: "Your account" })).toHaveAttribute(
      "href",
      "/account",
    );
    await page.getByRole("menuitem", { name: "Sign out" }).click();

    await expect(page).toHaveURL("/");
    await expect(header.getByRole("link", { name: "Sign in" })).toBeVisible();
    expect((await context.cookies()).some((cookie) => cookie.name === sessionCookie)).toBe(false);
  });

  test("refuses to sign in before the email is confirmed, and sends a fresh link", async ({
    page,
  }) => {
    const person = newPerson();
    await register(page, person);
    await confirmationLinks(person, 1);

    await signIn(page, person);
    await expect(alertWith(page, "Confirm your email first")).toBeVisible();
    await expect(page).toHaveURL("/sign-in");

    await confirmEmail(page, person, 2);
    await signIn(page, person);
    await expect(page).toHaveURL("/account");
  });

  test("says so, and does not claim success, when a confirmation link is invalid", async ({
    page,
  }) => {
    await page.goto(
      "/api/auth/verify-email?token=not-a-real-token&callbackURL=%2Fverify-email%3Fconfirmed%3D1",
    );
    await expect(page).toHaveURL(/\/verify-email\?.*error=/);
    await expect(alertWith(page, "invalid or has expired")).toBeVisible();
    await expect(page.getByText("Your email is confirmed")).toHaveCount(0);
  });

  test("does not claim anything was confirmed when the page is simply opened", async ({ page }) => {
    await page.goto("/verify-email");
    await expect(page.getByText("Your email is confirmed")).toHaveCount(0);
    await expect(page.getByText("To confirm your email, open the link")).toBeVisible();
  });
});

test.describe("what registration will and will not tell you", () => {
  test("answers the same whether or not the email already has an account", async ({ page }) => {
    const owner = newPerson();
    await register(page, owner);

    const impostor = { ...newPerson(), email: owner.email };
    await register(page, impostor);

    await expect
      .poll(
        () =>
          readMailbox().some(
            (mail) => mail.to === owner.email && /Someone tried to create/.test(mail.subject),
          ),
        { timeout: 15_000 },
      )
      .toBe(true);

    // The second visitor's password does not open the existing account.
    await signIn(page, owner, impostor.password);
    await expect(alertWith(page, "do not match")).toBeVisible();
  });

  test("explains a taken username and keeps what was typed", async ({ page }) => {
    const first = newPerson();
    await register(page, first);

    const second = { ...newPerson(), username: first.username.toUpperCase() };
    await page.goto("/register");
    await fillRegistration(page, second);
    await page.getByLabel("I am 18 or older").check();
    await page.getByLabel(/I agree to the/).check();
    await page.getByRole("button", { name: "Create account" }).click();

    const summary = alertWith(page, "There is a problem");
    await expect(summary).toBeFocused();
    await expect(summary.getByRole("link", { name: "That username is taken." })).toHaveAttribute(
      "href",
      "#register-username",
    );
    await expect(page.locator("#register-username-error")).toContainText("That username is taken.");
    await expect(page.getByLabel("Username")).toHaveAttribute("aria-invalid", "true");
    await expect(page.getByLabel("Username")).toHaveValue(second.username);
    await expect(page.getByLabel("Display name")).toHaveValue(second.displayName);
    await expect(page.getByLabel("Email")).toHaveValue(second.email);
    await expect(page.getByLabel("Password")).toHaveValue("");
  });

  test("checks the age and terms rules on the server, not only in the browser", async ({
    page,
  }) => {
    const person = newPerson();
    await page.goto("/register");
    await fillRegistration(page, person);

    await disableBrowserValidation(page);
    await page.getByRole("button", { name: "Create account" }).click();

    const summary = alertWith(page, "There is a problem");
    await expect(summary).toContainText("Choose the option that applies to you.");
    await expect(summary).toContainText("Accept the Terms and Privacy Policy to continue.");
    await expect(page.getByRole("radiogroup", { name: /Your age/ })).toHaveAttribute(
      "aria-invalid",
      "true",
    );
    await expect(page.getByLabel(/I agree to the/)).toHaveAttribute("aria-invalid", "true");

    // And no account came out of it.
    await signIn(page, person);
    await expect(alertWith(page, "do not match")).toBeVisible();
  });

  test("offers only the age groups the service allows", async ({ page }) => {
    await page.goto("/register");

    await expect(page.getByText("FurMarket is for people 13 and older.")).toBeVisible();
    const options = page.getByRole("radiogroup", { name: /Your age/ }).getByRole("radio");
    await expect(options).toHaveCount(2);
    await expect(options.nth(0)).toHaveAttribute("value", "ADULT");
    await expect(options.nth(1)).toHaveAttribute("value", "TEEN_13_17");
  });
});

test.describe("protecting sign-in", () => {
  test("returns people to a page on this site, and never to another site", async ({ page }) => {
    const person = newPerson();
    await registerAndConfirm(page, person);

    await page.goto(`/sign-in?next=${encodeURIComponent("/legal/terms")}`);
    await submitSignIn(page, person.email, person.password);
    await expect(page).toHaveURL("/legal/terms");

    await page.goto("/account");
    await page.getByRole("button", { name: "Sign out" }).click();
    await page.goto(`/sign-in?next=${encodeURIComponent("https://evil.example/phish")}`);
    await submitSignIn(page, person.email, person.password);
    await expect(page).toHaveURL("/account");
  });

  test("slows down repeated wrong passwords without affecting anyone else", async ({
    page,
    browser,
    baseURL,
  }) => {
    const person = newPerson();
    await registerAndConfirm(page, person);

    await page.goto("/sign-in");
    for (let attempt = 0; attempt < 5; attempt++) {
      await submitSignIn(page, person.email, "not the right password");
      await expect(alertWith(page, "do not match")).toBeVisible();
      // The form resets when the answer is applied. Wait for that, or the next attempt's typing
      // can be wiped by the reset (the alert from the previous attempt is already on screen).
      await expect(page.getByRole("button", { name: "Sign in" })).toBeEnabled();
    }
    await submitSignIn(page, person.email, person.password);
    await expect(alertWith(page, "Too many attempts")).toBeVisible();
    await expect(page).toHaveURL("/sign-in");

    // The same account from a different connection is a different bucket.
    const elsewhere = await browser.newContext({
      ...(baseURL ? { baseURL } : {}),
      extraHTTPHeaders: { "x-forwarded-for": "10.250.250.250" },
    });
    try {
      const otherPage = await elsewhere.newPage();
      await signIn(otherPage, person);
      await expect(otherPage).toHaveURL("/account");
    } finally {
      await elsewhere.close();
    }
  });

  test("rejects a form submission that claims to come from another site", async ({
    page,
    request,
  }) => {
    // Capture a genuine submission of the sign-in form, so the replays are exactly what a
    // browser sent, apart from the Origin header.
    await page.goto("/sign-in");
    const submitted = page.waitForRequest(
      (candidate) => candidate.method() === "POST" && "next-action" in candidate.headers(),
    );
    await page.getByLabel("Email").fill("nobody@example.com");
    await page.getByLabel("Password").fill("not a real password");
    await page.getByRole("button", { name: "Sign in" }).click();
    const original = await submitted;
    await expect(alertWith(page, "do not match")).toBeVisible();

    const replay = (origin: string) =>
      request.post(original.url(), {
        headers: { ...original.headers(), origin },
        data: original.postDataBuffer() ?? "",
        failOnStatusCode: false,
      });

    // The control: the same request from this site's own origin is processed.
    const fromHere = await replay(new URL(original.url()).origin);
    expect(fromHere.status()).toBe(200);
    expect(await fromHere.text()).toContain("do not match");

    // "null" is what sandboxed frames send, and they can still carry cookies.
    for (const origin of ["https://evil.example", "http://localhost:3101", "null"]) {
      const forged = await replay(origin);
      expect(forged.status(), `Origin: ${origin}`).not.toBe(200);
      expect(await forged.text(), `Origin: ${origin}`).not.toContain("do not match");
    }
  });

  test("does not let a confirmation link send people to another site", async ({ request }) => {
    for (const callbackURL of [
      "https://evil.example/phish",
      "//evil.example/phish",
      "javascript:alert(1)",
    ]) {
      const response = await request.get(
        `/api/auth/verify-email?token=not-a-real-token&callbackURL=${encodeURIComponent(callbackURL)}`,
        { maxRedirects: 0, failOnStatusCode: false },
      );
      expect(response.headers()["location"] ?? "", callbackURL).not.toMatch(
        /evil\.example|javascript:/i,
      );
    }
  });

  test("keeps the authentication API private", async ({ request }) => {
    for (const path of [
      "/api/auth/get-session",
      "/api/auth/list-sessions",
      "/api/auth/admin/list-users",
      "/api/auth/ok",
    ]) {
      expect((await request.get(path)).status(), `GET ${path}`).toBe(404);
    }
    for (const path of [
      "/api/auth/sign-up/email",
      "/api/auth/sign-in/email",
      "/api/auth/admin/set-role",
    ]) {
      const response = await request.post(path, { data: {} });
      expect([404, 405], `POST ${path}`).toContain(response.status());
    }
  });
});

test.describe("accessibility of the account pages", () => {
  for (const path of [
    "/register",
    "/sign-in",
    "/verify-email",
    "/verify-email?confirmed=1",
    "/verify-email?error=invalid_token",
    "/legal/terms",
    "/legal/privacy",
  ]) {
    test(`${path} has no automatically detectable violations`, async ({ page }) => {
      await page.goto(path);
      const results = await new AxeBuilder({ page }).analyze();
      expect(results.violations).toEqual([]);
    });
  }

  test("the form error states and the account page have none either", async ({ page }) => {
    await page.goto("/register");
    await disableBrowserValidation(page);
    await page.getByRole("button", { name: "Create account" }).click();
    await expect(alertWith(page, "There is a problem")).toContainText(
      "Accept the Terms and Privacy Policy to continue.",
    );
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);

    const person = newPerson();
    await registerAndConfirm(page, person);
    await signIn(page, person, "wrong password entirely");
    await expect(alertWith(page, "do not match")).toBeVisible();
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);

    await submitSignIn(page, person.email, person.password);
    await expect(page).toHaveURL("/account");
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  });
});
