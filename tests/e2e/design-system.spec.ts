import AxeBuilder from "@axe-core/playwright";
import type { BrowserContext, Page } from "@playwright/test";
import { expect, test } from "./support/fixtures";
import { alertWith, statusWith } from "./support/people";

const gallery = "/dev/components";
const themeCookie = "furmarket-theme";
const rgb = { dark: "rgb(31, 31, 31)", light: "rgb(255, 255, 255)" };

async function useTheme(context: BrowserContext, baseURL: string | undefined, theme: string) {
  await context.addCookies([{ name: themeCookie, value: theme, url: baseURL ?? "" }]);
}

async function expectNoViolations(page: Page, what: string) {
  const results = await new AxeBuilder({ page }).analyze();
  expect(results.violations, what).toEqual([]);
}

test.describe("theme", () => {
  test("is chosen by the server from a cookie, so no script is needed", async ({ request }) => {
    const themeOf = async (cookie?: string) => {
      const response = await request.get("/legal/terms", cookie ? { headers: { cookie } } : {});
      return /<html[^>]*data-theme="([^"]*)"/.exec(await response.text())?.[1];
    };

    expect(await themeOf()).toBe("dark");
    expect(await themeOf(`${themeCookie}=light`)).toBe("light");
    expect(await themeOf(`${themeCookie}=system`)).toBe("system");
    expect(await themeOf(`${themeCookie}=<script>`)).toBe("dark");
  });

  test("starts dark, even in a browser that prefers light (D-04)", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "light" });
    await page.goto("/");

    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    await expect(page.locator("body")).toHaveCSS("background-color", rgb.dark);
  });

  test("changes the colors at once, and the choice survives a reload", async ({ page }) => {
    await page.goto("/");
    const group = page.getByRole("group", { name: "Theme" });
    await expect(group.getByRole("radio", { name: "Dark" })).toBeChecked();

    await group.locator("label", { hasText: "Light" }).click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
    await expect(page.locator("body")).toHaveCSS("background-color", rgb.light);
    await expect(group.getByRole("radio", { name: "Light" })).toBeChecked();

    const reloaded = await page.reload();
    expect(await reloaded?.text()).toContain('data-theme="light"');
    await expect(group.getByRole("radio", { name: "Light" })).toBeChecked();
  });

  test("can be changed with the keyboard alone", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("radio", { name: "Dark" }).focus();

    await page.keyboard.press("ArrowRight");
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
    await page.keyboard.press("ArrowRight");
    await expect(page.locator("html")).toHaveAttribute("data-theme", "system");
  });

  test("follows the browser's setting when set to System", async ({ page, context, baseURL }) => {
    await useTheme(context, baseURL, "system");
    await page.emulateMedia({ colorScheme: "light" });
    await page.goto("/");
    await expect(page.locator("body")).toHaveCSS("background-color", rgb.light);

    await page.emulateMedia({ colorScheme: "dark" });
    await expect(page.locator("body")).toHaveCSS("background-color", rgb.dark);
  });
});

test.describe("accessibility in every theme", () => {
  for (const theme of ["dark", "light", "system"] as const) {
    test(`the component gallery has no violations in the ${theme} theme`, async ({
      page,
      context,
      baseURL,
    }) => {
      await useTheme(context, baseURL, theme);
      if (theme === "system") await page.emulateMedia({ colorScheme: "light" });
      await page.goto(gallery);

      await expectNoViolations(page, `gallery, ${theme}`);
    });
  }

  for (const path of [
    "/",
    "/register",
    "/sign-in",
    "/verify-email?confirmed=1",
    "/legal/terms",
    "/legal/privacy",
  ]) {
    test(`${path} has no violations in the light theme`, async ({ page, context, baseURL }) => {
      await useTheme(context, baseURL, "light");
      await page.goto(path);

      await expectNoViolations(page, `${path}, light`);
    });
  }

  for (const theme of ["dark", "light"] as const) {
    test(`the 404 page has no violations in the ${theme} theme`, async ({
      page,
      context,
      baseURL,
    }) => {
      await useTheme(context, baseURL, theme);
      await page.goto("/this-page-does-not-exist");

      await expectNoViolations(page, `404, ${theme}`);
    });

    test(`every interactive state has no violations in the ${theme} theme`, async ({
      page,
      context,
      baseURL,
    }) => {
      await useTheme(context, baseURL, theme);
      await page.goto(gallery);

      await page.getByRole("button", { name: "Save changes" }).click();
      await expect(alertWith(page, "There is a problem")).toBeVisible();
      await expectNoViolations(page, "form with errors");

      await page.getByRole("button", { name: "Actions" }).click();
      await expect(page.getByRole("menu")).toBeVisible();
      await expectNoViolations(page, "open menu");
      await page.keyboard.press("Escape");

      for (const name of ["Success toast", "Error toast", "Info toast"]) {
        await page.getByRole("button", { name }).click();
      }
      await expect(page.getByRole("button", { name: /^Dismiss/ })).toHaveCount(3);
      await expectNoViolations(page, "toasts");

      await page.getByRole("tab", { name: "Portfolio" }).click();
      await expectNoViolations(page, "another tab selected");

      await page.getByRole("button", { name: "Open dialog" }).click();
      await expect(page.getByRole("dialog")).toBeVisible();
      await expectNoViolations(page, "dialog");
      await page.keyboard.press("Escape");

      await page.getByRole("button", { name: "Open destructive confirm" }).click();
      await expect(page.getByRole("dialog")).toBeVisible();
      await expectNoViolations(page, "destructive confirm");
    });
  }
});

test.describe("dialogs", () => {
  test("trap focus, close on Escape or an outside click, and give focus back", async ({ page }) => {
    await page.goto(gallery);
    const opener = page.getByRole("button", { name: "Open dialog" });
    const dialog = page.getByRole("dialog", { name: "Edit display name" });

    await opener.click();
    await expect(dialog).toBeVisible();
    await expect(dialog.getByLabel("Display name")).toBeFocused();

    for (let press = 0; press < 10; press++) {
      await page.keyboard.press("Tab");
      // A native modal dialog may hand focus to the browser's own controls (which headless
      // Chromium reports as the body) before it comes back, so that is allowed. What must never
      // happen is focus landing on the page behind the dialog.
      const where = await page.evaluate(() => ({
        inDialog: document.activeElement?.closest("dialog") != null,
        onBody: document.activeElement === document.body,
      }));
      expect(where.inDialog || where.onBody, `Tab ${press + 1} left the dialog`).toBe(true);
    }
    await expect(opener).not.toBeFocused();

    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(opener).toBeFocused();

    await opener.click();
    await expect(dialog).toBeVisible();
    await page.mouse.click(4, 4);
    await expect(dialog).toBeHidden();
    await expect(opener).toBeFocused();
  });

  test("confirmations put focus on the safe choice, and cannot be dismissed while working", async ({
    page,
  }) => {
    await page.goto(gallery);

    await page.getByRole("button", { name: "Open confirm dialog" }).click();
    const publish = page.getByRole("dialog", { name: "Publish this listing?" });
    await expect(publish.getByRole("button", { name: "Publish" })).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(publish).toBeHidden();

    await page.getByRole("button", { name: "Open destructive confirm" }).click();
    const destroy = page.getByRole("dialog", { name: "Delete this listing?" });
    await expect(destroy.getByRole("button", { name: "Cancel" })).toBeFocused();

    await destroy.getByRole("button", { name: "Delete listing" }).click();
    await expect(destroy.getByRole("button", { name: "Working..." })).toBeDisabled();
    await expect(destroy.getByRole("button", { name: "Cancel" })).toBeDisabled();
    await page.keyboard.press("Escape");
    await expect(destroy).toBeVisible();

    await expect(destroy).toBeHidden();
    await expect(statusWith(page, "Done")).toBeVisible();
  });
});

test.describe("menu", () => {
  test("opens from the keyboard, moves with the arrow keys, and returns focus", async ({
    page,
  }) => {
    await page.goto(gallery);
    const trigger = page.getByRole("button", { name: "Actions" });
    const menu = page.getByRole("menu");
    const item = (name: string) => menu.getByRole("menuitem", { name });
    await expect(trigger).toHaveAttribute("aria-expanded", "false");

    await trigger.focus();
    await page.keyboard.press("ArrowDown");
    await expect(menu).toBeVisible();
    await expect(trigger).toHaveAttribute("aria-expanded", "true");
    await expect(item("Mark as done")).toBeFocused();

    await page.keyboard.press("ArrowDown");
    await expect(item("Read the rules")).toBeFocused();
    await page.keyboard.press("ArrowDown");
    await expect(item("Report a problem")).toBeFocused();
    await page.keyboard.press("ArrowDown");
    await expect(item("Mark as done")).toBeFocused();
    await page.keyboard.press("ArrowUp");
    await expect(item("Report a problem")).toBeFocused();
    await page.keyboard.press("Home");
    await expect(item("Mark as done")).toBeFocused();
    await page.keyboard.press("End");
    await expect(item("Report a problem")).toBeFocused();
    await page.keyboard.press("m");
    await expect(item("Mark as done")).toBeFocused();

    await page.keyboard.press("Escape");
    await expect(menu).toBeHidden();
    await expect(trigger).toBeFocused();
    await expect(trigger).toHaveAttribute("aria-expanded", "false");
  });

  test("opens upward from the last item with ArrowUp, and skips disabled items", async ({
    page,
  }) => {
    await page.goto(gallery);
    await page.getByRole("button", { name: "Actions" }).focus();
    await page.keyboard.press("ArrowUp");

    const menu = page.getByRole("menu");
    await expect(menu.getByRole("menuitem", { name: "Report a problem" })).toBeFocused();
    await page.keyboard.press("ArrowUp");
    await expect(menu.getByRole("menuitem", { name: "Read the rules" })).toBeFocused();
    await expect(menu.getByRole("menuitem", { name: "Not available" })).toBeDisabled();
  });

  test("runs the chosen item, then closes and gives focus back", async ({ page }) => {
    await page.goto(gallery);
    const trigger = page.getByRole("button", { name: "Actions" });

    await trigger.click();
    await page.getByRole("menuitem", { name: "Mark as done" }).click();

    await expect(page.getByRole("menu")).toBeHidden();
    await expect(statusWith(page, "Marked as done")).toBeVisible();
    await expect(trigger).toBeFocused();
  });

  test("closes on an outside click, and on Tab", async ({ page }) => {
    await page.goto(gallery);
    const trigger = page.getByRole("button", { name: "Actions" });
    const menu = page.getByRole("menu");

    await trigger.click();
    await expect(menu).toBeVisible();
    await page.getByRole("heading", { level: 1, name: "Component gallery" }).click();
    await expect(menu).toBeHidden();

    await trigger.click();
    await expect(menu).toBeVisible();
    await page.keyboard.press("Tab");
    await expect(menu).toBeHidden();
    await expect(trigger).toBeFocused();
  });

  test("sits under its button, inside the window", async ({ page }) => {
    await page.goto(gallery);
    const trigger = page.getByRole("button", { name: "Actions" });
    await trigger.click();

    const menu = page.getByRole("menu");
    await expect(menu).toBeVisible();
    const [anchor, box, viewport] = [
      await trigger.boundingBox(),
      await menu.boundingBox(),
      page.viewportSize(),
    ];
    if (!anchor || !box || !viewport) throw new Error("Could not measure the menu");

    expect(Math.abs(box.x - anchor.x)).toBeLessThan(2);
    expect(box.y).toBeGreaterThanOrEqual(anchor.y + anchor.height - 1);
    expect(box.y + box.height).toBeLessThanOrEqual(viewport.height + 1);
  });
});

test.describe("tabs", () => {
  test("follow the arrow-key pattern", async ({ page }) => {
    await page.goto(gallery);
    const tablist = page.getByRole("tablist", { name: "Demo sections" });
    const tab = (name: string) => tablist.getByRole("tab", { name });
    const about = tab("About");
    const portfolio = tab("Portfolio");
    const terms = tab("Terms");
    const panel = page.getByRole("tabpanel");

    await expect(about).toHaveAttribute("aria-selected", "true");
    await expect(portfolio).toHaveAttribute("tabindex", "-1");
    await expect(panel).toContainText("About this creator.");

    await about.focus();
    await page.keyboard.press("ArrowRight");
    await expect(portfolio).toBeFocused();
    await expect(portfolio).toHaveAttribute("aria-selected", "true");
    await expect(panel).toContainText("Portfolio pieces would be here.");

    await page.keyboard.press("End");
    await expect(terms).toBeFocused();
    await page.keyboard.press("ArrowRight");
    await expect(about).toBeFocused();
    await page.keyboard.press("ArrowLeft");
    await expect(terms).toBeFocused();
    await page.keyboard.press("Home");
    await expect(about).toBeFocused();

    await page.keyboard.press("Tab");
    await expect(panel).toBeFocused();
  });
});

test.describe("toasts", () => {
  test("are announced by urgency, dismissed on request, and limited to three", async ({ page }) => {
    await page.goto(gallery);
    const region = page.getByRole("region", { name: "Notifications" });

    await page.getByRole("button", { name: "Success toast" }).click();
    await expect(region.getByRole("status").filter({ hasText: "Saved" })).toBeVisible();
    await page.getByRole("button", { name: "Error toast" }).click();
    await expect(region.getByRole("alert").filter({ hasText: "Could not save" })).toBeVisible();

    await region.getByRole("button", { name: "Dismiss: Saved" }).click();
    await expect(region.getByText("Your changes are live.")).toBeHidden();

    for (let count = 0; count < 5; count++) {
      await page.getByRole("button", { name: "Persistent toast" }).click();
    }
    await expect(region.getByRole("button", { name: /^Dismiss/ })).toHaveCount(3);
  });

  test("go away by themselves, but not while someone is reading them", async ({ page }) => {
    await page.goto(gallery);
    const region = page.getByRole("region", { name: "Notifications" });

    await page.getByRole("button", { name: "Timed toast (2.5 seconds)" }).click();
    const note = region.getByText("Timed note");
    await expect(note).toBeVisible();

    await note.hover();
    // Longer than the toast's own 2.5 seconds: it must still be there while the pointer is over it.
    await page.waitForTimeout(3200);
    await expect(note).toBeVisible();

    await page.mouse.move(4, 4);
    await expect(note).toBeHidden({ timeout: 5000 });
  });
});

test.describe("forms", () => {
  test("show an error summary that takes focus and whose links move focus to the fields", async ({
    page,
  }) => {
    await page.goto(gallery);
    const form = page.getByRole("form", { name: "Demo form" });
    const summary = alertWith(page, "There is a problem");

    await form.getByRole("button", { name: "Save changes" }).click();
    await expect(summary).toBeFocused();
    await expect(summary.getByRole("listitem")).toHaveCount(4);

    await summary.getByRole("link", { name: "Enter your name." }).click();
    await expect(form.locator("#demo-name")).toBeFocused();
    await summary.getByRole("link", { name: "Choose who can see your profile." }).click();
    await expect(form.getByRole("radio", { name: "Everyone" })).toBeFocused();

    // Submitting the same mistakes again brings the summary back into focus.
    await form.getByRole("button", { name: "Save changes" }).click();
    await expect(summary).toBeFocused();

    await form.locator("#demo-name").fill("Fox");
    await form.locator("#demo-email").fill("fox@example.com");
    await form.getByRole("radio", { name: "Everyone" }).check();
    await form.getByLabel("I have read the community rules").check();
    await form.getByRole("button", { name: "Save changes" }).click();
    await expect(summary).toHaveCount(0);
  });

  test("tie each message to its field, and mark the field invalid", async ({ page }) => {
    await page.goto(gallery);
    const form = page.getByRole("form", { name: "Demo form" });
    await form.getByRole("button", { name: "Save changes" }).click();

    const name = form.locator("#demo-name");
    await expect(name).toHaveAttribute("aria-invalid", "true");
    await expect(name).toHaveAccessibleDescription(/Enter your name\./);
    await expect(
      form.getByRole("radiogroup", { name: /Who can see your profile/ }),
    ).toHaveAttribute("aria-invalid", "true");
    // The hint stays attached to the field next to its error.
    await expect(form.locator("#demo-email")).toHaveAccessibleDescription(
      /We never show this publicly\..*Enter a valid email address\./,
    );
  });

  test("a switch is a real checkbox with a switch role", async ({ page }) => {
    await page.goto(gallery);
    const toggle = page.getByRole("switch", { name: "Email me about new features" });

    await expect(toggle).not.toBeChecked();
    await toggle.focus();
    await page.keyboard.press("Space");
    await expect(toggle).toBeChecked();
  });
});

test.describe("pagination", () => {
  test("marks the current page, and every page is a real link", async ({ page }) => {
    await page.goto(gallery);
    const middle = page.getByRole("navigation", { name: "Middle page" });

    await expect(middle.getByRole("link", { name: "Page 6" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    await expect(middle.getByRole("link", { name: "Page 7" })).toHaveAttribute("href", "?page=7");
    await expect(middle.getByRole("link", { name: "Previous" })).toHaveAttribute("rel", "prev");
    await expect(middle.getByRole("link", { name: "Next" })).toHaveAttribute("rel", "next");

    const first = page.getByRole("navigation", { name: "First page" });
    await expect(first.getByRole("link", { name: "Previous" })).toHaveCount(0);
    await expect(first.getByText("Previous")).toHaveAttribute("aria-disabled", "true");
  });
});

test.describe("motion and layout", () => {
  test("animations stop for people who ask for reduced motion", async ({ page }) => {
    await page.goto(gallery);
    const pad = page.locator(".paw-spinner ellipse").first();

    await expect(pad).not.toHaveCSS("animation-name", "none");
    await page.emulateMedia({ reducedMotion: "reduce" });
    await expect(pad).toHaveCSS("animation-name", "none");
    await expect(pad).toHaveCSS("opacity", "1");
  });

  test("every control is at least 44 px tall", async ({ page }) => {
    await page.goto(gallery);
    await page.getByRole("button", { name: "Actions" }).click();
    await expect(page.getByRole("menu")).toBeVisible();

    const tooSmall = await page.evaluate(() => {
      const selector = [
        "button",
        "[role=tab]",
        "[role=menuitem]",
        "a[class*='min-h-11']",
        "label:has(> input[type=radio])",
        "label:has(> input[type=checkbox])",
      ].join(",");
      return Array.from(document.querySelectorAll<HTMLElement>(selector))
        .map((element) => ({
          what: `${element.tagName.toLowerCase()} "${(element.getAttribute("aria-label") ?? element.textContent ?? "").trim().slice(0, 30)}"`,
          height: element.getBoundingClientRect().height,
          width: element.getBoundingClientRect().width,
        }))
        .filter((box) => box.width > 0 && box.height < 43.5)
        .map((box) => `${box.what} is ${Math.round(box.height)} px tall`);
    });

    expect(tooSmall).toEqual([]);
  });

  for (const theme of ["dark", "light"] as const) {
    test(`pages fit phone, tablet, and desktop widths without sideways scrolling in the ${theme} theme`, async ({
      page,
      context,
      baseURL,
    }) => {
      await useTheme(context, baseURL, theme);

      for (const path of [
        "/",
        "/register",
        "/sign-in",
        "/legal/terms",
        "/legal/privacy",
        gallery,
        "/this-page-does-not-exist",
      ]) {
        await page.goto(path);
        // 320 px is the width WCAG 1.4.10 (reflow) is measured at. Resizing in place re-runs the
        // layout without reloading, so each page is fetched once.
        for (const width of [320, 375, 768, 1280]) {
          await page.setViewportSize({ width, height: 800 });
          const overflow = await page.evaluate(
            () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
          );
          expect(
            overflow,
            `${path} overflows by ${overflow} px at ${width} px`,
          ).toBeLessThanOrEqual(0);
        }
      }
    });
  }
});
