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
  await page
    .getByRole("button", { name: "Preview subcategory upgrade", exact: true })
    .click();
  await page.getByRole("checkbox", { name: /I closed old tabs/ }).check();
  await page
    .getByRole("button", { name: "Enable subcategories", exact: true })
    .click();
  await expect(
    page.getByText("Optional subcategories are enabled", { exact: true }),
  ).toBeVisible();
}
async function addChild(
  page: Page,
  name = "Groceries",
  parent = "Food & drinks",
) {
  const summary = page
    .locator("summary")
    .filter({ hasText: `Subcategories for ${parent} (` });
  await summary.click();
  await page
    .getByRole("button", { name: `Add subcategory to ${parent}`, exact: true })
    .click();
  await page.getByLabel("Subcategory name", { exact: true }).fill(name);
  await page
    .getByRole("button", { name: "Add subcategory", exact: true })
    .click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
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
test("explicit upgrade can cancel without writes; full upgrade preserves legacy bytes", async ({
  page,
  context,
}) => {
  await enter(page);
  const before = await page.evaluate(() => [
    localStorage.getItem("raas_paisa_demo_transactions_v1"),
    localStorage.getItem("raas_paisa_demo_configuration_v1"),
  ]);
  await page
    .getByRole("button", { name: "Preview subcategory upgrade" })
    .click();
  await expect(
    page.getByRole("button", { name: "Enable subcategories", exact: true }),
  ).toBeDisabled();
  await page.getByRole("button", { name: "Cancel", exact: true }).click();
  expect(
    await page.evaluate((key) => localStorage.getItem(key), KEY),
  ).toBeNull();
  await enable(page);
  expect(
    await page.evaluate(() => [
      localStorage.getItem("raas_paisa_demo_transactions_v1"),
      localStorage.getItem("raas_paisa_demo_configuration_v1"),
    ]),
  ).toEqual(before);
  expect(
    (await workspace(page)).transactions.every(
      (t: { subcategoryId: string | null }) => t.subcategoryId === null,
    ),
  ).toBe(true);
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
  const canonical = await page.evaluate(
    (key) => localStorage.getItem(key),
    KEY,
  );
  await context.setOffline(true);
  await page.reload();
  await page
    .getByRole("button", { name: "Configuration", exact: true })
    .click();
  await expect(
    page.getByText("Optional subcategories are enabled", { exact: true }),
  ).toBeVisible();
  expect(await page.evaluate((key) => localStorage.getItem(key), KEY)).toBe(
    canonical,
  );
  await context.setOffline(false);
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
  await page
    .locator("summary")
    .filter({ hasText: "Subcategories for Food & drinks (" })
    .click();
  await page
    .getByRole("button", { name: "Rename subcategory Groceries", exact: true })
    .click();
  await page.getByLabel("Subcategory name", { exact: true }).fill("Market");
  await page
    .getByRole("button", { name: "Save subcategory name", exact: true })
    .click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page
    .getByRole("button", { name: "Archive subcategory Market", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Archive subcategory", exact: true })
    .click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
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
  await other
    .locator("summary")
    .filter({ hasText: "Subcategories for Food & drinks (" })
    .click();
  await other
    .getByRole("button", {
      name: "Add subcategory to Food & drinks",
      exact: true,
    })
    .click();
  await other.getByLabel("Subcategory name", { exact: true }).fill("Dining");
  await other
    .getByRole("button", { name: "Add subcategory", exact: true })
    .click();
  await expect(other.getByRole("dialog")).toHaveCount(0);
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
test("old-tab fork blocks editing and offers both recovery copies", async ({
  page,
}) => {
  await enter(page);
  await enable(page);
  await page.evaluate(() => {
    localStorage.setItem("raas_paisa_demo_transactions_v1", "[]");
    dispatchEvent(
      new StorageEvent("storage", { key: "raas_paisa_demo_transactions_v1" }),
    );
  });
  await expect(
    page.getByRole("button", { name: "Add category", exact: true }),
  ).toBeDisabled();
  const download = page.waitForEvent("download");
  await page
    .getByRole("button", { name: "Export recovery copies", exact: true })
    .click();
  const d = await download;
  const fs = await import("node:fs/promises");
  const data = JSON.parse(await fs.readFile((await d.path())!, "utf8"));
  expect(data.copies.raas_paisa_demo_transactions_v1).toBe("[]");
  expect(data.copies.raas_paisa_demo_workspace_v2).not.toBeNull();
});
for (const width of [320, 390, 768, 1440])
  for (const theme of ["light", "dark"] as const)
    test(`offline upgrade and accessible child manager at ${width}px ${theme}`, async ({
      page,
      context,
    }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.emulateMedia({ colorScheme: theme });
      await page.goto("/login");
      await page
        .getByRole("button", { name: "Explore the demo", exact: true })
        .click();
      if (width < 701)
        await page
          .getByRole("button", { name: "Open navigation", exact: true })
          .click();
      await page
        .getByRole("button", { name: "Configuration", exact: true })
        .click();
      await expect(
        page.getByRole("button", {
          name: "Preview subcategory upgrade",
          exact: true,
        }),
      ).toBeVisible();
      await context.setOffline(true);
      await enable(page);
      await addChild(page);
      await page
        .getByRole("button", {
          name: "Rename subcategory Groceries",
          exact: true,
        })
        .click();
      await page
        .getByLabel("Subcategory name", { exact: true })
        .fill("Offline market");
      await page
        .getByRole("button", { name: "Save subcategory name", exact: true })
        .click();
      await expect(page.getByRole("dialog")).toHaveCount(0);
      expect(
        (await workspace(page)).configuration.data.expense.categories[0]
          .subcategories[0].name,
      ).toBe("Offline market");
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
      const toasts = page.locator("[data-sonner-toast]");
      for (const toast of await toasts.all())
        await expect(toast).toHaveCSS("opacity", "1");
      await page.screenshot({
        path: `reports/p4/configuration-${width}-${theme}.png`,
        fullPage: true,
      });
      const axe = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
        .analyze();
      expect(axe.violations).toEqual([]);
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
      await page.screenshot({
        path: `reports/p4/editor-${width}-${theme}.png`,
        fullPage: true,
      });
      const editorAxe = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
        .analyze();
      expect(editorAxe.violations).toEqual([]);
      await context.setOffline(false);
    });

test("custom parents retain IDs through rename/archive/restore and unused child deletion confirms", async ({
  page,
}) => {
  await enter(page);
  await enable(page);
  await page.getByRole("button", { name: "Add category", exact: true }).click();
  await page.getByLabel("Option name", { exact: true }).fill("Education");
  await page.getByRole("button", { name: "Add option", exact: true }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  const parentId = (
    await workspace(page)
  ).configuration.data.expense.categories.find(
    (p: { name: string }) => p.name === "Education",
  ).id;
  await addChild(page, "Books", "Education");
  await page
    .getByRole("button", { name: "Delete subcategory Books", exact: true })
    .click();
  await page.getByRole("button", { name: "Cancel", exact: true }).click();
  expect(
    (await workspace(page)).configuration.data.expense.categories.find(
      (p: { id: string }) => p.id === parentId,
    ).subcategories,
  ).toHaveLength(1);
  await page
    .getByRole("button", { name: "Delete subcategory Books", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Delete subcategory", exact: true })
    .click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page
    .getByRole("button", { name: "Rename Education", exact: true })
    .click();
  await page.getByLabel("Option name", { exact: true }).fill("Learning");
  await page.getByRole("button", { name: "Save name", exact: true }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page
    .getByRole("button", { name: "Archive Learning", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Archive option", exact: true })
    .click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page
    .getByRole("checkbox", { name: "Show archived options", exact: true })
    .check();
  await page
    .getByRole("button", { name: "Restore Learning", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Archive Learning", exact: true }),
  ).toBeEnabled();
  const parent = (
    await workspace(page)
  ).configuration.data.expense.categories.find(
    (p: { id: string }) => p.id === parentId,
  );
  expect(parent.name).toBe("Learning");
  expect(parent.previousNames).toContain("Education");
  expect(parent.subcategories).toEqual([]);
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
test("new demo clients without Web Locks expose read-only editing and recovery", async ({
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
    page.getByText(/Editing is read-only in this browser/),
  ).toBeVisible();
  await expect(
    page.getByRole("button", {
      name: "Preview subcategory upgrade",
      exact: true,
    }),
  ).toBeDisabled();
  await expect(
    page.getByRole("button", { name: "Add category", exact: true }),
  ).toBeDisabled();
  await expect(
    page.getByRole("button", { name: "Export recovery copies", exact: true }),
  ).toBeEnabled();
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
  await page
    .getByRole("button", { name: "Preview subcategory upgrade", exact: true })
    .click();
  await expect(page.getByRole("dialog")).toContainText("1 unmapped expenses");
  await page.getByRole("checkbox", { name: /I closed old tabs/ }).check();
  await page
    .getByRole("button", { name: "Enable subcategories", exact: true })
    .click();
  await expect(
    page.getByText("Optional subcategories are enabled", { exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Add category", exact: true }).click();
  await page.getByLabel("Option name", { exact: true }).fill("Legacy food");
  await page.getByRole("button", { name: "Add option", exact: true }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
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
