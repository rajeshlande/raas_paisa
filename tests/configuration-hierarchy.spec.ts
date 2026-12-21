// Payment section regression coverage within the app-wide configuration hub.
import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { seedTaxonomy } from "./fixtures/taxonomy-workspace";
async function enter(page: Page) {
  await page.goto("/login");
  await page
    .getByRole("button", { name: "Explore the demo", exact: true })
    .click();
  if ((page.viewportSize()?.width ?? 1440) < 701)
    await page
      .getByRole("button", { name: "Open navigation", exact: true })
      .click();
  await page
    .getByRole("button", { name: "Configuration", exact: true })
    .click();
}
const saved = (page: Page) =>
  page.evaluate(() =>
    JSON.stringify(
      Object.keys(localStorage)
        .sort()
        .map((key) => [key, localStorage.getItem(key)]),
    ),
  );
test("payment search/type/empty recovery are read-only", async ({ page }) => {
  await enter(page);
  const before = await saved(page);
  const search = page.getByRole("searchbox", {
    name: "Search payment methods",
    exact: true,
  });
  await search.fill(" CaRd ");
  await expect(page.locator('[data-config-name="Card"]')).toBeVisible();
  await expect(page.locator('[data-config-name="UPI"]')).toHaveCount(0);
  await search.fill("no match method");
  await expect(
    page.getByText("No payment methods match.", { exact: false }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Clear method search", exact: true })
    .click();
  await expect(search).toHaveValue("");
  await search.fill("Card");
  await page.getByRole("button", { name: "Income", exact: true }).click();
  await expect(search).toHaveValue("");
  expect(await saved(page)).toBe(before);
});
test("payment section leaves saved subcategories intact without mixing category controls", async ({
  page,
}) => {
  await enter(page);
  await seedTaxonomy(page);
  const before = await saved(page);
  await expect(page.locator(".subcategory-manager")).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Add category", exact: true }),
  ).toHaveCount(0);
  await expect(
    page.getByText("Browse Indian category master", { exact: true }),
  ).toHaveCount(0);
  expect(await saved(page)).toBe(before);
});
for (const width of [320, 390, 1440])
  for (const theme of ["light", "dark"] as const)
    test(`payment configuration accessibility ${width} ${theme}`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.emulateMedia({ colorScheme: theme });
      await enter(page);
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
      const input = page.getByRole("searchbox", {
        name: "Search payment methods",
        exact: true,
      });
      expect(
        await input.evaluate((el) => parseFloat(getComputedStyle(el).fontSize)),
      ).toBeGreaterThanOrEqual(16);
      const button = page.getByRole("button", {
        name: "Add payment method",
        exact: true,
      });
      expect((await button.boundingBox())!.height).toBeGreaterThanOrEqual(44);
      let audit = await new AxeBuilder({ page })
        .include(".payment-methods-screen")
        .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
        .analyze();
      expect(audit.violations).toEqual([]);
      await page
        .getByRole("button", { name: "Review 21-method setup", exact: true })
        .click();
      await page.getByRole("dialog").evaluate(async (element) => {
        await Promise.all(
          element
            .getAnimations({ subtree: true })
            .map((animation) => animation.finished.catch(() => {})),
        );
      });
      audit = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
        .analyze();
      expect(audit.violations).toEqual([]);
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
    });
