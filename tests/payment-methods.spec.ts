import { test, expect, type Page } from "@playwright/test";
import { DEFAULT_CONFIGURATION } from "../lib/configuration";
import {
  INDIAN_PAYMENT_METHODS,
  paymentSetupPreview,
} from "../lib/payment-methods";
import { seedTaxonomy, configurationPage } from "./fixtures/taxonomy-workspace";
async function enter(page: Page) {
  await page.goto("/login");
  await page
    .getByRole("button", { name: "Explore the demo", exact: true })
    .click();
  await configurationPage(page);
}
const storage = (page: Page) =>
  page.evaluate(() =>
    JSON.stringify(
      Object.keys(localStorage)
        .sort()
        .map((key) => [key, localStorage.getItem(key)]),
    ),
  );
for (const v2 of [false, true])
  test(`review/cancel and confirmed21method setup preserve existing data with one write format${v2 ? 2 : 1}`, async ({
    page,
  }) => {
    await enter(page);
    if (v2) await seedTaxonomy(page);
    const before = await storage(page);
    await page
      .getByRole("button", { name: "Review 21-method setup", exact: true })
      .click();
    const dialog = page.getByRole("dialog");
    for (const name of INDIAN_PAYMENT_METHODS)
      await expect(dialog.getByText(name, { exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Cancel", exact: true }).click();
    expect(await storage(page)).toBe(before);
    const key = v2
      ? "raas_paisa_demo_workspace_v2"
      : "raas_paisa_demo_configuration_v1";
    await page.evaluate((key) => {
      (window as any).__paymentWrites = 0;
      const original = Storage.prototype.setItem;
      Storage.prototype.setItem = function (k, v) {
        if (k === key) (window as any).__paymentWrites++;
        return original.call(this, k, v);
      };
    }, key);
    await page
      .getByRole("button", { name: "Review 21-method setup", exact: true })
      .click();
    await page
      .getByRole("button", { name: /^Add \d+ missing methods$/ })
      .click();
    await expect(dialog).toHaveCount(0);
    expect(await page.evaluate(() => (window as any).__paymentWrites)).toBe(1);
    const after = await page.evaluate(
      (key) => JSON.parse(localStorage.getItem(key)!),
      key,
    );
    const config = v2 ? after.configuration.data : after;
    const old = JSON.parse(before) as [string, string | null][];
    const oldRaw = old.find(([name]) => name === key)?.[1];
    const oldConfig = v2
      ? JSON.parse(oldRaw!).configuration.data
      : oldRaw
        ? JSON.parse(oldRaw)
        : DEFAULT_CONFIGURATION;
    expect(config.expense.categories).toEqual(oldConfig.expense.categories);
    expect(config.income).toEqual(oldConfig.income);
    for (const entry of oldConfig.expense.methods)
      expect(
        config.expense.methods.find((item: any) => item.id === entry.id),
      ).toEqual(entry);
    for (const name of INDIAN_PAYMENT_METHODS)
      expect(
        config.expense.methods.some((item: any) => item.name === name),
      ).toBe(true);
    await page
      .getByRole("button", { name: "Review 21-method setup", exact: true })
      .click();
    await expect(
      page.getByRole("button", { name: "Add 0 missing methods", exact: true }),
    ).toBeDisabled();
    await page.getByRole("button", { name: "Cancel", exact: true }).click();
    await page.reload();
    await configurationPage(page);
    await page
      .getByRole("searchbox", { name: "Search payment methods", exact: true })
      .fill("RuPay");
    await expect(
      page.locator('[data-config-name="UPI Credit Card (RuPay)"]'),
    ).toBeVisible();
    if (v2)
      expect(after.transactions).toEqual(JSON.parse(oldRaw!).transactions);
    else
      expect(
        await page.evaluate(() =>
          localStorage.getItem("raas_paisa_demo_data_manifest_v1"),
        ),
      ).toBeNull();
  });
test("setup applies independently to Income and does not create a transaction", async ({
  page,
}) => {
  await enter(page);
  await page.getByRole("button", { name: "Income", exact: true }).click();
  const before = await page.evaluate(() =>
    localStorage.getItem("raas_paisa_demo_transactions_v1"),
  );
  await page
    .getByRole("button", { name: "Review 21-method setup", exact: true })
    .click();
  await expect(page.getByRole("dialog")).toContainText("income list");
  await page.getByRole("button", { name: /^Add \d+ missing methods$/ }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  const config = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("raas_paisa_demo_configuration_v1")!),
  );
  expect(config.expense).toEqual(DEFAULT_CONFIGURATION.expense);
  expect(
    config.income.methods.some(
      (entry: any) => entry.name === "AePS (Aadhaar Enabled Payment System)",
    ),
  ).toBe(true);
  expect(
    await page.evaluate(() =>
      localStorage.getItem("raas_paisa_demo_transactions_v1"),
    ),
  ).toBe(before);
});
test("setup quota failure keeps review visible without any partial list write", async ({
  page,
}) => {
  await enter(page);
  const before = await storage(page);
  await page.evaluate(() => {
    const original = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) {
      if (k === "raas_paisa_demo_configuration_v1")
        throw new DOMException("Quota exceeded", "QuotaExceededError");
      return original.call(this, k, v);
    };
  });
  await page
    .getByRole("button", { name: "Review 21-method setup", exact: true })
    .click();
  await page.getByRole("button", { name: /^Add \d+ missing methods$/ }).click();
  await expect(page.getByRole("dialog").getByRole("alert")).toBeVisible();
  expect(await storage(page)).toBe(before);
});
test("capacity preflight blocks full setup without discarding retained history", async ({
  page,
}) => {
  const config = structuredClone(DEFAULT_CONFIGURATION);
  config.expense.methods = Array.from({ length: 90 }, (_, i) => ({
    id: `method${i}`,
    name: `Retained ${i}`,
    active: i === 0,
    previousNames: [],
  }));
  await page.addInitScript(
    (config) =>
      localStorage.setItem(
        "raas_paisa_demo_configuration_v1",
        JSON.stringify(config),
      ),
    config,
  );
  await enter(page);
  const before = await storage(page);
  await page
    .getByRole("button", { name: "Review 21-method setup", exact: true })
    .click();
  await expect(page.getByRole("dialog").getByRole("alert")).toContainText(
    "100 retained",
  );
  await expect(
    page.getByRole("button", { name: "Add 21 missing methods", exact: true }),
  ).toBeDisabled();
  expect(await storage(page)).toBe(before);
});
test("last-active method and used-label deletion safeguards remain visible", async ({
  page,
}) => {
  const config = structuredClone(DEFAULT_CONFIGURATION);
  config.expense.methods = config.expense.methods.filter(
    (entry) => entry.name === "UPI",
  );
  await page.addInitScript(
    (config) =>
      localStorage.setItem(
        "raas_paisa_demo_configuration_v1",
        JSON.stringify(config),
      ),
    config,
  );
  await enter(page);
  await expect(
    page.getByRole("button", {
      name: "Delete payment method UPI",
      exact: true,
    }),
  ).toBeDisabled();
  await expect(
    page.getByRole("button", {
      name: "Archive payment method UPI",
      exact: true,
    }),
  ).toBeDisabled();
  await expect(
    page.getByText("Keep at least one active payment method.", { exact: true }),
  ).toBeVisible();
});
test("keyboard custom edit is explicit and Cancel preserves the stored list", async ({
  page,
}) => {
  await enter(page);
  const before = await storage(page);
  const add = page.getByRole("button", {
    name: "Add payment method",
    exact: true,
  });
  await add.focus();
  await page.keyboard.press("Enter");
  await page
    .getByLabel("Payment method name", { exact: true })
    .fill("Keyboard wallet");
  expect(await storage(page)).toBe(before);
  await page.keyboard.press("Escape");
  await expect(page.locator("[data-entry-screen]")).toHaveCount(0);
  await expect(add).toBeFocused();
  expect(await storage(page)).toBe(before);
});
test("offline loaded demo can explicitly save the method setup", async ({
  page,
  context,
}) => {
  await enter(page);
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
  await page
    .getByRole("button", { name: "Review 21-method setup", exact: true })
    .click();
  await page.getByRole("button", { name: /^Add \d+ missing methods$/ }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.locator('[data-config-name="e-RUPI"]')).toBeVisible();
  await context.setOffline(false);
});
test("no secure locks leaves setup and editing read-only", async ({ page }) => {
  await page.addInitScript(() =>
    Object.defineProperty(navigator, "locks", {
      value: undefined,
      configurable: true,
    }),
  );
  await enter(page);
  await expect(
    page.getByRole("button", { name: "Review 21-method setup", exact: true }),
  ).toBeDisabled();
  await expect(
    page.getByRole("button", { name: "Add payment method", exact: true }),
  ).toBeDisabled();
});

test("legacy cross-tab setup review refuses a stale list and keeps the other tab's custom method", async ({
  page,
  context,
}) => {
  await enter(page);
  await page
    .getByRole("button", { name: "Review 21-method setup", exact: true })
    .click();
  const other = await context.newPage();
  await enter(other);
  await other
    .getByRole("button", { name: "Add payment method", exact: true })
    .click();
  await other
    .getByLabel("Payment method name", { exact: true })
    .fill("Other tab wallet");
  await other.getByRole("button", { name: "Add method", exact: true }).click();
  await expect(other.locator("[data-entry-screen]")).toHaveCount(0);
  const before = await storage(other);
  await page.bringToFront();
  await page.getByRole("button", { name: /^Add \d+ missing methods$/ }).click();
  await expect(page.getByRole("dialog").getByRole("alert")).toContainText(
    "changed after review",
  );
  expect(await storage(page)).toBe(before);
});
