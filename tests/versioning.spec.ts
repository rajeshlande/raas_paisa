import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import history from "../lib/release-history.json";
import pkg from "../package.json";
async function openAbout(page: Page, width: number) {
  await page
    .getByRole("button", {
      name: width <= 700 ? "Mobile settings" : "Settings",
      exact: true,
    })
    .click();
  await page
    .getByRole("navigation", { name: "Settings sections", exact: true })
    .getByRole("button", { name: /^About/ })
    .click();
  return page.getByRole("region", { name: "About raas paisa", exact: true });
}
for (const width of [390, 1440])
  for (const theme of ["light", "dark"] as const) {
    test(`About and release notes match the built version, ${width}px ${theme}`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.emulateMedia({ colorScheme: theme });
      await page.goto("/login");
      await page
        .getByRole("button", { name: "Explore the demo", exact: true })
        .click();
      await expect(
        page.getByRole("heading", { name: "Recent transactions" }),
      ).toBeVisible();
      const before = await page.evaluate(() => ({
        entries: localStorage.getItem("raas_paisa_demo_transactions_v1"),
        config: localStorage.getItem("raas_paisa_demo_configuration_v1"),
      }));
      const about = await openAbout(page, width);
      await expect(
        about.getByLabel(`App version ${pkg.version}`, { exact: true }),
      ).toBeVisible();
      expect(history.releases[0].version).toBe(pkg.version);
      await about.locator("summary").click();
      await expect(
        about.getByRole("heading", {
          name: `v${pkg.version} Current`,
          exact: true,
        }),
      ).toBeVisible();
      await expect(about).toContainText("Undated baseline");
      await expect(about).toContainText(
        "validation and save logic are unchanged",
      );
      expect(
        (
          await new AxeBuilder({ page })
            .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
            .analyze()
        ).violations,
      ).toEqual([]);
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth > innerWidth,
        ),
      ).toBe(false);
      expect(
        await page.evaluate(() => ({
          entries: localStorage.getItem("raas_paisa_demo_transactions_v1"),
          config: localStorage.getItem("raas_paisa_demo_configuration_v1"),
        })),
      ).toEqual(before);
      await about.scrollIntoViewIfNeeded();
      await page.screenshot({
        path: `screenshots/about-${theme}-${width}.png`,
        fullPage: true,
      });
    });
  }
test("version and release notes remain available after an offline demo reload", async ({
  page,
  context,
}) => {
  await page.goto("/login");
  await page
    .getByRole("button", { name: "Explore the demo", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Recent transactions" }),
  ).toBeVisible();
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.reload();
  await expect
    .poll(() => page.evaluate(() => !!navigator.serviceWorker.controller))
    .toBe(true);
  await context.setOffline(true);
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "Recent transactions" }),
  ).toBeVisible();
  const about = await openAbout(page, 1440);
  await about.locator("summary").click();
  await expect(
    about.getByLabel(`App version ${pkg.version}`, { exact: true }),
  ).toBeVisible();
  await expect(about).toContainText("0.1.0");
  await context.setOffline(false);
});
