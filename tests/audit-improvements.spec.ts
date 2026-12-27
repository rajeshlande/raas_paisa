import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
async function enter(page: Page) {
  await page.goto("/login");
  await page
    .getByRole("button", { name: "Explore the demo", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Recent transactions" }),
  ).toBeVisible();
}
async function waitingWorker(page: Page) {
  await page.addInitScript(() => {
    const sw = new EventTarget();
    (window as any).__workerEvents = sw;
    const worker = {
      postMessage: () => {
        (window as any).__updateSent = ((window as any).__updateSent || 0) + 1;
      },
    };
    Object.assign(sw, {
      register: async () =>
        Object.assign(new EventTarget(), { waiting: worker }),
      ready: Promise.resolve({}),
      controller: {},
    });
    Object.defineProperty(navigator, "serviceWorker", {
      value: sw,
      configurable: true,
    });
  });
}
test("dropdown leaves Cancel available and untouched fields wait for submit", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1100, height: 1000 });
  await enter(page);
  await page
    .getByRole("button", { name: "Add transaction", exact: true })
    .click();
  await page.getByLabel("Amount (INR)", { exact: true }).focus();
  await expect(
    page.getByText("Add a description (at least 2 characters).", {
      exact: true,
    }),
  ).toHaveCount(0);
  await page
    .getByRole("button", { name: "Show payment method options", exact: true })
    .click();
  await page.getByRole("button", { name: "Cancel", exact: true }).click();
  await expect(
    page.getByRole("main", { name: "Add transaction", exact: true }),
  ).toHaveCount(0);
});
test("failed submit provides a linked focused summary without discarding inputs", async ({
  page,
}) => {
  await enter(page);
  await page
    .getByRole("button", { name: "Add transaction", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Add transaction", exact: true })
    .click();
  const summary = page
    .getByRole("alert")
    .filter({ hasText: "Check your entry" });
  await expect(summary).toBeFocused();
  await summary.getByRole("link", { name: /Description/ }).click();
  await expect(page.getByLabel("Description", { exact: true })).toBeFocused();
  await page.getByLabel("Description", { exact: true }).fill("Kept draft");
  await expect(page.getByLabel("Description", { exact: true })).toHaveValue(
    "Kept draft",
  );
  expect(
    (
      await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
        .analyze()
    ).violations,
  ).toEqual([]);
});
test("Configuration and Settings subpanels survive reload and browser history", async ({
  page,
}) => {
  await enter(page);
  await page
    .getByRole("button", { name: "Configuration", exact: true })
    .click();
  await page
    .getByRole("navigation", { name: "Configuration sections" })
    .getByRole("button", { name: /^Categories/ })
    .click();
  await expect(page).toHaveURL(/#configuration\/categories$/);
  await page.reload();
  await expect(
    page.getByRole("heading", {
      name: "Categories & subcategories",
      exact: true,
    }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  await page
    .getByRole("navigation", { name: "Settings sections" })
    .getByRole("button", { name: /^About/ })
    .click();
  await expect(page).toHaveURL(/#settings\/about$/);
  await page.goBack();
  await expect(
    page.getByRole("region", { name: "Appearance settings", exact: true }),
  ).toBeVisible();
});
test("mobile overview keeps analysis exclusively in the Insights destination", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await enter(page);
  const insights = page.getByRole("button", {
    name: "Mobile insights",
    exact: true,
  });
  await expect(insights).toBeVisible();
  await expect(
    page.locator(".insights-analysis, .overview-insights"),
  ).toHaveCount(0);
  await expect(
    page.getByRole("heading", { name: "Money in, money out", exact: true }),
  ).toBeHidden();
  await insights.click();
  await expect(
    page.getByRole("heading", { name: "Money in, money out", exact: true }),
  ).toBeVisible();
});
test("pending updates defer while an edited form stays open and work after Cancel", async ({
  page,
}) => {
  await waitingWorker(page);
  await enter(page);
  await page
    .getByRole("button", { name: "Add transaction", exact: true })
    .click();
  await page
    .getByLabel("Description", { exact: true })
    .fill("Do not lose this draft");
  await page.getByRole("button", { name: "Update app", exact: true }).click();
  await expect(
    page.getByText(/Save or cancel your edited form before updating/),
  ).toBeVisible();
  expect(await page.evaluate(() => (window as any).__updateSent || 0)).toBe(0);
  await expect(page.getByLabel("Description", { exact: true })).toHaveValue(
    "Do not lose this draft",
  );
  await page.getByRole("button", { name: "Cancel", exact: true }).click();
  await page.getByRole("button", { name: "Update app", exact: true }).click();
  expect(await page.evaluate(() => (window as any).__updateSent)).toBe(1);
});

test("phone entry uses readable labels and full-size actions without overflow", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 740 });
  await enter(page);
  await page
    .getByRole("button", { name: "Quick add transaction", exact: true })
    .click();
  expect(
    await page
      .locator(".transaction-screen .field-label")
      .first()
      .evaluate((el) => parseFloat(getComputedStyle(el).fontSize)),
  ).toBeGreaterThanOrEqual(14);
  for (const name of ["Expense", "Income", "Cancel", "Add transaction"]) {
    const box = await page
      .getByRole("button", { name, exact: true })
      .boundingBox();
    expect(box!.height).toBeGreaterThanOrEqual(44);
    expect(box!.width).toBeGreaterThanOrEqual(44);
  }
  await expect(page.locator(".choice-context")).toContainText(
    /Demo workspace · Expense · \d+ active categories · \d+ active payment methods/,
  );
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth > innerWidth,
    ),
  ).toBe(false);
});

test("a saved payment draft releases update protection without storing draft values", async ({
  page,
}) => {
  await waitingWorker(page);
  await enter(page);
  await page
    .getByRole("button", { name: "Configuration", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Add payment method", exact: true })
    .click();
  await page
    .getByLabel("Payment method name", { exact: true })
    .fill("Guarded custom method");
  await expect(
    page.locator('form[data-protect-draft][data-unsaved-draft="true"]'),
  ).toBeVisible();
  const paymentScreen = page.locator("[data-entry-screen]");
  await expect(paymentScreen).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  // The normal editor makes the background workspace inert; do not activate through it.
  expect(await page.evaluate(() => (window as any).__updateSent || 0)).toBe(0);
  await paymentScreen
    .getByRole("button", { name: "Add method", exact: true })
    .click();
  await expect(paymentScreen).toHaveCount(0);
  await expect(
    page.getByText("Guarded custom method", { exact: true }),
  ).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.getByRole("button", { name: "Update app", exact: true }).click();
  expect(await page.evaluate(() => (window as any).__updateSent)).toBe(1);
});

test("a controller change never reloads a draft edited after update activation", async ({
  page,
}) => {
  await waitingWorker(page);
  await enter(page);
  await page.getByRole("button", { name: "Update app", exact: true }).click();
  await page
    .getByRole("button", { name: "Add transaction", exact: true })
    .click();
  await page
    .getByLabel("Description", { exact: true })
    .fill("Controller race draft");
  await page.evaluate(() =>
    (window as any).__workerEvents.dispatchEvent(new Event("controllerchange")),
  );
  await expect(
    page.getByText(/Save or cancel your edited form before updating/),
  ).toBeVisible();
  await expect(page.getByLabel("Description", { exact: true })).toHaveValue(
    "Controller race draft",
  );
  expect(await page.evaluate(() => (window as any).__updateSent)).toBe(1);
});
