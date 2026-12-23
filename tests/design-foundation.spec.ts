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
  await page
    .getByRole("button", {
      name:
        (page.viewportSize()?.width ?? 1440) <= 700
          ? "Mobile insights"
          : "Insights",
      exact: true,
    })
    .click();
}
for (const width of [320, 390, 768, 1440])
  for (const theme of ["light", "dark"] as const) {
    test(`ledger foundations and chart context fit ${width} ${theme}`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.emulateMedia({ colorScheme: theme });
      await demo(page);
      const summary = page.getByRole("region", {
        name: "Selected reporting month totals",
        exact: true,
      });
      await expect(summary).toContainText("December 2026 · recorded activity");
      await expect(summary).toContainText("₹1,00,000");
      await expect(summary).toContainText("₹26,593");
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
      const radius = await page
        .locator(".cashflow-card")
        .evaluate((el) => getComputedStyle(el).borderRadius);
      expect(radius).toBe("20px");
      if (width <= 700) {
        const size = await page.getByLabel("Cash flow period").boundingBox();
        expect(size!.height).toBeGreaterThanOrEqual(44);
      }
      const audit = await new AxeBuilder({ page })
        .include(".cashflow-card")
        .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
        .analyze();
      expect(audit.violations).toEqual([]);
    });
  }
test("chart history range never changes selected-month amounts", async ({
  page,
}) => {
  await demo(page);
  const summary = page.getByRole("region", {
    name: "Selected reporting month totals",
    exact: true,
  });
  const before = await summary.textContent();
  await page.getByLabel("Cash flow period").selectOption("3");
  expect(await summary.textContent()).toBe(before);
  await page
    .getByLabel("Reporting month", { exact: true })
    .selectOption("2026-11");
  await expect(summary).toContainText("November 2026 · recorded activity");
  await expect(summary).toContainText("₹85,000");
  await page
    .getByRole("group")
    .filter({ has: page.getByText("View cash flow data", { exact: true }) })
    .getByText("View cash flow data", { exact: true })
    .click();
  const table = page.getByRole("region", {
    name: "Monthly cash flow data",
    exact: true,
  });
  await expect(table).toContainText("November 2026");
  await expect(table).toContainText("₹85,000");
});
test("inspiration pass keeps financial storage and private cache policy unchanged", async ({
  page,
  request,
}) => {
  await demo(page);
  const before = await page.evaluate(() =>
    JSON.stringify({
      entries: localStorage.getItem("raas_paisa_demo_transactions_v1"),
      config: localStorage.getItem("raas_paisa_demo_configuration_v1"),
    }),
  );
  await page.getByLabel("Cash flow period").selectOption("3");
  expect(
    await page.evaluate(() =>
      JSON.stringify({
        entries: localStorage.getItem("raas_paisa_demo_transactions_v1"),
        config: localStorage.getItem("raas_paisa_demo_configuration_v1"),
      }),
    ),
  ).toBe(before);
  const result = await request.get("/api/finance/summary?month=2026-12");
  expect(result.status()).toBe(503);
  expect(result.headers()["cache-control"]).toContain("no-store");
  const manifest = await (await request.get("/manifest.webmanifest")).json();
  expect(manifest.start_url).toBe("/login");
});
