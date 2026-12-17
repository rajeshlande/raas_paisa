import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { mkdir } from "node:fs/promises";
import { historyFixture, valuation, TODAY } from "./wealth-history-fixture";
import { WEALTH_KEY } from "../lib/wealth";
const immutableKeys = [
  "raas_paisa_demo_transactions_v1",
  "raas_paisa_demo_configuration_v1",
  "raas_paisa_demo_budgets_v1",
  "raas_paisa_demo_budgets_v2",
  "raas_paisa_demo_workspace_v2",
  "raas_paisa_demo_data_manifest_v1",
];
const snapshot = (page: Page) =>
  page.evaluate(
    (keys) => Object.fromEntries(keys.map((k) => [k, localStorage.getItem(k)])),
    immutableKeys,
  );
async function open(
  page: Page,
  hash = "#net-worth/history",
  fixture = historyFixture(),
) {
  await page.clock.setFixedTime(new Date(`${TODAY}T12:00:00Z`));
  await page.addInitScript(
    ({ key, store }) => {
      sessionStorage.setItem(
        "raas_paisa_demo_session",
        JSON.stringify({
          name: "History Tester",
          email: "history@example.test",
        }),
      );
      if (!localStorage.getItem(key))
        localStorage.setItem(key, JSON.stringify(store));
    },
    { key: WEALTH_KEY, store: fixture.store },
  );
  await page.goto(`/dashboard${hash}`);
  await expect(page.locator("[data-wealth-screen]")).toBeVisible();
  await expect(page.getByText("Loading net worth…")).toHaveCount(0);
  return fixture;
}
const saved = (page: Page) =>
  page.evaluate((key) => JSON.parse(localStorage.getItem(key)!), WEALTH_KEY);
async function view(page: Page, date = "2026-11-30") {
  await page.getByLabel("As-of date", { exact: true }).fill(date);
  await page.getByLabel("Trend end month", { exact: true }).fill("2026-11");
  await page.getByLabel("Trend range", { exact: true }).selectOption("3");
  await page.getByRole("button", { name: "View history", exact: true }).click();
  await expect(
    page.getByRole("heading", {
      name: `As of ${date === "2026-11-30" ? "30 Nov 2026" : ""}`,
      exact: true,
    }),
  ).toBeVisible();
}
test("P6 entry navigation, read-only as-of/table reconciliation and finance snapshots unchanged", async ({
  page,
}) => {
  await open(page, "#net-worth");
  const before = await snapshot(page),
    wealth = await saved(page);
  await page
    .getByRole("button", { name: "History & month-end trends" })
    .click();
  await view(page);
  await expect(
    page.getByRole("heading", {
      name: "As-of totals & month-end trends",
      exact: true,
    }),
  ).toBeFocused();
  await expect(page.getByLabel("Historical net-worth totals")).toContainText(
    "₹2,000.06",
  );
  const table = page.getByRole("table");
  await expect(
    table.getByRole("row").filter({ hasText: "September" }),
  ).toContainText("₹700.01");
  await expect(
    table.getByRole("row").filter({ hasText: "October" }),
  ).toContainText("₹1,000.02");
  await expect(
    table.getByRole("row").filter({ hasText: "November" }),
  ).toContainText("Complete");
  expect(await snapshot(page)).toEqual(before);
  expect(await saved(page)).toEqual(wealth);
  await page
    .getByRole("button", { name: "Back to net worth", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Your net worth." }),
  ).toBeVisible();
});
test("P6 deep links preserve unknown, known-only and stale historical labels", async ({
  page,
}) => {
  await open(page, "#net-worth/history?asOf=2026-08-31&end=2026-11&months=3");
  await expect(page.getByLabel("Historical net-worth totals")).toContainText(
    "Unknown",
  );
  await expect(
    page.getByLabel("Historical net-worth totals"),
  ).not.toContainText("₹0");
  await expect(
    page.getByLabel("As-of item balances").getByRole("article"),
  ).toHaveCount(3);
  await page.evaluate(() => {
    location.hash = "#net-worth/history?asOf=2026-10-07&end=2026-11&months=3";
  });
  await expect(page.getByLabel("Historical net-worth totals")).toContainText(
    "known balances",
  );
  await expect(
    page.getByRole("status").filter({ hasText: "Incomplete:" }),
  ).toContainText("2 stale");
  await expect(
    page.getByRole("article", { name: "Bank historical balance" }),
  ).toContainText("36 calendar days old");
});
test("P6 older valuation correction prefills selected date, appends revision, retains newer total and back focus", async ({
  page,
}) => {
  const f = await open(page, "#net-worth");
  await page
    .getByRole("button", { name: "View valuation history for Bank" })
    .click();
  const before = await snapshot(page);
  await page
    .getByRole("button", { name: "Correct valuation on 01 Sept 2026 for Bank" })
    .click();
  await expect(page.getByLabel("Valuation date", { exact: true })).toHaveValue(
    "2026-09-01",
  );
  await expect(page.getByLabel("Balance (INR)", { exact: true })).toHaveValue(
    "1200.02",
  );
  await page.getByLabel("Balance (INR)", { exact: true }).fill("1300.05");
  await page.getByRole("button", { name: "Save changes", exact: true }).click();
  await expect(
    page.getByRole("button", {
      name: "Correct valuation on 01 Sept 2026 for Bank",
    }),
  ).toBeFocused();
  await expect(page.getByLabel("Valuation revisions")).toContainText(
    "₹1,300.05",
  );
  const store = await saved(page);
  expect(store.observations.length).toBe(f.store.observations.length + 1);
  expect(store.observations.at(-1)).toMatchObject({
    valuationDate: "2026-09-01",
    revision: 3,
    amountPaise: 130005,
  });
  expect(await snapshot(page)).toEqual(before);
  await page
    .getByRole("button", { name: "Back to net worth", exact: true })
    .click();
  await expect(page.getByLabel("Current net-worth totals")).toContainText(
    "₹2,000.06",
  );
});
test("P6 closed item has immutable closing zero and allows only earlier correction", async ({
  page,
}) => {
  const f = historyFixture();
  await open(page, `#net-worth/items/${f.card}/history`, f);
  await expect(
    page.getByRole("button", {
      name: "Correct valuation on 30 Nov 2026 for Card",
    }),
  ).toBeDisabled();
  await expect(
    page.getByText("Closing zero (read-only)", { exact: false }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Correct valuation on 01 Sept 2026 for Card" })
    .click();
  await page.getByLabel("Balance (INR)", { exact: true }).fill("900.01");
  await page.getByRole("button", { name: "Save changes", exact: true }).click();
  expect(
    (await saved(page)).items.find((i: { id: string }) => i.id === f.card)
      .closedOn,
  ).toBe("2026-11-30");
  await page.getByRole("button", { name: "As-of totals & trends" }).click();
  await view(page);
  await expect(page.getByLabel("Historical net-worth totals")).toContainText(
    "₹2,000.06",
  );
});
test("P6 revision history pagination and page-size changes retain all entries", async ({
  page,
}) => {
  const f = historyFixture();
  for (let i = 0; i < 30; i++)
    f.store = valuation(f.store, f.bank, "2026-09-01", String(2000 + i));
  await open(page, `#net-worth/items/${f.bank}/history`, f);
  await expect(
    page.getByLabel("Valuation revisions").getByRole("listitem"),
  ).toHaveCount(25);
  await page.getByRole("button", { name: "Next revisions" }).click();
  await expect(
    page.getByRole("status").filter({ hasText: "Page 2 of 2" }),
  ).toBeVisible();
  await expect(
    page.getByLabel("Valuation revisions").getByRole("listitem"),
  ).toHaveCount(9);
  await page.getByLabel("Revisions per page").selectOption("50");
  await expect(
    page.getByLabel("Valuation revisions").getByRole("listitem"),
  ).toHaveCount(34);
  await expect(
    page.getByRole("button", { name: "Next revisions" }),
  ).toBeDisabled();
  await page.goBack();
  await expect(
    page.getByRole("status").filter({ hasText: "Page 2 of 2" }),
  ).toBeVisible();
});
for (const query of [
  "asOf=2026-12-08",
  "asOf=2026-02-29",
  "end=2026-12",
  "asOf=2026-11-30&asOf=2026-10-31",
  "months=99",
  "surprise=1",
]) {
  test(`P6 invalid history link safely reports ${query}`, async ({ page }) => {
    await open(page, `#net-worth/history?${query}`);
    await expect(
      page.locator("[data-wealth-screen]").getByRole("alert"),
    ).toBeVisible();
    await expect(page.getByLabel("Historical net-worth totals")).toHaveCount(0);
    await page.getByRole("button", { name: "Reset history view" }).click();
    await expect(page.getByLabel("Historical net-worth totals")).toBeVisible();
  });
}
test("P6 form rejects future snapshot/current-month trend without navigation or losing input", async ({
  page,
}) => {
  await open(page);
  await page.getByLabel("As-of date", { exact: true }).fill("2026-12-08");
  await page.getByRole("button", { name: "View history", exact: true }).click();
  await expect(
    page.locator("[data-wealth-screen]").getByRole("alert"),
  ).toContainText("future");
  await expect(page.getByLabel("As-of date", { exact: true })).toHaveValue(
    "2026-12-08",
  );
  await page.getByLabel("As-of date", { exact: true }).fill("2026-11-30");
  await page.getByLabel("Trend end month", { exact: true }).fill("2026-12");
  await page.getByRole("button", { name: "View history", exact: true }).click();
  await expect(
    page.locator("[data-wealth-screen]").getByRole("alert"),
  ).toContainText("completed months");
});
test("P6 correction quota failure preserves exact draft and both stored histories", async ({
  page,
}) => {
  const f = historyFixture();
  await open(page, `#net-worth/items/${f.bank}/history`, f);
  const before = await saved(page),
    finance = await snapshot(page);
  await page
    .getByRole("button", { name: "Correct valuation on 01 Sept 2026 for Bank" })
    .click();
  await page.getByLabel("Balance (INR)", { exact: true }).fill("3333.33");
  await page.evaluate((key) => {
    const original = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) {
      if (k === key) throw new DOMException("Full", "QuotaExceededError");
      return original.call(this, k, v);
    };
  }, WEALTH_KEY);
  await page.getByRole("button", { name: "Save changes", exact: true }).click();
  await expect(
    page
      .locator("[data-wealth-screen]")
      .getByRole("alert")
      .filter({ hasText: "storage is full" }),
  ).toBeVisible();
  await expect(page.getByLabel("Balance (INR)", { exact: true })).toHaveValue(
    "3333.33",
  );
  expect(await saved(page)).toEqual(before);
  expect(await snapshot(page)).toEqual(finance);
});
test("P6 other-tab correction conflicts preserve draft; explicit reload stays on selected older date", async ({
  page,
  context,
}) => {
  const f = historyFixture();
  await open(page, `#net-worth/items/${f.bank}/history`, f);
  await page
    .getByRole("button", { name: "Correct valuation on 01 Sept 2026 for Bank" })
    .click();
  await page.getByLabel("Balance (INR)", { exact: true }).fill("3333.33");
  const other = await context.newPage();
  await other.goto("/login");
  const next = valuation(f.store, f.bank, "2026-09-01", "2222.22");
  await other.evaluate(
    ({ key, store }) => localStorage.setItem(key, JSON.stringify(store)),
    { key: WEALTH_KEY, store: next },
  );
  await expect(
    page.getByRole("status").filter({ hasText: "changed in another tab" }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Save changes", exact: true }),
  ).toBeDisabled();
  await expect(page.getByLabel("Balance (INR)", { exact: true })).toHaveValue(
    "3333.33",
  );
  expect((await saved(page)).revision).toBe(next.revision);
  await page.getByRole("button", { name: "Reload saved version" }).click();
  await expect(page.getByLabel("Valuation date", { exact: true })).toHaveValue(
    "2026-09-01",
  );
  await expect(page.getByLabel("Balance (INR)", { exact: true })).toHaveValue(
    "2222.22",
  );
  await other.close();
});
test("P6 first history entry and historical correction survive offline reload", async ({
  page,
  context,
}) => {
  const f = await open(page, "#net-worth");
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
  await context.setOffline(true);
  await page.reload();
  await page
    .getByRole("button", { name: "History & month-end trends" })
    .click();
  await view(page);
  await page
    .getByRole("button", { name: "View valuation history for Bank" })
    .click();
  await page
    .getByRole("button", { name: "Correct valuation on 01 Sept 2026 for Bank" })
    .click();
  await page.getByLabel("Balance (INR)", { exact: true }).fill("1234.56");
  await page.getByRole("button", { name: "Save changes", exact: true }).click();
  await expect(page.getByLabel("Valuation revisions")).toContainText(
    "₹1,234.56",
  );
  await page.reload();
  await expect(page.getByLabel("Valuation revisions")).toContainText(
    "₹1,234.56",
  );
  expect((await saved(page)).observations.length).toBe(
    f.store.observations.length + 1,
  );
  await context.setOffline(false);
});
for (const width of [320, 390, 768, 1440])
  for (const theme of ["light", "dark"] as const)
    test(`P6 history/trend/revisions responsive accessible ${width} ${theme}`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 1000 });
      await page.emulateMedia({ colorScheme: theme });
      const f = await open(
        page,
        "#net-worth/history?asOf=2026-11-30&end=2026-11&months=3",
      );
      await expect(page.getByRole("table")).toBeVisible();
      async function scan(name: string) {
        expect(
          await page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
        ).toBe(true);
        expect(
          (
            await new AxeBuilder({ page })
              .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
              .analyze()
          ).violations,
        ).toEqual([]);
        await mkdir("reports/p6", { recursive: true });
        await page.screenshot({
          path: `reports/p6/${name}-${width}-${theme}.png`,
          fullPage: true,
        });
      }
      await scan("trends");
      await page
        .getByRole("button", { name: "View valuation history for Bank" })
        .click();
      await expect(
        page.getByRole("heading", { name: "Bank — valuation history" }),
      ).toBeFocused();
      await scan("revisions");
      await page
        .getByRole("button", {
          name: "Correct valuation on 01 Sept 2026 for Bank",
        })
        .click();
      await expect(
        page.getByLabel("Balance (INR)", { exact: true }),
      ).toBeFocused();
      await scan("correction");
      await page.getByRole("button", { name: "Cancel", exact: true }).click();
      await expect(
        page.getByRole("button", {
          name: "Correct valuation on 01 Sept 2026 for Bank",
        }),
      ).toBeFocused();
      expect((await saved(page)).revision).toBe(f.store.revision);
    });

test("P6 month-end row opens matching snapshot and browser Back restores prior selection", async ({
  page,
}) => {
  await open(page, "#net-worth/history?asOf=2026-11-30&end=2026-11&months=3");
  await page.getByRole("button", { name: "View as of 30 Sept 2026" }).click();
  await expect(page.getByLabel("As-of date", { exact: true })).toHaveValue(
    "2026-09-30",
  );
  await expect(page.getByLabel("Historical net-worth totals")).toContainText(
    "₹700.01",
  );
  await expect(page.getByLabel("Historical net-worth totals")).toContainText(
    "known balances",
  );
  await page.goBack();
  await expect(page.getByLabel("As-of date", { exact: true })).toHaveValue(
    "2026-11-30",
  );
  await expect(page.getByLabel("Historical net-worth totals")).toContainText(
    "₹2,000.06",
  );
});
test("P6 out-of-range revision page gives explicit recovery without dropping history", async ({
  page,
}) => {
  const f = historyFixture();
  await open(page, `#net-worth/items/${f.bank}/history?page=99`, f);
  await expect(
    page.locator("[data-wealth-history]").getByRole("alert"),
  ).toContainText("out of range");
  await page.getByRole("button", { name: "Open first history page" }).click();
  await expect(
    page.getByLabel("Valuation revisions").getByRole("listitem"),
  ).toHaveCount(4);
});
