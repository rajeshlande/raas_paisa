import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
async function demo(page: Page) {
  await page.goto("/login");
  await page
    .getByRole("button", { name: "Explore the demo", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Recent transactions" }),
  ).toBeVisible();
}
async function settings(page: Page, width: number) {
  await page
    .getByRole("button", {
      name: width <= 700 ? "Mobile settings" : "Settings",
      exact: true,
    })
    .click();
}
for (const width of [320, 390, 768, 1440]) {
  test(`dark appearance surfaces and navigation ${width}`, async ({ page }) => {
    test.setTimeout(120000);
    await page.setViewportSize({ width, height: 900 });
    await page.emulateMedia({ colorScheme: "dark" });
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.goto("/login");
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    const audit = async (label: string) => {
      await page.evaluate(async () => {
        await Promise.all(
          document
            .getAnimations()
            .filter((a) => a.effect?.getTiming().iterations !== Infinity)
            .map((a) => a.finished.catch(() => {})),
        );
      });
      const result = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
        .analyze();
      expect(result.violations, label).toEqual([]);
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth > innerWidth,
        ),
        label + " overflow",
      ).toBe(false);
    };
    await audit("login");
    await page.screenshot({
      path: `screenshots/dark-login-${width}.png`,
      fullPage: true,
    });
    for (const route of ["/signup", "/forgot-password", "/account/login"]) {
      await page.goto(route);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      await audit(route);
    }
    await demo(page);
    await audit("dashboard");
    await page.screenshot({
      path: `screenshots/dark-dashboard-${width}.png`,
      fullPage: true,
    });
    if (width <= 700) {
      const nav = page.getByRole("navigation", {
        name: "Mobile workspace navigation",
      });
      await expect(nav.getByRole("button")).toHaveCount(4);
      await expect(
        nav.getByRole("button", { name: "Mobile configuration" }),
      ).toHaveCount(0);
    }
    await settings(page, width);
    await audit("settings");
    await page.getByRole("radio", { name: "Light", exact: true }).check();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
    await page.getByRole("radio", { name: "Dark", exact: true }).check();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    await page
      .getByRole("button", {
        name: "Open app configuration",
        exact: true,
      })
      .click();
    await audit("configuration");
    if (width <= 700)
      await expect(
        page.getByRole("button", { name: "Mobile settings", exact: true }),
      ).toHaveAttribute("aria-current", "page");
    await page
      .getByRole("button", { name: "Add payment method", exact: true })
      .click();
    const paymentScreen = page.locator("[data-entry-screen]");
    await expect(paymentScreen).toBeVisible();
    await expect(
      paymentScreen.getByRole("heading", {
        name: "Add payment method",
        exact: true,
      }),
    ).toBeVisible();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await audit("payment method screen");
    await paymentScreen
      .getByRole("button", { name: "Back", exact: true })
      .click();
    await expect(paymentScreen).toHaveCount(0);
    await expect(
      page.getByRole("button", { name: "Add payment method", exact: true }),
    ).toBeFocused();
    for (const section of ["insights", "transactions"]) {
      await page
        .getByRole("button", {
          name:
            width <= 700
              ? `Mobile ${section}`
              : section[0].toUpperCase() + section.slice(1),
          exact: true,
        })
        .click();
      await audit(section);
    }
    await page
      .getByRole("button", {
        name: width <= 700 ? "Quick add transaction" : "Add transaction",
        exact: true,
      })
      .first()
      .click();
    await expect(
      page.locator('[role="dialog"], [data-transaction-screen]'),
    ).toBeVisible();
    await audit("transaction dialog");
    await page.screenshot({
      path: `screenshots/dark-editor-${width}.png`,
      fullPage: true,
    });
    await page.keyboard.press("Escape");
    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    await page.emulateMedia({ colorScheme: "light" });
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    await settings(page, width);
    await page.getByRole("radio", { name: "System", exact: true }).check();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
    await page.emulateMedia({ colorScheme: "dark" });
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    expect(errors).toEqual([]);
  });
}
test("theme preference is shared with account screens and survives offline reload", async ({
  page,
  context,
}) => {
  await page.goto("/login");
  await page
    .getByRole("combobox", { name: "Color theme" })
    .selectOption("dark");
  await page.goto("/account/login");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page
    .getByRole("combobox", { name: "Color theme" })
    .selectOption("light");
  await page.goto("/login");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await demo(page);
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.reload();
  await expect
    .poll(() => page.evaluate(() => !!navigator.serviceWorker.controller))
    .toBe(true);
  await context.setOffline(true);
  await settings(page, 1440);
  await page.getByRole("radio", { name: "Dark", exact: true }).check();
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect(
    page.getByRole("region", { name: "Appearance settings", exact: true }),
  ).toBeVisible();
  await context.setOffline(false);
});
