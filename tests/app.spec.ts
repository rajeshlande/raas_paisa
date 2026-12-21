import { test, expect } from "@playwright/test";
const demo = async (page: import("@playwright/test").Page) => {
  await page.goto("/login");
  await page
    .getByRole("button", { name: "Explore the demo", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Recent transactions" }),
  ).toBeVisible();
};
test("signup, validation, logout and simulated password-reset screens", async ({
  page,
}) => {
  await page.goto("/signup");
  await page
    .getByRole("button", { name: "Create demo account", exact: true })
    .click();
  await expect(page.getByText("Please enter your name.")).toBeVisible();
  await page.getByLabel("Full name").fill("Test Person");
  await page.getByLabel("Email address").fill("test@example.com");
  await page
    .locator('input[autocomplete="new-password"]')
    .fill("made-up-password");
  await page
    .getByRole("button", { name: "Create demo account", exact: true })
    .click();
  await expect(page).toHaveURL(/dashboard/);
  await expect(
    page.getByText("Your recorded income and expenses, in one place."),
  ).toBeVisible();
  await page.getByRole("button", { name: "Log out", exact: true }).click();
  await expect(page).toHaveURL(/login/);
  await page
    .getByRole("button", { name: "Forgot password?", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Forgot your password?", exact: true }),
  ).toBeVisible();
  await page.getByLabel("Email address").fill("test@example.com");
  await page
    .getByRole("button", { name: "Preview password reset", exact: true })
    .click();
  await expect(
    page.getByText("No email was sent", { exact: false }),
  ).toBeVisible();
  expect(
    await page.evaluate(() => JSON.stringify(sessionStorage)),
  ).not.toContain("made-up-password");
});
test("protected demo route and explicit demo login", async ({ page }) => {
  await page.goto("/dashboard");
  await expect(page).toHaveURL(/login/);
  await page.getByLabel("Email address").fill("demo@example.com");
  await page
    .locator('input[autocomplete="current-password"]')
    .fill("fakedemo123");
  await page
    .getByRole("button", { name: "Log in to demo", exact: true })
    .click();
  await expect(page).toHaveURL(/dashboard/);
  await expect(
    page.getByRole("heading", { name: "Recent transactions" }),
  ).toBeVisible();
});
test("add, edit, filter, export, persistence and delete", async ({ page }) => {
  await demo(page);
  await page
    .getByRole("button", { name: "Add transaction", exact: true })
    .click();
  const dialog = page.locator('[role="dialog"], [data-transaction-screen]');
  await dialog
    .getByRole("button", { name: "Add transaction", exact: true })
    .click();
  await expect(dialog.locator("#entry-title-error")).toBeVisible();
  await dialog.getByLabel("Description", { exact: true }).fill("Test coffee");
  await dialog.getByLabel("Amount (INR)").fill("123.45");
  await dialog.getByLabel("Date", { exact: true }).fill("2026-12-07");
  await dialog.getByLabel("A little note", { exact: false }).fill("Test note");
  await dialog
    .getByRole("button", { name: "Add transaction", exact: true })
    .click();
  await expect(dialog).toHaveCount(0);
  await page.getByLabel("Search transactions").fill("Test coffee");
  await expect(
    page.getByRole("row").filter({ hasText: "Test coffee" }),
  ).toContainText("₹123.45");
  await page.getByRole("button", { name: "Actions for Test coffee" }).click();
  await page
    .getByRole("button", { name: "Edit transaction", exact: true })
    .click();
  await dialog.getByLabel("Amount (INR)").fill("250.50");
  await dialog
    .getByRole("button", { name: "Save changes", exact: true })
    .click();
  await expect(dialog).toHaveCount(0);
  await expect(
    page.getByRole("row").filter({ hasText: "Test coffee" }),
  ).toContainText("₹250.50");
  await page.reload();
  await page.getByLabel("Search transactions").fill("Test coffee");
  await expect(
    page.getByRole("row").filter({ hasText: "Test coffee" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Transactions", exact: true }).click();
  await page.getByLabel("Search transactions").fill("Test coffee");
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export CSV", exact: true }).click();
  expect((await download).suggestedFilename()).toBe("raas paisa-2026-12.csv");
  await page.getByRole("button", { name: "Actions for Test coffee" }).click();
  await page
    .getByRole("button", { name: "Delete transaction", exact: true })
    .click();
  await dialog
    .getByRole("button", { name: "Delete transaction", exact: true })
    .click();
  await expect(
    page.getByRole("row").filter({ hasText: "Test coffee" }),
  ).toHaveCount(0);
  await expect(page.getByText("No matching transactions.")).toBeVisible();
});
test("month filters, category filters and insight calculations", async ({
  page,
}) => {
  await demo(page);
  await page.getByRole("button", { name: "Transactions", exact: true }).click();
  await page.getByRole("button", { name: "Income", exact: true }).click();
  await expect(page.locator("tbody tr")).toHaveCount(2);
  await page.getByRole("button", { name: "Expenses", exact: true }).click();
  await expect(page.locator("tbody tr")).toHaveCount(8);
  await page.getByRole("button", { name: "Filters", exact: true }).click();
  await page.getByLabel("Filter by category").selectOption("Shopping");
  await expect(page.locator("tbody tr")).toHaveCount(1);
  await expect(page.locator("tbody")).toContainText("Amazon");
  await page.getByRole("button", { name: "Insights", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "The details behind your spending" }),
  ).toBeVisible();
  await page
    .getByLabel("Reporting month", { exact: true })
    .selectOption("2026-11");
  await expect(
    page
      .locator(".stat-card")
      .filter({
        has: page.locator(".stat-top").getByText("Expenses", { exact: true }),
      })
      .locator(".stat-value"),
  ).toHaveText("₹32,200");
  await page.getByLabel("Cash flow period").selectOption("3");
});
test("mobile layout, navigation and entry page", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await demo(page);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page
    .getByRole("button", { name: "Open navigation", exact: true })
    .click();
  await page.getByRole("button", { name: "Insights", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "See the bigger picture." }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Add transaction", exact: true })
    .click();
  await expect(
    page.locator('[role="dialog"], [data-transaction-screen]'),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.getByRole("button", { name: "Back to transactions" }).click();
  await page.screenshot({ path: "screenshots/mobile.png", fullPage: true });
});
