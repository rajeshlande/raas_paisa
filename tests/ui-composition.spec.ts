import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
async function start(page: Page) {
  await page.goto("/login");
  await page
    .getByRole("button", { name: "Explore the demo", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Recent transactions" }),
  ).toBeVisible();
}
async function audit(page: Page) {
  await page.evaluate(async () => {
    await Promise.all(
      document
        .getAnimations()
        .filter((a) => a.effect?.getTiming().iterations !== Infinity)
        .map((a) => a.finished.catch(() => {})),
    );
  });
  return new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
    .analyze();
}
async function seed(page: Page) {
  await page.addInitScript(() =>
    localStorage.setItem(
      "raas_paisa_demo_transactions_v1",
      JSON.stringify(
        Array.from({ length: 60 }, (_, i) => ({
          id: `sort-${String(i).padStart(3, "0")}`,
          title: `Entry ${i}`,
          type: i % 2 ? "expense" : "income",
          amount: (i + 1) * 100,
          category: i % 2 ? "Shopping" : "Salary",
          date: `2026-12-${String((i % 7) + 1).padStart(2, "0")}`,
          method: i % 2 ? "Card" : "Bank transfer",
          note: `Note ${i}`,
        })),
      ),
    ),
  );
}
test("desktop sidebar collapses, persists and keeps navigation labelled", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await start(page);
  const toggle = page.getByRole("button", {
    name: "Collapse sidebar",
    exact: true,
  });
  await toggle.click();
  await expect(
    page.getByRole("button", { name: "Expand sidebar", exact: true }),
  ).toBeFocused();
  await expect(
    page.getByRole("button", { name: "Expand sidebar", exact: true }),
  ).toHaveAttribute("aria-expanded", "false");
  expect(
    await page
      .locator("aside.sidebar")
      .evaluate((el) => el.getBoundingClientRect().width),
  ).toBe(72);
  await page.getByRole("button", { name: "Transactions", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "All transactions" }),
  ).toBeVisible();
  expect((await audit(page)).violations).toEqual([]);
  await page.reload();
  await expect(
    page.getByRole("button", { name: "Expand sidebar", exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Expand sidebar", exact: true })
    .click();
  expect(
    await page
      .locator("aside.sidebar")
      .evaluate((el) => el.getBoundingClientRect().width),
  ).toBe(229);
});
test("sorts numeric amounts across pages, resets page and exports the full sorted results", async ({
  page,
}) => {
  await seed(page);
  await start(page);
  await page.getByRole("button", { name: "Transactions", exact: true }).click();
  const rows = page.locator(".transaction-card tbody tr");
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await expect(page.getByText("Page 2 of 3")).toBeVisible();
  await page
    .getByRole("combobox", { name: "Sort transactions", exact: true })
    .selectOption("amount-desc");
  await expect(page.getByText("Page 1 of 3")).toBeVisible();
  await expect(rows.first()).toContainText("Entry 59");
  await expect(page.locator("th[aria-sort]")).toHaveAttribute(
    "aria-sort",
    "descending",
  );
  await expect(page.locator("th[aria-sort]")).toHaveText("Amount");
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await expect(rows.first()).toContainText("Entry 34");
  await expect(rows).toHaveCount(25);
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export CSV", exact: true }).click();
  const stream = await (await download).createReadStream();
  let content = "";
  for await (const chunk of stream!) content += chunk.toString();
  const lines = content.trim().split("\n");
  expect(lines).toHaveLength(61);
  expect(lines[1]).toContain("Entry 59");
  expect(lines[60]).toContain("Entry 0");
  await page.getByRole("button", { name: "Transaction", exact: true }).click();
  await expect(
    page.getByRole("combobox", { name: "Sort transactions", exact: true }),
  ).toHaveValue("title-asc");
  await expect(rows.first()).toContainText("Entry 0");
  await expect(rows.nth(2)).toContainText("Entry 2");
  await expect(
    page.getByRole("button", { name: "Transaction", exact: true }),
  ).toBeFocused();
  await page
    .getByRole("button", { name: "Transaction", exact: true })
    .press("Enter");
  await expect(rows.first()).toContainText("Entry 59");
  await expect(page.locator("th[aria-sort]")).toHaveCount(1);
});
test("read-only details restore focus, then hand off safely to edit and confirmed delete", async ({
  page,
}) => {
  await start(page);
  const trigger = page.getByRole("button", {
    name: "View details for Amazon",
    exact: true,
  });
  await trigger.click();
  let dialog = page.locator('[role="dialog"], [data-transaction-screen]');
  await expect(dialog).toContainText("A few things for home");
  await expect(dialog).toContainText("₹2,499.00");
  await expect(dialog).toContainText("Not synced or backed up.");
  expect((await audit(page)).violations).toEqual([]);
  await page.keyboard.press("Escape");
  await expect(trigger).toBeFocused();
  await trigger.click();
  await dialog
    .getByRole("button", { name: "Edit transaction", exact: true })
    .click();
  await expect(dialog.getByLabel("Description", { exact: true })).toBeFocused();
  await expect(dialog.getByLabel("Description", { exact: true })).toHaveValue(
    "Amazon",
  );
  await dialog.getByLabel("Amount (INR)").fill("2500.50");
  await dialog
    .getByRole("button", { name: "Save changes", exact: true })
    .click();
  await expect(dialog).toHaveCount(0);
  await expect(trigger).toBeFocused();
  await trigger.click();
  await expect(dialog).toContainText("₹2,500.50");
  await dialog
    .getByRole("button", { name: "Delete transaction", exact: true })
    .click();
  await expect(
    dialog.getByRole("button", { name: "Keep transaction", exact: true }),
  ).toBeFocused();
  await dialog
    .getByRole("button", { name: "Keep transaction", exact: true })
    .click();
  await expect(trigger).toBeVisible();
  await trigger.click();
  await dialog
    .getByRole("button", { name: "Delete transaction", exact: true })
    .click();
  await dialog
    .getByRole("button", { name: "Delete transaction", exact: true })
    .click();
  await expect(trigger).toHaveCount(0);
});
test("row action popover supports keyboard, light dismiss and details handoff", async ({
  page,
}) => {
  await start(page);
  const trigger = page.getByRole("button", {
    name: "Actions for Amazon",
    exact: true,
  });
  await trigger.focus();
  await page.keyboard.press("Enter");
  const details = page.getByRole("button", {
    name: "View details",
    exact: true,
  });
  await expect(details).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(details).toBeHidden();
  await expect(trigger).toBeFocused();
  await trigger.press("Enter");
  await page.keyboard.press("Tab");
  await expect(details).toBeFocused();
  await details.press("Enter");
  await expect(
    page.locator('[role="dialog"], [data-transaction-screen]'),
  ).toContainText("A few things for home");
  await page.keyboard.press("Escape");
  await expect(trigger).toBeFocused();
});
for (const width of [320, 390, 768, 1440])
  test(`chart data, sorting and entry details fit ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await start(page);
    await page
      .getByRole("button", {
        name: width <= 700 ? "Mobile insights" : "Insights",
        exact: true,
      })
      .click();
    await page.getByText("View cash flow data", { exact: true }).click();
    const chart = page.getByRole("table", {
      name: "Monthly cash flow in Indian rupees",
      exact: true,
    });
    await expect(chart.locator("tbody tr")).toHaveCount(6);
    await expect(chart).toContainText("₹1,00,000.00");
    await page
      .getByRole("combobox", { name: "Cash flow period" })
      .selectOption("3");
    await expect(chart.locator("tbody tr")).toHaveCount(3);
    await page.getByText("View spending data", { exact: true }).click();
    await expect(
      page.getByRole("table", { name: /Expenses by category/ }),
    ).toContainText("Bills & utilities");
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    expect((await audit(page)).violations).toEqual([]);
    await page
      .getByRole("button", {
        name: width <= 700 ? "Mobile transactions" : "Transactions",
        exact: true,
      })
      .click();
    await page
      .getByRole("combobox", { name: "Sort transactions", exact: true })
      .selectOption("amount-desc");
    if (width <= 700) {
      await expect(page.locator(".mobile-transaction").first()).toHaveAttribute(
        "aria-label",
        "Monthly salary",
      );
    } else {
      await expect(
        page.locator(".transaction-card tbody tr").first(),
      ).toContainText("Monthly salary");
    }
    await page
      .getByRole("button", {
        name: "View details for Monthly salary",
        exact: true,
      })
      .click();
    await expect(
      page.locator('[role="dialog"], [data-transaction-screen]'),
    ).toContainText("December salary");
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    expect((await audit(page)).violations).toEqual([]);
    await page.screenshot({
      path: `screenshots/ui-entry-details-${width}.png`,
      fullPage: true,
    });
    await page.keyboard.press("Escape");
    await page
      .getByRole("button", {
        name: width <= 700 ? "Mobile overview" : "Overview",
        exact: true,
      })
      .click();
    if (width === 1440)
      await page
        .getByRole("button", { name: "Collapse sidebar", exact: true })
        .click();
    await page.screenshot({
      path: `screenshots/ui-overview-${width}.png`,
      fullPage: true,
    });
  });

test("a saved collapsed desktop preference leaves mobile navigation fully labelled", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() =>
    localStorage.setItem("raas_paisa_demo_sidebar_collapsed_v1", "true"),
  );
  await start(page);
  await expect(
    page.getByRole("button", { name: "Expand sidebar", exact: true }),
  ).toBeHidden();
  await page
    .getByRole("button", { name: "Open navigation", exact: true })
    .click();
  const drawer = page.getByRole("dialog", { name: "Workspace navigation" });
  await expect(
    drawer.getByRole("button", { name: "Configuration", exact: true }),
  ).toContainText("Configuration");
  await drawer
    .getByRole("button", { name: "Configuration", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Configure your workspace." }),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});

for (const width of [390, 1440]) {
  test(`sidebar promotional card is removed while navigation remains usable at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await start(page);
    if (width < 701)
      await page
        .getByRole("button", { name: "Open navigation", exact: true })
        .click();
    await expect(page.locator(".sidebar-tip")).toHaveCount(0);
    await expect(
      page.getByRole("button", { name: "Log your first step", exact: true }),
    ).toHaveCount(0);
    await expect(
      page.getByText("A small habit.", { exact: false }),
    ).toHaveCount(0);
    await page
      .getByRole("button", { name: "Configuration", exact: true })
      .click();
    await expect(
      page.getByRole("heading", {
        name: "Configure your workspace.",
        exact: true,
      }),
    ).toBeVisible();
  });
}
