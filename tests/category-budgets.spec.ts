import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
const KEY = "raas_paisa_demo_budgets_v2";
const saved = (page: Page) =>
  page.evaluate((key) => JSON.parse(localStorage.getItem(key)!), KEY);
const raw = (page: Page) =>
  page.evaluate((key) => localStorage.getItem(key), KEY);
async function nav(page: Page, name: string) {
  if ((page.viewportSize()?.width ?? 1440) < 701)
    await page
      .getByRole("button", { name: "Open navigation", exact: true })
      .click();
  await page.getByRole("button", { name, exact: true }).click();
}
async function start(page: Page) {
  await page.goto("/login");
  await page
    .getByRole("button", { name: "Explore the demo", exact: true })
    .click();
  await nav(page, "Configuration");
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
  await nav(page, "Budgets");
  await page
    .getByRole("button", {
      name: "Preview category budget upgrade",
      exact: true,
    })
    .click();
  await page.getByRole("checkbox", { name: /I closed old tabs/ }).check();
  await page
    .getByRole("button", { name: "Enable category budgets", exact: true })
    .click();
  await expect(page.locator("[data-category-budget-screen]")).toBeVisible();
  await page.getByLabel("Budget month", { exact: true }).fill("2026-12");
}
async function add(page: Page, name: string, amount: string) {
  await page
    .getByRole("combobox", { name: "Expense category", exact: true })
    .fill(name);
  await page.getByRole("option", { name, exact: true }).click();
  await page
    .getByRole("button", { name: "Add allocation", exact: true })
    .click();
  await page
    .getByLabel(`Allocation for ${name} (INR)`, { exact: true })
    .fill(amount);
}
async function create(page: Page, month = "2026-12") {
  await page.getByLabel("Budget month", { exact: true }).fill(month);
  await page
    .getByRole("button", { name: "Create budget", exact: true })
    .click();
  await page.getByLabel("Monthly limit (INR)", { exact: true }).fill("30000");
  await add(page, "Food & drinks", "10000");
  await add(page, "Shopping", "0");
  if (month < new Date().toISOString().slice(0, 7))
    await page.getByRole("checkbox", { name: /I confirm this change/ }).check();
  await page.getByRole("button", { name: "Save budget", exact: true }).click();
  await expect(page).toHaveURL(new RegExp(`#budgets/${month}$`));
}
async function settledAxe(page: Page) {
  for (const toast of await page.locator("[data-sonner-toast]").all())
    await expect(toast).toHaveCSS("opacity", "1");
  expect(
    (
      await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
        .analyze()
    ).violations,
  ).toEqual([]);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
}
test("A01 explicit upgrade can cancel, needs P4 and preserves old cap bytes", async ({
  page,
}) => {
  await page.goto("/login");
  await page
    .getByRole("button", { name: "Explore the demo", exact: true })
    .click();
  await nav(page, "Budgets");
  await page
    .getByRole("button", {
      name: "Preview category budget upgrade",
      exact: true,
    })
    .click();
  await expect(
    page.getByRole("alert").filter({ hasText: "Configuration first" }),
  ).toBeVisible();
  expect(await raw(page)).toBeNull();
  await nav(page, "Configuration");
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
  await nav(page, "Budgets");
  await page
    .getByRole("button", { name: "Create budget", exact: true })
    .click();
  await page.getByLabel("Monthly limit (INR)").fill("30000.01");
  await page.getByRole("button", { name: "Save budget", exact: true }).click();
  await expect(page).toHaveURL(/#budgets\/\d{4}-\d{2}$/);
  const before = await page.evaluate(() =>
    localStorage.getItem("raas_paisa_demo_budgets_v1"),
  );
  await page
    .getByRole("button", {
      name: "Preview category budget upgrade",
      exact: true,
    })
    .click();
  await expect(
    page.getByRole("button", { name: "Enable category budgets", exact: true }),
  ).toBeDisabled();
  await page.getByRole("button", { name: "Cancel", exact: true }).click();
  expect(await raw(page)).toBeNull();
  await page
    .getByRole("button", {
      name: "Preview category budget upgrade",
      exact: true,
    })
    .click();
  await page.getByRole("checkbox", { name: /I closed old tabs/ }).check();
  await page
    .getByRole("button", { name: "Enable category budgets", exact: true })
    .click();
  await expect(page.locator("[data-category-budget-screen]")).toBeVisible();
  expect((await saved(page)).budgets[0].limitPaise).toBe(3000001);
  expect((await saved(page)).budgets[0].allocations).toEqual([]);
  expect(
    await page.evaluate(() =>
      localStorage.getItem("raas_paisa_demo_budgets_v1"),
    ),
  ).toBe(before);
});
test("A01/A02 cap and allocations save together; unallocated, zero and not-budgeted reconcile", async ({
  page,
}) => {
  await start(page);
  await create(page);
  const report = page.getByRole("region", {
    name: "Category budget reconciliation",
  });
  await expect(
    report.getByRole("article", { name: "Food & drinks budget", exact: true }),
  ).toContainText("₹10,000.00");
  await expect(
    report.getByRole("article", { name: "Shopping budget", exact: true }),
  ).toContainText("Over budget");
  await expect(
    report.getByRole("article", { name: "Transport budget", exact: true }),
  ).toContainText("Not budgeted");
  await expect(
    page.getByText("₹20,000.00 Unallocated", { exact: true }),
  ).toBeVisible();
  expect((await saved(page)).budgets[0].allocations).toHaveLength(2);
});
test("A01 oversubscribed cap cannot save; cancel preserves the entire plan", async ({
  page,
}) => {
  await start(page);
  await create(page);
  const before = await raw(page);
  await page.getByRole("button", { name: "Edit budget", exact: true }).click();
  await page.getByLabel("Monthly limit (INR)").fill("1");
  await expect(
    page.locator("[data-category-budget-screen]").getByRole("alert"),
  ).toContainText("exceed");
  await expect(
    page.getByRole("button", { name: "Save budget", exact: true }),
  ).toBeDisabled();
  await page.getByRole("button", { name: "Cancel", exact: true }).click();
  await expect(page).toHaveURL(/#budgets\/2026-12$/);
  expect(await raw(page)).toBe(before);
});
test("A04 copy preview cancels without writes, requires overwrite confirmation and copies no transactions", async ({
  page,
}) => {
  await start(page);
  await create(page, "2026-11");
  await page.getByLabel("Budget month").fill("2026-12");
  const before = await raw(page),
    workspace = await page.evaluate(() =>
      localStorage.getItem("raas_paisa_demo_workspace_v2"),
    );
  await page
    .getByRole("button", { name: "Copy previous month", exact: true })
    .click();
  await expect(page.locator(".budget-form")).toContainText("November 2026");
  await page.getByRole("button", { name: "Cancel", exact: true }).click();
  await expect(page).toHaveURL(/#budgets\/2026-12$/);
  expect(await raw(page)).toBe(before);
  await page
    .getByRole("button", { name: "Copy previous month", exact: true })
    .click();
  await page.getByRole("button", { name: "Confirm copy", exact: true }).click();
  await expect(page).toHaveURL(/#budgets\/2026-12$/);
  await page
    .getByRole("button", { name: "Copy previous month", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Confirm copy", exact: true }),
  ).toBeDisabled();
  await page.getByRole("checkbox", { name: /Replace the existing/ }).check();
  await page.getByRole("button", { name: "Confirm copy", exact: true }).click();
  await expect(page).toHaveURL(/#budgets\/2026-12$/);
  expect(
    (await saved(page)).budgets.find(
      (b: { month: string }) => b.month === "2026-12",
    ).revision,
  ).toBe(2);
  expect(
    await page.evaluate(() =>
      localStorage.getItem("raas_paisa_demo_workspace_v2"),
    ),
  ).toBe(workspace);
});
test("A03/A04 archived source allocations are explicitly excluded and labelled, never silently resurrected", async ({
  page,
}) => {
  await start(page);
  await create(page, "2026-11");
  await nav(page, "Configuration");
  await page
    .getByRole("button", { name: "Archive Food & drinks", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Archive option", exact: true })
    .click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await nav(page, "Budgets");
  await page.getByLabel("Budget month").fill("2026-12");
  await page
    .getByRole("button", { name: "Copy previous month", exact: true })
    .click();
  await expect(page.locator(".budget-form")).toContainText(
    "Archived categories excluded",
  );
  await expect(
    page.getByRole("button", { name: "Confirm copy", exact: true }),
  ).toBeDisabled();
  await page
    .getByRole("checkbox", { name: /I reviewed every excluded/ })
    .check();
  await page.getByRole("button", { name: "Confirm copy", exact: true }).click();
  await expect(page).toHaveURL(/#budgets\/2026-12$/);
  expect(
    (await saved(page)).budgets.find(
      (b: { month: string }) => b.month === "2026-12",
    ).allocations,
  ).toHaveLength(1);
  await expect(
    page.getByRole("article", {
      name: "Food & drinks budget",
      exact: true,
    }),
  ).toContainText("Not budgeted");
});
test("A05 failed save retains cap and rows without a partial commit", async ({
  page,
}) => {
  await start(page);
  await create(page);
  const before = await raw(page);
  await page.getByRole("button", { name: "Edit budget", exact: true }).click();
  await page.getByLabel("Monthly limit (INR)").fill("40000");
  await page.getByLabel("Allocation for Shopping (INR)").fill("5000");
  await page.evaluate((key) => {
    const original = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) {
      if (k === key)
        throw new DOMException("Quota exceeded", "QuotaExceededError");
      return original.call(this, k, v);
    };
  }, KEY);
  await page.getByRole("button", { name: "Save budget", exact: true }).click();
  await expect(
    page.locator("[data-category-budget-screen]").getByRole("alert"),
  ).toContainText("Quota");
  await expect(page.getByLabel("Monthly limit (INR)")).toHaveValue("40000");
  await expect(page.getByLabel("Allocation for Shopping (INR)")).toHaveValue(
    "5000",
  );
  expect(await raw(page)).toBe(before);
});
test("A04/A05 cross-tab copy conflict preserves preview and destination", async ({
  page,
  context,
}) => {
  await start(page);
  await create(page, "2026-11");
  await page.getByLabel("Budget month").fill("2026-12");
  await page
    .getByRole("button", { name: "Copy previous month", exact: true })
    .click();
  const other = await context.newPage();
  await other.goto("/login");
  await other
    .getByRole("button", { name: "Explore the demo", exact: true })
    .click();
  await nav(other, "Budgets");
  await other.getByLabel("Budget month").fill("2026-11");
  await other.getByRole("button", { name: "Edit budget", exact: true }).click();
  await other.getByLabel("Monthly limit (INR)").fill("40000");
  await other.getByRole("checkbox", { name: /I confirm this change/ }).check();
  await other.getByRole("button", { name: "Save budget", exact: true }).click();
  await expect(other).toHaveURL(/#budgets\/2026-11$/);
  await page.bringToFront();
  await page.getByRole("button", { name: "Confirm copy", exact: true }).click();
  await expect(
    page.locator("[data-category-budget-screen]").getByRole("alert"),
  ).toContainText("changed in another tab");
  expect(
    (await saved(page)).budgets.some(
      (b: { month: string }) => b.month === "2026-12",
    ),
  ).toBe(false);
  await expect(page.locator(".budget-form")).toContainText("₹30,000.00");
});
test("A05 confirmed deletion removes plan only; past acknowledgement resets after edits", async ({
  page,
}) => {
  await start(page);
  await create(page, "2026-11");
  const before = await page.evaluate(() =>
    localStorage.getItem("raas_paisa_demo_workspace_v2"),
  );
  await page.getByRole("button", { name: "Edit budget", exact: true }).click();
  const ack = page.getByRole("checkbox", { name: /I confirm this change/ });
  await ack.check();
  await page.getByLabel("Allocation for Food & drinks (INR)").fill("9999");
  await expect(ack).not.toBeChecked();
  await expect(
    page.getByRole("button", { name: "Save budget", exact: true }),
  ).toBeDisabled();
  await page
    .getByRole("button", { name: "Delete budget", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Confirm delete budget", exact: true }),
  ).toBeDisabled();
  await ack.check();
  await page
    .getByRole("button", { name: "Confirm delete budget", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "No budget set", exact: true }),
  ).toBeVisible();
  expect((await saved(page)).budgets).toEqual([]);
  expect(
    await page.evaluate(() =>
      localStorage.getItem("raas_paisa_demo_workspace_v2"),
    ),
  ).toBe(before);
});
for (const width of [320, 390, 768, 1440])
  for (const theme of ["light", "dark"] as const)
    test(`A01/A04 accessible category form, report and copy ${width}px ${theme}`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.emulateMedia({ colorScheme: theme });
      await start(page);
      await create(page, "2026-11");
      await settledAxe(page);
      await page.screenshot({
        path: `reports/p5/overview-${width}-${theme}.png`,
        fullPage: true,
      });
      await page
        .getByRole("button", { name: "Edit budget", exact: true })
        .click();
      await settledAxe(page);
      await page.screenshot({
        path: `reports/p5/form-${width}-${theme}.png`,
        fullPage: true,
      });
      await page.getByRole("button", { name: "Cancel", exact: true }).click();
      await page.getByLabel("Budget month").fill("2026-12");
      await page
        .getByRole("button", { name: "Copy previous month", exact: true })
        .click();
      await settledAxe(page);
      await page.screenshot({
        path: `reports/p5/copy-${width}-${theme}.png`,
        fullPage: true,
      });
    });
test("A05 offline first-entry upgrade, category save, copy and reload remain available", async ({
  page,
  context,
}) => {
  await page.goto("/login");
  await page
    .getByRole("button", { name: "Explore the demo", exact: true })
    .click();
  await nav(page, "Configuration");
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
  await nav(page, "Budgets");
  await page
    .getByRole("button", {
      name: "Preview category budget upgrade",
      exact: true,
    })
    .click();
  await page.getByRole("checkbox", { name: /I closed old tabs/ }).check();
  await page
    .getByRole("button", { name: "Enable category budgets", exact: true })
    .click();
  await expect(page.locator("[data-category-budget-screen]")).toBeVisible();
  await create(page, "2026-11");
  await page.getByLabel("Budget month").fill("2026-12");
  await page
    .getByRole("button", { name: "Copy previous month", exact: true })
    .click();
  await page.getByRole("button", { name: "Confirm copy", exact: true }).click();
  await expect(page).toHaveURL(/#budgets\/2026-12$/);
  await page.reload();
  await expect(page.locator("[data-category-budget-screen]")).toBeVisible();
  expect((await saved(page)).budgets).toHaveLength(2);
  await context.setOffline(false);
});

test("A05 queued shared-lock save guards Back and commits exactly once", async ({
  page,
  context,
}) => {
  await start(page);
  await create(page);
  await page.getByRole("button", { name: "Edit budget", exact: true }).click();
  await page.getByLabel("Monthly limit (INR)").fill("35000");
  const holder = await context.newPage();
  await holder.goto("/login");
  await holder.evaluate(() => {
    (window as unknown as { locked: boolean; release: () => void }).locked =
      false;
    void navigator.locks.request(
      "raas_paisa_demo_finance_write",
      () =>
        new Promise<void>((resolve) => {
          (
            window as unknown as { locked: boolean; release: () => void }
          ).locked = true;
          (window as unknown as { release: () => void }).release = resolve;
        }),
    );
  });
  await expect
    .poll(() =>
      holder.evaluate(() => (window as unknown as { locked: boolean }).locked),
    )
    .toBe(true);
  await page.bringToFront();
  await page.getByRole("button", { name: "Save budget", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Saving…", exact: true }),
  ).toBeDisabled();
  await page.goBack();
  await expect(page).toHaveURL(/#budgets\/2026-12\/edit$/);
  await holder.evaluate(() =>
    (window as unknown as { release: () => void }).release(),
  );
  await expect(page).toHaveURL(/#budgets\/2026-12$/);
  expect((await saved(page)).budgets[0].revision).toBe(2);
  expect((await saved(page)).budgets[0].limitPaise).toBe(3500000);
});
test("A05 missed storage/focus notifications still reject stale allocation writes", async ({
  page,
  context,
}) => {
  await page.addInitScript(() => {
    const add = window.addEventListener.bind(window);
    window.addEventListener = ((
      type: string,
      listener: EventListenerOrEventListenerObject,
      options?: boolean | AddEventListenerOptions,
    ) => {
      if (!["storage", "focus"].includes(type)) add(type, listener, options);
    }) as typeof window.addEventListener;
  });
  await start(page);
  await create(page);
  await page.getByRole("button", { name: "Edit budget", exact: true }).click();
  await page.getByLabel("Monthly limit (INR)").fill("50000");
  const other = await context.newPage();
  await other.goto("/login");
  await other
    .getByRole("button", { name: "Explore the demo", exact: true })
    .click();
  await nav(other, "Budgets");
  await other.getByRole("button", { name: "Edit budget", exact: true }).click();
  await other.getByLabel("Monthly limit (INR)").fill("40000");
  await other.getByRole("button", { name: "Save budget", exact: true }).click();
  await expect(other).toHaveURL(/#budgets\/2026-12$/);
  await page.bringToFront();
  await page.getByRole("button", { name: "Save budget", exact: true }).click();
  await expect(page.locator(".budget-form").getByRole("alert")).toContainText(
    "changed in another tab",
  );
  await expect(page.getByLabel("Monthly limit (INR)")).toHaveValue("50000");
  expect((await saved(page)).budgets[0].limitPaise).toBe(4000000);
});
test("A05 an old-tab budget fork blocks edits and exports both branches for reviewed recovery", async ({
  page,
}) => {
  await start(page);
  await create(page);
  const canonical = await raw(page);
  await page.evaluate(() => {
    localStorage.setItem("raas_paisa_demo_budgets_v1", "{}");
    dispatchEvent(
      new StorageEvent("storage", { key: "raas_paisa_demo_budgets_v1" }),
    );
  });
  await expect(
    page.locator("[data-category-budget-screen]").getByRole("alert"),
  ).toContainText("fork");
  await expect(
    page.getByRole("button", { name: "Edit budget", exact: true }),
  ).toBeDisabled();
  expect(await raw(page)).toBe(canonical);
  await nav(page, "Configuration");
  const waiting = page.waitForEvent("download");
  await page
    .getByRole("button", { name: "Export recovery copies", exact: true })
    .click();
  const download = await waiting;
  const fs = await import("node:fs/promises");
  const bundle = JSON.parse(
    await fs.readFile((await download.path())!, "utf8"),
  );
  expect(bundle.copies.raas_paisa_demo_budgets_v1).toBe("{}");
  expect(bundle.copies[KEY]).toBe(canonical);
});

test("A05 another tab's format upgrade keeps a legacy draft visible but disables its writer", async ({
  page,
  context,
}) => {
  await page.goto("/login");
  await page
    .getByRole("button", { name: "Explore the demo", exact: true })
    .click();
  await nav(page, "Configuration");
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
  await nav(page, "Budgets");
  await page
    .getByRole("button", { name: "Create budget", exact: true })
    .click();
  await page.getByLabel("Monthly limit (INR)").fill("12345.67");
  const other = await context.newPage();
  await other.goto("/login");
  await other
    .getByRole("button", { name: "Explore the demo", exact: true })
    .click();
  await nav(other, "Budgets");
  await other
    .getByRole("button", {
      name: "Preview category budget upgrade",
      exact: true,
    })
    .click();
  await other.getByRole("checkbox", { name: /I closed old tabs/ }).check();
  await other
    .getByRole("button", { name: "Enable category budgets", exact: true })
    .click();
  await expect(other.locator("[data-category-budget-screen]")).toBeVisible();
  await page.bringToFront();
  await expect(page.getByLabel("Monthly limit (INR)")).toHaveValue("12345.67");
  await expect(
    page.getByRole("button", { name: "Save budget", exact: true }),
  ).toBeDisabled();
  await page.getByRole("button", { name: "Cancel", exact: true }).click();
  await expect(page.locator("[data-category-budget-screen]")).toBeVisible();
  expect((await saved(page)).budgets).toEqual([]);
});
