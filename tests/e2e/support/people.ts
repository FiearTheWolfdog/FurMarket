import { randomBytes } from "node:crypto";
import type { Page } from "@playwright/test";
import { expect } from "@playwright/test";
import { linkIn, readMailbox } from "../../helpers/mailbox";

export interface Person {
  displayName: string;
  username: string;
  email: string;
  password: string;
}

// The layout also has live regions of its own (toasts, Next.js route announcements), so look
// for a message by what it says rather than by role alone.
export const alertWith = (page: Page, text: string) =>
  page.getByRole("alert").filter({ hasText: text });
export const statusWith = (page: Page, text: string) =>
  page.getByRole("status").filter({ hasText: text });

// Switches off the browser's own form checks, so the server is what answers.
export async function disableBrowserValidation(page: Page) {
  await page
    .getByRole("main")
    .locator("form")
    .evaluate((form: HTMLFormElement) => {
      form.noValidate = true;
    });
}

export function newPerson(): Person {
  const tag = randomBytes(4).toString("hex");
  return {
    displayName: `Fox ${tag}`,
    username: `fox_${tag}`,
    email: `fox.${tag}@example.com`,
    password: `correct horse battery ${tag}`,
  };
}

export async function fillRegistration(page: Page, person: Person) {
  await page.getByLabel("Display name").fill(person.displayName);
  await page.getByLabel("Username").fill(person.username);
  await page.getByLabel("Email").fill(person.email);
  await page.getByLabel("Password").fill(person.password);
}

export async function register(page: Page, person: Person) {
  await page.goto("/register");
  await fillRegistration(page, person);
  await page.getByLabel("I am 18 or older").check();
  await page.getByLabel(/I agree to the/).check();
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(statusWith(page, "Check your inbox")).toBeVisible();
  // The form was replaced by this message, so focus moves to it instead of being lost.
  await expect(page.locator(":focus")).toContainText("Check your inbox");
}

// Emails are written to the mailbox in the background, so wait until enough have arrived.
export async function confirmationLinks(person: Person, atLeast = 1): Promise<string[]> {
  const deadline = Date.now() + 15_000;
  for (;;) {
    const links = readMailbox()
      .filter((mail) => mail.to === person.email && mail.subject.includes("Confirm"))
      .map(linkIn);
    if (links.length >= atLeast) return links;
    if (Date.now() > deadline) {
      throw new Error(`Expected ${atLeast} confirmation email(s) for ${person.email}`);
    }
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
}

export async function confirmEmail(page: Page, person: Person, atLeast = 1) {
  const links = await confirmationLinks(person, atLeast);
  const latest = links[links.length - 1];
  if (!latest) throw new Error("No confirmation link");
  await page.goto(latest);
  await expect(statusWith(page, "Your email is confirmed")).toBeVisible();
}

export async function signIn(page: Page, person: Person, password = person.password) {
  await page.goto("/sign-in");
  await submitSignIn(page, person.email, password);
}

export async function submitSignIn(page: Page, email: string, password: string) {
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  // Wait for the server to answer, so repeated attempts cannot overlap or read a stale message.
  const answered = page.waitForResponse((response) => response.request().method() === "POST");
  await page.getByRole("button", { name: "Sign in" }).click();
  await answered;
}

export async function registerAndConfirm(page: Page, person: Person) {
  await register(page, person);
  await confirmEmail(page, person);
}
