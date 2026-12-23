import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
async function enter(page: Page) {
  await page.goto("/login");
  await page
    .getByRole("button", { name: "Explore the demo", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: /^Recent transactions/ }),
  ).toBeVisible();
}
function destination(page: Page, name: "overview" | "insights") {
  const mobile = (page.viewportSize()?.width ?? 1440) <= 700;
  return page.getByRole("button", {
    name: mobile
      ? `Mobile ${name}`
      : name === "overview"
        ? "Overview"
        : "Insights",
    exact: true,
  });
}
const financialStorage = (page: Page) =>
  page.evaluate(() =>
    JSON.stringify(
      Object.keys(localStorage)
        .filter((k) => k.startsWith("raas_paisa_demo_"))
        .sort()
        .map((k) => [k, localStorage.getItem(k)]),
    ),
  );
async function overviewOnly(page: Page) {
  await expect(page.locator(".ledger-stats .stat-card")).toHaveCount(4);
  await expect(
    page.getByRole("heading", { name: /^Recent transactions/ }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Plan your monthly budget", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "View your net worth", exact: true }),
  ).toBeVisible();
  await expect(
    page.locator(
      ".cashflow-card, .spending-card, .category-breakdown, .insights-analysis, .overview-insights",
    ),
  ).toHaveCount(0);
  await expect(page.getByLabel("Cash flow period")).toHaveCount(0);
}
async function insightsOnly(page: Page) {
  await expect(
    page.getByRole("heading", { name: "Money in, money out", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Where it went", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", {
      name: "The details behind your spending",
      exact: true,
    }),
  ).toBeVisible();
  await expect(page.locator(".cashflow-card")).toHaveCount(1);
  await expect(
    page.locator(".ledger-stats, .transaction-card, .budget-home-shortcut"),
  ).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "View category insights", exact: true }),
  ).toHaveCount(0);
}
async function audit(page: Page) {
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth > innerWidth,
    ),
  ).toBe(false);
  expect(
    (
      await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
        .analyze()
    ).violations,
  ).toEqual([]);
}
for (const width of [320, 390, 768, 1440])
  for (const mode of ["light", "dark"] as const) {
    test(`separate Overview summary and Insights analysis ${width} ${mode}`, async ({
      page,
    }) => {
      test.setTimeout(60000);
      await page.setViewportSize({ width, height: 1000 });
      await page.emulateMedia({ colorScheme: mode, reducedMotion: "reduce" });
      await enter(page);
      const before = await financialStorage(page);
      await overviewOnly(page);
      await audit(page);
      await page.screenshot({
        path: `screenshots/overview-insights/overview-${width}-${mode}.png`,
        fullPage: true,
      });
      await destination(page, "insights").click();
      await insightsOnly(page);
      await expect(
        page.getByRole("region", {
          name: "Selected reporting month totals",
          exact: true,
        }),
      ).toContainText("₹26,593");
      await audit(page);
      await page.screenshot({
        path: `screenshots/overview-insights/insights-${width}-${mode}.png`,
        fullPage: true,
      });
      await destination(page, "overview").click();
      await overviewOnly(page);
      expect(await financialStorage(page)).toBe(before);
    });
  }
test("reporting month, chart range, deep links and Back preserve separate screen ownership", async ({
  page,
}) => {
  await enter(page);
  const before = await financialStorage(page);
  await page
    .getByLabel("Reporting month", { exact: true })
    .selectOption("2026-11");
  await destination(page, "insights").focus();
  await page.keyboard.press("Enter");
  await insightsOnly(page);
  const summary = page.getByRole("region", {
    name: "Selected reporting month totals",
    exact: true,
  });
  await expect(summary).toContainText("November 2026");
  await expect(summary).toContainText("₹32,200");
  await page.getByLabel("Cash flow period").selectOption("3");
  await expect(summary).toContainText("₹32,200");
  await page.getByText("View cash flow data", { exact: true }).click();
  await expect(
    page
      .getByRole("region", { name: "Monthly cash flow data", exact: true })
      .locator("tbody tr"),
  ).toHaveCount(3);
  await destination(page, "overview").click();
  await overviewOnly(page);
  await expect(page.getByLabel("Reporting month", { exact: true })).toHaveValue(
    "2026-11",
  );
  await page.goBack();
  await insightsOnly(page);
  await expect(page).toHaveURL(/#insights$/);
  await page.reload();
  await insightsOnly(page);
  expect(await financialStorage(page)).toBe(before);
});
test("cached demo keeps Overview and Insights separate offline", async ({
  page,
  context,
}) => {
  await enter(page);
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.reload();
  await expect
    .poll(() => page.evaluate(() => !!navigator.serviceWorker.controller))
    .toBe(true);
  const before = await financialStorage(page);
  await context.setOffline(true);
  try {
    await destination(page, "insights").click();
    await insightsOnly(page);
    await page.reload();
    await insightsOnly(page);
    await destination(page, "overview").click();
    await overviewOnly(page);
    expect(await financialStorage(page)).toBe(before);
  } finally {
    await context.setOffline(false);
  }
});
