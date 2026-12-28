import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
const KEY = "raas_paisa_demo_wealth_v1";
async function open(page: Page, hash = "#net-worth") {
  await page.addInitScript(
    () =>
      !sessionStorage.getItem("raas_paisa_demo_session") &&
      sessionStorage.setItem(
        "raas_paisa_demo_session",
        JSON.stringify({ name: "Wealth Tester", email: "wealth@example.test" }),
      ),
  );
  await page.goto(`/dashboard${hash}`);
  await expect(page.locator("[data-wealth-screen]")).toBeVisible();
  await expect(page.getByText("Loading net worth…")).toHaveCount(0);
}
async function create(
  page: Page,
  name = "Bank balance",
  amount = "1000.01",
  liability = false,
  date?: string,
) {
  await page.getByRole("button", { name: "Add item", exact: true }).click();
  await page.getByLabel("Item name", { exact: true }).fill(name);
  if (liability)
    await page
      .getByRole("combobox", { name: "Item type", exact: true })
      .selectOption("liability");
  await page.getByLabel("Balance (INR)", { exact: true }).fill(amount);
  if (date) await page.getByLabel("Valuation date", { exact: true }).fill(date);
  await expect(page.getByLabel("Item name", { exact: true })).toHaveValue(name);
  await expect(page.getByLabel("Balance (INR)", { exact: true })).toHaveValue(
    amount,
  );
  await page.getByRole("button", { name: "Save item", exact: true }).click();
  await expect(page.getByRole("article", { name, exact: true })).toBeVisible();
}
const saved = (page: Page) =>
  page.evaluate((key) => JSON.parse(localStorage.getItem(key)!), KEY);
const finance = (page: Page) =>
  page.evaluate(() =>
    Object.fromEntries(
      [
        "raas_paisa_demo_transactions_v1",
        "raas_paisa_demo_configuration_v1",
        "raas_paisa_demo_budgets_v1",
      ].map((key) => [key, localStorage.getItem(key)]),
    ),
  );

test("W01/W03 manual assets minus debts, zero/negative totals, no spending/budget side effects", async ({
  page,
}) => {
  await open(page);
  const before = await finance(page);
  await expect(
    page.getByText("No items yet does not mean zero real wealth.", {
      exact: false,
    }),
  ).toBeVisible();
  await expect(page.locator(".wealth-stats")).toContainText("—");
  await create(page, "Bank balance", "1000.01");
  await create(page, "Credit card", "2000.02", true);
  await expect(page.locator(".wealth-stats")).toContainText("-₹1,000.01");
  await page
    .getByRole("button", {
      name: "Update balance for Bank balance",
      exact: true,
    })
    .click();
  await page.getByLabel("Balance (INR)", { exact: true }).fill("0");
  await page.getByRole("button", { name: "Save changes", exact: true }).click();
  await expect(page.locator(".wealth-stats")).toContainText("-₹2,000.02");
  expect(await finance(page)).toEqual(before);
  const store = await saved(page);
  expect(store.items).toHaveLength(2);
  expect(store.observations).toHaveLength(3);
});

test("W04 same-day corrections append revisions; earlier entry does not replace current", async ({
  page,
}) => {
  await open(page);
  await create(page);
  await page
    .getByRole("button", { name: "Update balance for Bank balance" })
    .click();
  await expect(
    page.getByText("An observation already exists", { exact: false }),
  ).toBeVisible();
  await page.getByLabel("Balance (INR)", { exact: true }).fill("2000.02");
  await page.getByRole("button", { name: "Save changes", exact: true }).click();
  await expect(page.getByRole("article")).toContainText("₹2,000.02");
  const corrected = await saved(page);
  expect(corrected.observations).toHaveLength(2);
  expect(corrected.observations[1].observationId).toBe(
    corrected.observations[0].observationId,
  );
  expect(corrected.observations[1].revision).toBe(2);
  await page
    .getByRole("button", { name: "Update balance for Bank balance" })
    .click();
  await page.getByLabel("Valuation date", { exact: true }).fill("2026-11-01");
  await page.getByLabel("Balance (INR)", { exact: true }).fill("500");
  await page.getByRole("button", { name: "Save changes", exact: true }).click();
  await expect(page.getByRole("article")).toContainText("₹2,000.02");
  expect((await saved(page)).observations).toHaveLength(3);
});

test("W05 archive/restore preserves totals; confirmed dated zero closes, no reopen/delete", async ({
  page,
}) => {
  await open(page);
  await create(page, "Old bank", "1234.56", false, "2026-11-01");
  await page
    .getByRole("button", { name: "Edit item Old bank", exact: true })
    .click();
  await page.getByLabel("Hide from the main list", { exact: false }).check();
  await page.getByRole("button", { name: "Save changes", exact: true }).click();
  await expect(
    page.getByText("Archived balances (1)", { exact: false }),
  ).toBeVisible();
  await expect(page.locator(".wealth-stats")).toContainText("₹1,234.56");
  await page
    .getByRole("button", { name: "Edit item Old bank", exact: true })
    .click();
  await page.getByLabel("Hide from the main list", { exact: false }).uncheck();
  await page.getByRole("button", { name: "Save changes", exact: true }).click();
  await expect(page.locator(".wealth-archived")).toHaveCount(0);
  await page
    .getByRole("button", { name: "Close item Old bank", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Close item with zero", exact: true }),
  ).toBeDisabled();
  await page
    .getByLabel("I confirm closing this item", { exact: false })
    .check();
  await page
    .getByRole("button", { name: "Close item with zero", exact: true })
    .click();
  await expect(page.getByRole("article")).toContainText("Closed");
  await expect(page.locator(".wealth-stats")).toContainText("₹0.00");
  const store = await saved(page);
  expect(store.observations).toHaveLength(2);
  expect(store.observations[0].amountPaise).toBe(123456);
  expect(store.observations[1].amountPaise).toBe(0);
  await expect(
    page.getByRole("button", { name: "Close item Old bank", exact: true }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: /delete|reopen/i }),
  ).toHaveCount(0);
});

test("W05 stale valuations, future date rejection and invalid amount focus retain input", async ({
  page,
}) => {
  await open(page);
  await create(page, "Stale bank", "500", false, "2026-01-01");
  await expect(page.getByRole("article")).toContainText(
    "Stale: more than 35 days old",
  );
  await page
    .getByRole("button", { name: "Update balance for Stale bank" })
    .click();
  await page.getByLabel("Balance (INR)", { exact: true }).fill("-1");
  await page.getByRole("button", { name: "Save changes", exact: true }).click();
  await expect(page.getByLabel("Balance (INR)", { exact: true })).toBeFocused();
  await page.getByLabel("Balance (INR)", { exact: true }).fill("600");
  await page.getByLabel("Valuation date", { exact: true }).fill("2099-01-01");
  await page.getByRole("button", { name: "Save changes", exact: true }).click();
  await expect(
    page.getByLabel("Valuation date", { exact: true }),
  ).toBeFocused();
  await expect(page.getByLabel("Balance (INR)", { exact: true })).toHaveValue(
    "600",
  );
  expect((await saved(page)).observations).toHaveLength(1);
});

test("W06 quota failure is atomic and keeps the initial item form", async ({
  page,
}) => {
  await open(page);
  const before = await finance(page);
  await page.getByRole("button", { name: "Add item", exact: true }).click();
  await page.getByLabel("Item name", { exact: true }).fill("Keep my fields");
  await page.getByLabel("Balance (INR)", { exact: true }).fill("99.99");
  await page.evaluate((key) => {
    const set = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) {
      if (k === key) throw new DOMException("Full", "QuotaExceededError");
      return set.call(this, k, v);
    };
  }, KEY);
  await page.getByRole("button", { name: "Save item", exact: true }).click();
  await expect(
    page.getByRole("alert").filter({ hasText: "storage is full" }),
  ).toBeVisible();
  await expect(page.getByLabel("Item name", { exact: true })).toHaveValue(
    "Keep my fields",
  );
  await expect(page.getByLabel("Balance (INR)", { exact: true })).toHaveValue(
    "99.99",
  );
  expect(
    await page.evaluate((key) => localStorage.getItem(key), KEY),
  ).toBeNull();
  expect(await finance(page)).toEqual(before);
});

test("W06 cross-tab revision changes retain fields; reload is explicit", async ({
  page,
  context,
}) => {
  await open(page);
  await create(page);
  await page
    .getByRole("button", { name: "Update balance for Bank balance" })
    .click();
  await page.getByLabel("Balance (INR)", { exact: true }).fill("1111");
  const other = await context.newPage();
  await open(other);
  await other
    .getByRole("button", { name: "Update balance for Bank balance" })
    .click();
  await other.getByLabel("Balance (INR)", { exact: true }).fill("2222");
  await page.getByRole("button", { name: "Save changes", exact: true }).click();
  await expect(
    other.getByText("Saved net-worth data changed in another tab.", {
      exact: false,
    }),
  ).toBeVisible();
  await expect(other.getByLabel("Balance (INR)", { exact: true })).toHaveValue(
    "2222",
  );
  await expect(
    other.getByRole("button", { name: "Save changes", exact: true }),
  ).toBeDisabled();
  await other
    .getByRole("button", { name: "Reload saved version", exact: true })
    .click();
  await expect(other.getByLabel("Balance (INR)", { exact: true })).toHaveValue(
    "1111.00",
  );
  await other.getByLabel("Balance (INR)", { exact: true }).fill("2222");
  await other
    .getByRole("button", { name: "Save changes", exact: true })
    .click();
  await expect(other.getByRole("article")).toContainText("₹2,222.00");
  expect((await saved(other)).observations).toHaveLength(3);
});

test("W06 corrupt/newer data is never replaced and missing locks are read-only", async ({
  page,
}) => {
  await page.addInitScript((key) => {
    localStorage.setItem(key, "broken");
    Object.defineProperty(navigator, "locks", { value: undefined });
  }, KEY);
  await open(page);
  await expect(
    page.getByRole("alert").filter({ hasText: "not been overwritten" }),
  ).toBeVisible();
  await expect(page.locator(".wealth-stats")).toContainText("Unavailable");
  await expect(
    page.getByRole("button", { name: "Add item", exact: true }),
  ).toBeDisabled();
  expect(await page.evaluate((key) => localStorage.getItem(key), KEY)).toBe(
    "broken",
  );
  await expect(page.getByText("Read-only:", { exact: false })).toBeVisible();
});

test("W06 navigation, cancel/back and demo logins share origin-local wealth", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 950 });
  await open(page);
  await create(page);
  const before = await saved(page);
  await page
    .getByRole("button", { name: "Update balance for Bank balance" })
    .click();
  await page.getByLabel("Balance (INR)", { exact: true }).fill("999");
  await page.goBack();
  await expect(
    page.getByRole("button", { name: "Update balance for Bank balance" }),
  ).toBeFocused();
  expect(await saved(page)).toEqual(before);
  await page.evaluate(() =>
    sessionStorage.setItem(
      "raas_paisa_demo_session",
      JSON.stringify({ name: "Another Demo", email: "another@example.test" }),
    ),
  );
  await page.reload();
  expect(
    await page.evaluate(
      () =>
        JSON.parse(sessionStorage.getItem("raas_paisa_demo_session")!).email,
    ),
  ).toBe("another@example.test");
  await expect(page.getByRole("article")).toContainText("Bank balance");
  await expect(
    page
      .getByRole("navigation", { name: "Mobile workspace navigation" })
      .getByRole("button"),
  ).toHaveCount(4);
  await page
    .getByRole("button", { name: "Open navigation", exact: true })
    .click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Net worth", exact: true })
    .click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

for (const width of [320, 390, 768, 1440])
  for (const theme of ["light", "dark"] as const)
    test(`W06 responsive/keyboard/accessibility ${width}px ${theme}`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 950 });
      await page.emulateMedia({ colorScheme: theme });
      await open(page);
      async function scan() {
        // Inspect settled notifications, not a translucent entrance frame.
        for (const toast of await page
          .locator('[data-sonner-toast][data-visible="true"]')
          .all())
          await expect(toast).toHaveCSS("opacity", "1");
        expect(
          await page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
        ).toBe(true);
        const result = await new AxeBuilder({ page })
          .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
          .analyze();
        expect(result.violations).toEqual([]);
      }
      await scan();
      await page.getByRole("button", { name: "Add item", exact: true }).click();
      await expect(page.getByLabel("Item name", { exact: true })).toBeFocused();
      await scan();
      await page.getByLabel("Item name", { exact: true }).fill("Bank balance");
      await page
        .getByLabel("Balance (INR)", { exact: true })
        .fill("99999999999.99");
      await page
        .getByRole("button", { name: "Save item", exact: true })
        .click();
      await expect(page.getByRole("article")).toBeVisible();
      await scan();
      await page
        .getByRole("button", { name: "Close item Bank balance", exact: true })
        .click();
      await scan();
    });

test("W06 first-entry lazy wealth screen, creation and correction work offline after reload", async ({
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
  await context.setOffline(true);
  await page.reload();
  await page
    .getByRole("button", { name: "View your net worth", exact: false })
    .click();
  await create(page, "Offline bank", "1234.56");
  await page.reload();
  await expect(page.getByRole("article")).toContainText("₹1,234.56");
  await page
    .getByRole("button", { name: "Update balance for Offline bank" })
    .click();
  await page.getByLabel("Balance (INR)", { exact: true }).fill("2345.67");
  await page.getByRole("button", { name: "Save changes", exact: true }).click();
  await expect(page.getByRole("article")).toContainText("₹2,345.67");
  await page.reload();
  expect((await saved(page)).observations).toHaveLength(2);
  await context.setOffline(false);
});

test("W06 missed storage notifications still reject stale writes", async ({
  page,
  context,
}) => {
  await open(page);
  await create(page);
  await page
    .getByRole("button", { name: "Update balance for Bank balance" })
    .click();
  await page.getByLabel("Balance (INR)", { exact: true }).fill("1111");
  const other = await context.newPage();
  await other.addInitScript(() => {
    addEventListener("storage", (e) => e.stopImmediatePropagation(), true);
    addEventListener("focus", (e) => e.stopImmediatePropagation(), true);
  });
  await open(other);
  await other
    .getByRole("button", { name: "Update balance for Bank balance" })
    .click();
  await other.getByLabel("Balance (INR)", { exact: true }).fill("2222");
  await page.getByRole("button", { name: "Save changes", exact: true }).click();
  await expect(page.getByRole("article")).toContainText("₹1,111.00");
  await other
    .getByRole("button", { name: "Save changes", exact: true })
    .click();
  await expect(
    other.getByRole("alert").filter({ hasText: "changed in another tab" }),
  ).toBeVisible();
  await expect(other.getByLabel("Balance (INR)", { exact: true })).toHaveValue(
    "2222",
  );
  expect((await saved(other)).observations).toHaveLength(2);
});

test("W06 a queued shared-lock save guards Back and commits exactly once", async ({
  page,
}) => {
  await open(page);
  await page.getByRole("button", { name: "Add item", exact: true }).click();
  await page.getByLabel("Item name", { exact: true }).fill("Locked bank");
  await page.getByLabel("Balance (INR)", { exact: true }).fill("3333");
  await page.evaluate(() => {
    const win = window as typeof window & { releaseWealthLock?: () => void };
    void navigator.locks.request(
      "raas_paisa_demo_finance_write",
      () =>
        new Promise<void>((resolve) => {
          win.releaseWealthLock = resolve;
        }),
    );
  });
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          !!(window as typeof window & { releaseWealthLock?: () => void })
            .releaseWealthLock,
      ),
    )
    .toBe(true);
  await page.getByRole("button", { name: "Save item", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Saving…", exact: true }),
  ).toBeDisabled();
  await page.evaluate(() => history.back());
  await expect(page).toHaveURL(/#net-worth\/items\/new$/);
  await page.evaluate(() =>
    (
      window as typeof window & { releaseWealthLock?: () => void }
    ).releaseWealthLock?.(),
  );
  await expect(
    page.getByRole("article", { name: "Locked bank", exact: true }),
  ).toBeVisible();
  const store = await saved(page);
  expect(store.revision).toBe(1);
  expect(store.observations).toHaveLength(1);
});

test("W05 stored values after the current date are unknown, not fabricated current zero", async ({
  page,
}) => {
  await open(page);
  await create(page);
  await page.evaluate((key) => {
    const store = JSON.parse(localStorage.getItem(key)!);
    store.observations[0].valuationDate = "2099-01-01";
    localStorage.setItem(key, JSON.stringify(store));
  }, KEY);
  await page.reload();
  await expect(page.getByRole("article")).toContainText("Unknown");
  await expect(
    page.getByText("totals are incomplete, not assumed zero.", {
      exact: false,
    }),
  ).toBeVisible();
  await expect(page.locator(".wealth-stats")).toContainText("known balances");
});

test("late form-entry autofocus preserves an already focused balance and its typed value", async ({
  page,
}) => {
  await open(page);
  await page.evaluate(() => {
    const original = window.requestAnimationFrame.bind(window);
    const pending = new Map<number, FrameRequestCallback>();
    window.requestAnimationFrame = (callback) => {
      if (!callback.toString().includes("[data-wealth-form]"))
        return original(callback);
      const id = original(() => {});
      pending.set(id, callback);
      return id;
    };
    (window as any).__flushWealthEntryFocus = () => {
      const callbacks = [...pending.values()];
      pending.clear();
      callbacks.forEach((callback) => callback(performance.now()));
      return callbacks.length;
    };
  });
  await page.getByRole("button", { name: "Add item", exact: true }).click();
  const name = page.getByLabel("Item name", { exact: true });
  const balance = page.getByLabel("Balance (INR)", { exact: true });
  await name.fill("Focus-safe balance");
  await balance.focus();
  expect(
    await page.evaluate(() => (window as any).__flushWealthEntryFocus()),
  ).toBe(1);
  await expect(balance).toBeFocused();
  await page.keyboard.insertText("1000.01");
  await expect(name).toHaveValue("Focus-safe balance");
  await expect(balance).toHaveValue("1000.01");
  await page.getByRole("button", { name: "Save item", exact: true }).click();
  await expect(
    page.getByRole("article", { name: "Focus-safe balance", exact: true }),
  ).toBeVisible();
  const store = await saved(page);
  expect(store.items).toHaveLength(1);
  expect(store.items[0].name).toBe("Focus-safe balance");
  expect(store.observations).toHaveLength(1);
  expect(store.observations[0].amountPaise).toBe(100001);
});
