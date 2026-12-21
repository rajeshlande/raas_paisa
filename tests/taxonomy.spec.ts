import { changeAccountParent } from "../lib/taxonomy";
import {
  seedTaxonomy,
  fixtureChild,
  mutateTaxonomyFixture,
} from "./fixtures/taxonomy-workspace";
import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
const KEY = "raas_paisa_demo_workspace_v2";
async function enter(page: Page) {
  await page.goto("/login");
  await page
    .getByRole("button", { name: "Explore the demo", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Configuration", exact: true })
    .click();
}
async function enable(page: Page) {
  await seedTaxonomy(page);
}
async function addChild(
  page: Page,
  name = "Groceries",
  parent = "Food & drinks",
) {
  await fixtureChild(page, parent, {
    action: "add",
    id: crypto.randomUUID(),
    name,
  });
}
async function choose(page: Page, label: string, name: string) {
  await page.getByRole("combobox", { name: label, exact: true }).fill(name);
  await page.getByRole("option", { name, exact: true }).click();
}
async function create(page: Page, title = "Market run", child = true) {
  await page.getByRole("button", { name: "Overview", exact: true }).click();
  await page
    .getByRole("button", { name: "Add transaction", exact: true })
    .click();
  await page.getByLabel("Description", { exact: true }).fill(title);
  await page.getByLabel("Amount (INR)", { exact: true }).fill("123.45");
  if (child) await choose(page, "Subcategory (optional)", "Groceries");
  await page
    .getByRole("button", { name: "Add transaction", exact: true })
    .click();
  await expect(page.locator("[data-transaction-screen]")).toHaveCount(0);
}
async function workspace(page: Page) {
  return page.evaluate((key) => JSON.parse(localStorage.getItem(key)!), KEY);
}
async function editCreated(page: Page) {
  await page.getByRole("button", { name: "Transactions", exact: true }).click();
  const row = page.locator("tbody tr").filter({ hasText: "Market run" });
  await row.getByRole("button", { name: /View details/ }).click();
  await page
    .getByRole("button", { name: "Edit transaction", exact: true })
    .click();
  await expect(page.locator("[data-transaction-screen]")).toBeVisible();
}
test("payment-only configuration never upgrades or erases retained taxonomy automatically", async ({
  page,
}) => {
  await enter(page);
  expect(
    await page.evaluate((key) => localStorage.getItem(key), KEY),
  ).toBeNull();
  await expect(
    page.getByRole("button", {
      name: "Preview subcategory upgrade",
      exact: true,
    }),
  ).toHaveCount(0);
  await enable(page);
  const before = await workspace(page);
  await page.reload();
  expect((await workspace(page)).configuration).toEqual(before.configuration);
});
test("children are searchable and optional; type/parent switching clears them", async ({
  page,
}) => {
  await enter(page);
  await enable(page);
  await addChild(page);
  await page.getByRole("button", { name: "Overview", exact: true }).click();
  await page
    .getByRole("button", { name: "Add transaction", exact: true })
    .click();
  await choose(page, "Subcategory (optional)", "Groceries");
  await choose(page, "Category", "Transport");
  await expect(
    page.getByRole("combobox", { name: "Subcategory (optional)", exact: true }),
  ).toHaveValue("No subcategory");
  await expect(page.getByText(/No active children here/)).toBeVisible();
  await choose(page, "Category", "Food & drinks");
  await choose(page, "Subcategory (optional)", "Groceries");
  await page.getByRole("button", { name: "Income", exact: true }).click();
  await expect(
    page.getByRole("combobox", { name: "Subcategory (optional)", exact: true }),
  ).toHaveCount(0);
  await page
    .getByLabel("Description", { exact: true })
    .fill("Income without child");
  await page.getByLabel("Amount (INR)", { exact: true }).fill("42.01");
  await page
    .getByRole("button", { name: "Add transaction", exact: true })
    .click();
  await expect(page.locator("[data-transaction-screen]")).toHaveCount(0);
  const t = (await workspace(page)).transactions.find(
    (t: { title: string }) => t.title === "Income without child",
  );
  expect([t.categoryId, t.subcategoryId, t.subcategoryLabel]).toEqual([
    null,
    null,
    null,
  ]);
});
test("recorded child labels survive rename/archive and legacy default CSV stays seven columns", async ({
  page,
}) => {
  await enter(page);
  await enable(page);
  await addChild(page);
  await create(page);
  await page
    .getByRole("button", { name: "Configuration", exact: true })
    .click();
  const child = (
    await workspace(page)
  ).configuration.data.expense.categories[0].subcategories.find(
    (entry: any) => entry.name === "Groceries",
  );
  await fixtureChild(page, "Food & drinks", {
    action: "rename",
    id: child.id,
    name: "Market",
  });
  await fixtureChild(page, "Food & drinks", {
    action: "archive",
    id: child.id,
  });
  await editCreated(page);
  await expect(
    page.getByRole("combobox", { name: "Subcategory (optional)", exact: true }),
  ).toHaveValue("Groceries");
  await page
    .getByLabel("A little note", { exact: false })
    .fill("Retained snapshot");
  await page.getByRole("button", { name: "Save changes", exact: true }).click();
  await expect(page.locator("[data-transaction-screen]")).toHaveCount(0);
  expect(
    (await workspace(page)).transactions.find(
      (t: { title: string }) => t.title === "Market run",
    ).subcategoryLabel,
  ).toBe("Groceries");
  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export CSV", exact: true }).click();
  const download = await downloadPromise;
  const fs = await import("node:fs/promises");
  const csv = await fs.readFile((await download.path())!, "utf8");
  expect(csv.split("\r\n")[0]).toBe(
    "\uFEFFDate,Description,Type,Category,Amount (INR),Method,Note",
  );
  await page.getByRole("button", { name: "Filters", exact: true }).click();
  const extended = page.waitForEvent("download");
  await page
    .getByRole("button", { name: "Export CSV with subcategories", exact: true })
    .click();
  const d = await extended;
  const text = await fs.readFile((await d.path())!, "utf8");
  expect(text).toContain("Category,Subcategory,Amount (INR)");
  expect(text).toContain('"Food & drinks","Groceries"');
});
test("activity child and No subcategory filters reconcile and details show snapshots", async ({
  page,
}) => {
  await enter(page);
  await enable(page);
  await addChild(page);
  await create(page);
  await page.getByRole("button", { name: "Transactions", exact: true }).click();
  await page.getByRole("button", { name: "Filters", exact: true }).click();
  await page
    .getByLabel("Filter by subcategory", { exact: true })
    .selectOption({ label: "Food & drinks → Groceries" });
  await expect(page.locator("tbody tr")).toHaveCount(1);
  await page.locator("tbody tr").getByRole("button", { name: /View/ }).click();
  await expect(page.getByRole("dialog")).toContainText("Groceries");
  await page.keyboard.press("Escape");
  await page
    .getByLabel("Filter by subcategory", { exact: true })
    .selectOption("none");
  await expect(
    page.locator("tbody tr").filter({ hasText: "Market run" }),
  ).toHaveCount(0);
  await page.getByRole("button", { name: "Insights", exact: true }).click();
  const report = page.getByRole("region", {
    name: "Subcategory spending reconciliation",
  });
  await expect(report).toBeVisible();
  await report.locator("summary").filter({ hasText: "Food & drinks" }).click();
  await expect(report).toContainText("No subcategory");
  await expect(report).toContainText("Groceries");
});
test("failed v2 save retains form input and workspace bytes", async ({
  page,
}) => {
  await enter(page);
  await enable(page);
  await addChild(page);
  await create(page);
  await editCreated(page);
  await page
    .getByLabel("Description", { exact: true })
    .fill("Do not lose this input");
  const before = await page.evaluate((k) => localStorage.getItem(k), KEY);
  await page.evaluate((k) => {
    const real = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, value) {
      if (key === k)
        throw new DOMException("Quota exceeded", "QuotaExceededError");
      return real.call(this, key, value);
    };
  }, KEY);
  await page.getByRole("button", { name: "Save changes", exact: true }).click();
  await expect(
    page.locator("[data-transaction-screen]").getByRole("alert"),
  ).toBeVisible();
  await expect(page.getByLabel("Description", { exact: true })).toHaveValue(
    "Do not lose this input",
  );
  expect(await page.evaluate((k) => localStorage.getItem(k), KEY)).toBe(before);
});
test("cross-tab revision conflict keeps unsaved input instead of overwriting", async ({
  page,
  context,
}) => {
  await enter(page);
  await enable(page);
  await addChild(page);
  await create(page);
  await editCreated(page);
  await page
    .getByLabel("Description", { exact: true })
    .fill("Stale editor input");
  const other = await context.newPage();
  await enter(other);
  await fixtureChild(other, "Food & drinks", {
    action: "add",
    id: crypto.randomUUID(),
    name: "Dining",
  });
  await page.bringToFront();
  await page.getByRole("button", { name: "Save changes", exact: true }).click();
  await expect(
    page.locator("[data-transaction-screen]").getByRole("alert"),
  ).toContainText("changed in another tab");
  await expect(page.getByLabel("Description", { exact: true })).toHaveValue(
    "Stale editor input",
  );
  expect(
    (await workspace(page)).transactions.find(
      (t: { title: string }) => t.title === "Market run",
    ),
  ).toBeTruthy();
});
test("old-tab fork blocks payment editing and preserves both raw copies", async ({
  page,
}) => {
  await enter(page);
  await enable(page);
  const before = await page.evaluate((key) => localStorage.getItem(key), KEY);
  await page.evaluate(() => {
    localStorage.setItem("raas_paisa_demo_transactions_v1", "[]");
    dispatchEvent(
      new StorageEvent("storage", { key: "raas_paisa_demo_transactions_v1" }),
    );
  });
  await expect(
    page.getByRole("button", { name: "Add payment method", exact: true }),
  ).toBeDisabled();
  expect(await page.evaluate((key) => localStorage.getItem(key), KEY)).toBe(
    before,
  );
  expect(
    await page.evaluate(() =>
      localStorage.getItem("raas_paisa_demo_transactions_v1"),
    ),
  ).toBe("[]");
});
for (const width of [320, 390, 768, 1440])
  for (const theme of ["light", "dark"] as const)
    test(`retained taxonomy remains selectable after payment-only redesign ${width} ${theme}`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.emulateMedia({ colorScheme: theme });
      await page.goto("/login");
      await page
        .getByRole("button", { name: "Explore the demo", exact: true })
        .click();
      await enable(page);
      await addChild(page, "Offline market");
      const before = (await workspace(page)).configuration.data.expense
        .categories;
      await expect(page.locator(".subcategory-manager")).toHaveCount(0);
      if (width < 701)
        await page
          .getByRole("button", { name: "Open navigation", exact: true })
          .click();
      await page.getByRole("button", { name: "Overview", exact: true }).click();
      await page
        .getByRole("button", {
          name: width < 701 ? "Quick add transaction" : "Add transaction",
          exact: true,
        })
        .click();
      await choose(page, "Subcategory (optional)", "Offline market");
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
      const axe = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
        .analyze();
      expect(axe.violations).toEqual([]);
      expect(
        (await workspace(page)).configuration.data.expense.categories,
      ).toEqual(before);
    });

test("retained custom parent IDs and child history survive payment method setup", async ({
  page,
}) => {
  await enter(page);
  await enable(page);
  await addChild(page);
  const before = (await workspace(page)).configuration.data.expense.categories;
  await page
    .getByRole("button", { name: "Review 21-method setup", exact: true })
    .click();
  await page.getByRole("button", { name: /^Add \d+ missing methods$/ }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  expect((await workspace(page)).configuration.data.expense.categories).toEqual(
    before,
  );
});
test("v2 spending feeds overall budgets and leaves manual wealth independent", async ({
  page,
}) => {
  await enter(page);
  await enable(page);
  await addChild(page);
  await create(page);
  const before = await page.evaluate((k) => localStorage.getItem(k), KEY);
  await page.getByRole("button", { name: "Budgets", exact: true }).click();
  await page
    .getByRole("button", { name: "Create budget", exact: true })
    .click();
  await page.getByLabel("Monthly limit (INR)").fill("30000");
  await page.getByRole("button", { name: "Save budget", exact: true }).click();
  await expect(page.locator(".budget-stats")).toContainText("₹26,716.45");
  await page.getByRole("button", { name: "Net worth", exact: true }).click();
  await page.getByRole("button", { name: "Add item", exact: true }).click();
  await page
    .getByLabel("Item name", { exact: true })
    .fill("Independent balance");
  await page.getByLabel("Balance (INR)", { exact: true }).fill("1000.01");
  await page.getByRole("button", { name: "Save item", exact: true }).click();
  await expect(
    page.getByRole("article", { name: "Independent balance", exact: true }),
  ).toBeVisible();
  expect(await page.evaluate((k) => localStorage.getItem(k), KEY)).toBe(before);
});
test("new clients without Web Locks keep payment editing read-only", async ({
  page,
}) => {
  await page.addInitScript(() =>
    Object.defineProperty(navigator, "locks", {
      value: undefined,
      configurable: true,
    }),
  );
  await enter(page);
  await expect(
    page.getByRole("button", { name: "Add payment method", exact: true }),
  ).toBeDisabled();
  await expect(
    page.getByRole("button", { name: "Review 21-method setup", exact: true }),
  ).toBeDisabled();
});

test("unmapped legacy edits keep null IDs until the parent is selected explicitly", async ({
  page,
}) => {
  await page.addInitScript(() =>
    localStorage.setItem(
      "raas_paisa_demo_transactions_v1",
      JSON.stringify([
        {
          id: "legacy-unmapped",
          title: "Market run",
          type: "expense",
          amount: 10000,
          category: "Legacy food",
          date: "2026-12-07",
          method: "UPI",
          note: "Original",
        },
      ]),
    ),
  );
  await enter(page);
  await enable(page);
  expect((await workspace(page)).transactions[0].categoryId).toBeNull();
  await mutateTaxonomyFixture(page, (workspace) => ({
    ...workspace,
    configuration: {
      contractVersion: 2,
      data: changeAccountParent(workspace.configuration.data, {
        type: "expense",
        kind: "categories",
        action: "add",
        name: "Legacy food",
      }),
    },
  }));
  await editCreated(page);
  await expect(
    page.getByRole("combobox", { name: "Subcategory (optional)", exact: true }),
  ).toBeDisabled();
  await page.getByLabel("Amount (INR)", { exact: true }).fill("200");
  await page.getByRole("button", { name: "Save changes", exact: true }).click();
  await expect(page.locator("[data-transaction-screen]")).toHaveCount(0);
  expect((await workspace(page)).transactions[0].categoryId).toBeNull();
  await editCreated(page);
  await choose(page, "Category", "Legacy food");
  await expect(
    page.getByRole("combobox", { name: "Subcategory (optional)", exact: true }),
  ).toBeEnabled();
  await page.getByRole("button", { name: "Save changes", exact: true }).click();
  await expect(page.locator("[data-transaction-screen]")).toHaveCount(0);
  expect((await workspace(page)).transactions[0].categoryId).not.toBeNull();
});
