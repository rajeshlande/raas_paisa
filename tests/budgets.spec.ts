import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
const KEY = "raas_paisa_demo_budgets_v1";
async function open(page: Page, path = "#budgets/2026-12") {
  await page.addInitScript(() =>
    sessionStorage.setItem(
      "raas_paisa_demo_session",
      JSON.stringify({ name: "Budget Tester", email: "budget@example.test" }),
    ),
  );
  await page.goto(`/dashboard${path}`);
  await expect(page.locator("[data-budget-screen]")).toBeVisible();
  await expect(page.getByText("Loading monthly budget…")).toHaveCount(0);
}
const rawData = (page: Page) =>
  page.evaluate(() => ({
    transactions: localStorage.getItem("raas_paisa_demo_transactions_v1"),
    configuration: localStorage.getItem("raas_paisa_demo_configuration_v1"),
  }));
const edit = (page: Page) =>
  page.getByRole("button", { name: "Edit budget", exact: true }).click();
const save = (page: Page) =>
  page.getByRole("button", { name: "Save budget", exact: true }).click();

test("B01/B04 create/edit/cancel/delete budgets without changing transactions or configuration", async ({
  page,
}) => {
  await open(page);
  const before = await rawData(page);
  await expect(
    page.getByRole("heading", { name: "No budget set", exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Create budget", exact: true })
    .click();
  await expect(page.getByLabel("Monthly limit (INR)")).toBeFocused();
  await page.getByLabel("Monthly limit (INR)").fill("30000.01");
  await save(page);
  await expect(page).toHaveURL(/#budgets\/2026-12$/);
  await expect(page.locator(".budget-stats")).toContainText("₹30,000.01");
  await expect
    .poll(() =>
      page.evaluate(
        (key) => JSON.parse(localStorage.getItem(key)!).budgets[0].revision,
        KEY,
      ),
    )
    .toBe(1);
  await edit(page);
  await page.getByLabel("Monthly limit (INR)").fill("1,000");
  await save(page);
  await expect(
    page.getByRole("alert").filter({ hasText: "without commas" }),
  ).toBeVisible();
  await page.getByLabel("Monthly limit (INR)").fill("40000.02");
  await save(page);
  await expect(page.locator(".budget-stats")).toContainText("₹40,000.02");
  await expect(page.getByText(/Revision 2/)).toBeVisible();
  await edit(page);
  await page.getByLabel("Monthly limit (INR)").fill("50000");
  await page.getByRole("button", { name: "Cancel", exact: true }).click();
  await expect(page.locator(".budget-stats")).toContainText("₹40,000.02");
  await edit(page);
  await page
    .getByRole("button", { name: "Delete budget", exact: true })
    .click();
  await page.getByRole("button", { name: "Keep budget", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Confirm delete budget" }),
  ).toHaveCount(0);
  await page
    .getByRole("button", { name: "Delete budget", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Confirm delete budget", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "No budget set", exact: true }),
  ).toBeVisible();
  expect(await rawData(page)).toEqual(before);
});

test("B03/B02 totals cover >25 expenses, ignore income/other months, and show 80/100/over warnings", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const expense = {
      title: "Test expense",
      type: "expense",
      amount: 10000,
      date: "2026-12-31",
      category: "Shopping",
      method: "Card",
      note: "",
    };
    if (!localStorage.getItem("raas_paisa_demo_transactions_v1"))
      localStorage.setItem(
        "raas_paisa_demo_transactions_v1",
        JSON.stringify([
          ...Array.from({ length: 40 }, (_, i) => ({
            ...expense,
            id: `expense-${i}`,
          })),
          { ...expense, id: "income", type: "income", amount: 1000000 },
          { ...expense, id: "outside", date: "2027-01-01", amount: 999999 },
        ]),
      );
  });
  await open(page);
  const before = await rawData(page);
  await expect(page.locator(".budget-stats")).toContainText("₹4,000.00");
  await page
    .getByRole("button", { name: "Create budget", exact: true })
    .click();
  await page.getByLabel("Monthly limit (INR)").fill("5000");
  await save(page);
  await expect(
    page.getByRole("heading", { name: "Nearing limit", exact: true }),
  ).toBeVisible();
  await edit(page);
  await page.getByLabel("Monthly limit (INR)").fill("4000");
  await save(page);
  await expect(
    page.getByRole("heading", { name: "Fully used", exact: true }),
  ).toBeVisible();
  await edit(page);
  await page.getByLabel("Monthly limit (INR)").fill("3999.99");
  await save(page);
  await expect(
    page.getByRole("heading", { name: "Over budget", exact: true }),
  ).toBeVisible();
  await expect(page.locator(".budget-stats")).toContainText("-₹0.01");
  expect(await rawData(page)).toEqual(before);
});

test("B04 past create/edit/delete require fresh explicit confirmation", async ({
  page,
}) => {
  await open(page, "#budgets/2026-11");
  await page
    .getByRole("button", { name: "Create budget", exact: true })
    .click();
  await page.getByLabel("Monthly limit (INR)").fill("10000");
  await expect(
    page.getByRole("button", { name: "Save budget", exact: true }),
  ).toBeDisabled();
  await page.getByLabel("I confirm this past-month change.").check();
  await page.getByLabel("Monthly limit (INR)").fill("10000.01");
  await expect(
    page.getByLabel("I confirm this past-month change."),
  ).not.toBeChecked();
  await page.getByLabel("I confirm this past-month change.").check();
  await save(page);
  await edit(page);
  await expect(
    page.getByLabel("I confirm this past-month change."),
  ).not.toBeChecked();
  await page
    .getByRole("button", { name: "Delete budget", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Confirm delete budget" }),
  ).toBeDisabled();
  await page.getByLabel("I confirm this past-month change.").check();
  await page.getByRole("button", { name: "Confirm delete budget" }).click();
  await expect(
    page.getByRole("heading", { name: "No budget set", exact: true }),
  ).toBeVisible();
});

test("B05 quota failure retains form amount and does not alter financial keys", async ({
  page,
}) => {
  await open(page);
  const before = await rawData(page);
  await page
    .getByRole("button", { name: "Create budget", exact: true })
    .click();
  await page.getByLabel("Monthly limit (INR)").fill("1234.56");
  await page.evaluate((key) => {
    const set = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) {
      if (k === key) throw new DOMException("Full", "QuotaExceededError");
      return set.call(this, k, v);
    };
  }, KEY);
  await save(page);
  await expect(
    page.getByRole("alert").filter({ hasText: "storage is full" }),
  ).toBeVisible();
  await expect(page.getByLabel("Monthly limit (INR)")).toHaveValue("1234.56");
  expect(await rawData(page)).toEqual(before);
  expect(
    await page.evaluate((key) => localStorage.getItem(key), KEY),
  ).toBeNull();
});

test("B05 two tabs cannot silently overwrite a saved revision; unsaved input survives", async ({
  page,
  context,
}) => {
  await open(page);
  await page
    .getByRole("button", { name: "Create budget", exact: true })
    .click();
  await page.getByLabel("Monthly limit (INR)").fill("1000");
  const other = await context.newPage();
  await open(other);
  await other
    .getByRole("button", { name: "Create budget", exact: true })
    .click();
  await other.getByLabel("Monthly limit (INR)").fill("2000");
  await save(page);
  await expect(
    other.getByText("Saved budget data changed in another tab.", {
      exact: false,
    }),
  ).toBeVisible();
  await expect(other.getByLabel("Monthly limit (INR)")).toHaveValue("2000");
  await expect(
    other.getByRole("button", { name: "Save budget", exact: true }),
  ).toBeDisabled();
  await other
    .getByRole("button", { name: "Reload saved version", exact: true })
    .click();
  await expect(other.getByLabel("Monthly limit (INR)")).toHaveValue("1000.00");
  await other.getByLabel("Monthly limit (INR)").fill("2000");
  await save(other);
  await expect
    .poll(() =>
      other.evaluate(
        (key) => JSON.parse(localStorage.getItem(key)!).budgets[0].limitPaise,
        KEY,
      ),
    )
    .toBe(200000);
});

test("B01 corrupt budgets and failed spending never become sample budgets or zero spending", async ({
  page,
}) => {
  await page.addInitScript((key) => {
    localStorage.setItem(key, "broken");
    localStorage.setItem("raas_paisa_demo_transactions_v1", "broken");
  }, KEY);
  await open(page);
  await expect(page.locator(".budget-stats")).toContainText("Unavailable");
  await expect(
    page.getByRole("button", { name: "Create budget", exact: true }),
  ).toHaveCount(0);
  expect(await page.evaluate((key) => localStorage.getItem(key), KEY)).toBe(
    "broken",
  );
  await page.evaluate((key) => localStorage.removeItem(key), KEY);
  await page.getByRole("button", { name: "Try loading budgets again" }).click();
  await expect(
    page.getByText("Spending could not be loaded.", { exact: false }),
  ).toBeVisible();
  await expect(page.locator(".budget-stats")).toContainText("Unavailable");
});

test("B05 unavailable Web Locks keeps new module read-only", async ({
  page,
}) => {
  await page.addInitScript(() =>
    Object.defineProperty(navigator, "locks", { value: undefined }),
  );
  await open(page);
  await expect(
    page.getByText("Read-only: budget editing requires", { exact: false }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Create budget", exact: true }),
  ).toBeDisabled();
  expect(
    await page.evaluate((key) => localStorage.getItem(key), KEY),
  ).toBeNull();
});

test("B06 hash navigation/back, independent month selection, four mobile tabs", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() =>
    sessionStorage.setItem(
      "raas_paisa_demo_session",
      JSON.stringify({ name: "Tester", email: "test@example.test" }),
    ),
  );
  await page.goto("/dashboard");
  await page
    .getByRole("button", { name: "Plan your monthly budget", exact: false })
    .click();
  await expect(page).toHaveURL(/#budgets\/2026-12$/);
  await expect(
    page
      .getByRole("navigation", { name: "Mobile workspace navigation" })
      .getByRole("button"),
  ).toHaveCount(4);
  await page.getByLabel("Budget month", { exact: true }).fill("2027-01");
  await expect(
    page.getByRole("heading", { name: "January 2027", exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Create budget", exact: true })
    .click();
  await page.getByLabel("Monthly limit (INR)").fill("500");
  await page.goBack();
  await expect(
    page.getByRole("heading", { name: "No budget set", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Create budget", exact: true }),
  ).toBeFocused();
  expect(
    await page.evaluate((key) => localStorage.getItem(key), KEY),
  ).toBeNull();
  await page
    .getByRole("button", { name: "Open navigation", exact: true })
    .click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Budgets", exact: true })
    .click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

for (const width of [320, 390, 768, 1440])
  for (const theme of ["light", "dark"] as const)
    test(`B06 keyboard/responsive/accessibility ${width}px ${theme}`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 950 });
      await page.emulateMedia({ colorScheme: theme });
      await open(page);
      await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
      let scan = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
        .analyze();
      expect(scan.violations).toEqual([]);
      await page
        .getByRole("button", { name: "Create budget", exact: true })
        .click();
      await expect(page.getByLabel("Monthly limit (INR)")).toBeFocused();
      await page.keyboard.type("15000");
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
      scan = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
        .analyze();
      expect(scan.violations).toEqual([]);
      await save(page);
      await expect(
        page.locator(".budget-progress[aria-labelledby=budget-status-heading]"),
      ).toBeVisible();
      // Audit the saved state after the notification's entrance transition,
      // without excluding toasts or contrast rules from the scan.
      for (const toast of await page.locator("[data-sonner-toast]").all())
        await expect(toast).toHaveCSS("opacity", "1");
      scan = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
        .analyze();
      expect(scan.violations).toEqual([]);
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
      await edit(page);
      await page
        .getByRole("button", { name: "Delete budget", exact: true })
        .click();
      scan = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
        .analyze();
      expect(scan.violations).toEqual([]);
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
    });

test("B06 new lazy budget screen works after offline shell reload, with persisted values", async ({
  page,
  context,
}) => {
  await page.goto("/login");
  await page
    .getByRole("button", { name: "Explore the demo", exact: true })
    .click();
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
    if (!navigator.serviceWorker.controller)
      await new Promise<void>((resolve) =>
        navigator.serviceWorker.addEventListener(
          "controllerchange",
          () => resolve(),
          { once: true },
        ),
      );
  });
  // Do not visit budgets until offline; its lazy chunk must already be precached.
  await context.setOffline(true);
  await page.reload();
  await page
    .getByRole("button", { name: "Plan your monthly budget", exact: false })
    .click();
  await page
    .getByRole("button", { name: "Create budget", exact: true })
    .click();
  await page.getByLabel("Monthly limit (INR)").fill("8765.43");
  await save(page);
  await expect(page.locator(".budget-stats")).toContainText("₹8,765.43");
  await page.reload();
  await expect(page.locator(".budget-stats")).toContainText("₹8,765.43");
  await context.setOffline(false);
});

test("B05 stale writers are rejected even when storage notifications are missed", async ({
  page,
  context,
}) => {
  await open(page);
  await page
    .getByRole("button", { name: "Create budget", exact: true })
    .click();
  await page.getByLabel("Monthly limit (INR)").fill("1111");
  const other = await context.newPage();
  await other.addInitScript(() => {
    addEventListener("storage", (e) => e.stopImmediatePropagation(), true);
    addEventListener("focus", (e) => e.stopImmediatePropagation(), true);
  });
  await open(other);
  await other
    .getByRole("button", { name: "Create budget", exact: true })
    .click();
  await other.getByLabel("Monthly limit (INR)").fill("2222");
  await save(page);
  await expect(page.locator(".budget-stats")).toContainText("₹1,111.00");
  await save(other);
  await expect(
    other.getByRole("alert").filter({ hasText: "changed in another tab" }),
  ).toBeVisible();
  await expect(other.getByLabel("Monthly limit (INR)")).toHaveValue("2222");
  expect(
    await other.evaluate(
      (key) => JSON.parse(localStorage.getItem(key)!).budgets[0].limitPaise,
      KEY,
    ),
  ).toBe(111100);
});

test("B05 queued Web Lock save guards browser Back and commits one envelope", async ({
  page,
}) => {
  await open(page);
  await page
    .getByRole("button", { name: "Create budget", exact: true })
    .click();
  await page.getByLabel("Monthly limit (INR)").fill("3333");
  await page.evaluate(() => {
    const win = window as typeof window & { releaseBudgetLock?: () => void };
    void navigator.locks.request(
      "raas_paisa_demo_finance_write",
      () =>
        new Promise<void>((resolve) => {
          win.releaseBudgetLock = resolve;
        }),
    );
  });
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          !!(window as typeof window & { releaseBudgetLock?: () => void })
            .releaseBudgetLock,
      ),
    )
    .toBe(true);
  await save(page);
  await expect(
    page.getByRole("button", { name: "Saving…", exact: true }),
  ).toBeDisabled();
  await page.evaluate(() => history.back());
  await expect(page).toHaveURL(/#budgets\/2026-12\/edit$/);
  await page.evaluate(() =>
    (
      window as typeof window & { releaseBudgetLock?: () => void }
    ).releaseBudgetLock?.(),
  );
  await expect(page.locator(".budget-stats")).toContainText("₹3,333.00");
  expect(
    await page.evaluate(
      (key) => JSON.parse(localStorage.getItem(key)!).revision,
      KEY,
    ),
  ).toBe(1);
});

test("B06 overspending does not block adding an expense and spending updates on return", async ({
  page,
}) => {
  await open(page);
  await page
    .getByRole("button", { name: "Create budget", exact: true })
    .click();
  await page.getByLabel("Monthly limit (INR)").fill("0.01");
  await save(page);
  await expect(
    page.getByRole("heading", { name: "Over budget", exact: true }),
  ).toBeVisible();
  const spentBefore = await page
    .locator(".budget-stats .card")
    .nth(1)
    .locator("strong")
    .textContent();
  await page.getByRole("button", { name: "Overview", exact: true }).click();
  await page
    .getByRole("button", { name: "Add transaction", exact: true })
    .click();
  const screen = page.locator("[data-transaction-screen]");
  await screen
    .getByLabel("Description", { exact: true })
    .fill("Budget does not block me");
  await screen.getByLabel("Amount (INR)").fill("123.45");
  await screen.getByLabel("Date", { exact: true }).fill("2026-12-07");
  await screen
    .getByRole("button", { name: "Add transaction", exact: true })
    .click();
  await expect(screen).toHaveCount(0);
  await page.getByRole("button", { name: "Budgets", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Over budget", exact: true }),
  ).toBeVisible();
  await expect(
    page.locator(".budget-stats .card").nth(1).locator("strong"),
  ).not.toHaveText(spentBefore!);
  expect(
    await page.evaluate(
      (key) => JSON.parse(localStorage.getItem(key)!).budgets[0].limitPaise,
      KEY,
    ),
  ).toBe(1);
});
