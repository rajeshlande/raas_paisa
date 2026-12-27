// Payment section regression coverage; the complete hub exposes Categories separately.
import { test, expect, type Page } from "@playwright/test";
async function enter(page: Page) {
  await page.goto("/login");
  await page
    .getByRole("button", { name: "Explore the demo", exact: true })
    .click();
  if ((page.viewportSize()?.width ?? 1440) < 701)
    await page
      .getByRole("button", { name: "Open navigation", exact: true })
      .click();
  await page
    .getByRole("button", { name: "Configuration", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Payment Methods List", exact: true }),
  ).toBeVisible();
}
async function add(page: Page, name: string) {
  await page
    .getByRole("button", { name: "Add payment method", exact: true })
    .click();
  await page.getByLabel("Payment method name", { exact: true }).fill(name);
  await page.getByRole("button", { name: "Add method", exact: true }).click();
  await expect(page.locator("[data-entry-screen]")).toHaveCount(0);
}
test("custom expense methods persist, feed forms and remain type scoped", async ({
  page,
}) => {
  await enter(page);
  await add(page, "Custom wallet");
  await page
    .getByRole("button", { name: "Add payment method", exact: true })
    .click();
  await page.getByLabel("Payment method name").fill(" custom WALLET ");
  await page.getByRole("button", { name: "Add method", exact: true }).click();
  await expect(
    page.locator("[data-entry-screen]").getByRole("alert"),
  ).toContainText("already used");
  await page.getByRole("button", { name: "Cancel", exact: true }).click();
  await page.getByRole("button", { name: "Income", exact: true }).click();
  await expect(page.locator('[data-config-name="Custom wallet"]')).toHaveCount(
    0,
  );
  await page.getByRole("button", { name: "Overview", exact: true }).click();
  await page
    .getByRole("button", { name: "Add transaction", exact: true })
    .click();
  await page
    .getByRole("combobox", { name: "Payment method", exact: true })
    .fill("Custom wallet");
  await expect(
    page.getByRole("option", { name: "Custom wallet", exact: true }),
  ).toBeVisible();
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");
  await page.reload();
  await page
    .getByRole("button", { name: "Configuration", exact: true })
    .click();
  await expect(
    page.locator('[data-config-name="Custom wallet"]'),
  ).toBeVisible();
});
test("editing/archiving used methods preserves recorded transaction labels", async ({
  page,
}) => {
  await enter(page);
  await page
    .getByRole("button", { name: "Edit payment method Card", exact: true })
    .click();
  await page.getByLabel("Payment method name").fill("My card");
  await page
    .getByRole("button", { name: "Save method name", exact: true })
    .click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(
    page.getByRole("button", {
      name: "Delete payment method My card",
      exact: true,
    }),
  ).toBeDisabled();
  await page
    .getByRole("button", {
      name: "Archive payment method My card",
      exact: true,
    })
    .click();
  await page
    .getByRole("button", { name: "Archive method", exact: true })
    .click();
  await expect(page.locator('[data-config-name="My card"]')).toHaveCount(0);
  await page.getByRole("checkbox", { name: "Show archived methods" }).check();
  await expect(page.locator('[data-config-name="My card"]')).toContainText(
    "Archived",
  );
  await page.getByRole("button", { name: "Transactions", exact: true }).click();
  await page.getByLabel("Search transactions").fill("Amazon");
  await expect(page.locator(".transaction-card tbody")).toContainText("Card");
  await page
    .getByRole("button", { name: "Actions for Amazon", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Edit transaction", exact: true })
    .click();
  await expect(
    page.getByRole("combobox", { name: "Payment method", exact: true }),
  ).toHaveValue("Card");
  await page.getByLabel("Amount (INR)", { exact: true }).fill("2499.50");
  await page.getByRole("button", { name: "Save changes", exact: true }).click();
  await expect(page.locator("[data-transaction-screen]")).toHaveCount(0);
});
test("income method edit/delete confirms and remains independent", async ({
  page,
}) => {
  await enter(page);
  await page.getByRole("button", { name: "Income", exact: true }).click();
  await add(page, "Cheque");
  await page
    .getByRole("button", { name: "Edit payment method Cheque", exact: true })
    .click();
  await page.getByLabel("Payment method name").fill("My cheque");
  await page
    .getByRole("button", { name: "Save method name", exact: true })
    .click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page
    .getByRole("button", {
      name: "Delete payment method My cheque",
      exact: true,
    })
    .click();
  await page.getByRole("button", { name: "Cancel", exact: true }).click();
  await expect(page.locator('[data-config-name="My cheque"]')).toBeVisible();
  await page
    .getByRole("button", {
      name: "Delete payment method My cheque",
      exact: true,
    })
    .click();
  await page
    .getByRole("button", { name: "Delete method", exact: true })
    .click();
  await expect(page.locator('[data-config-name="My cheque"]')).toHaveCount(0);
  await page.getByRole("button", { name: "Expense", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Edit payment method Card", exact: true }),
  ).toBeVisible();
});
test("payment section is responsive and keeps category controls separate", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await enter(page);
  await expect(
    page.getByRole("button", { name: "Add category", exact: true }),
  ).toHaveCount(0);
  await expect(
    page.getByText("Browse Indian category master", { exact: true }),
  ).toHaveCount(0);
  await add(page, "A custom long payment method name");
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});
test("malformed configuration is never replaced by the payment preset", async ({
  page,
}) => {
  await page.addInitScript(() =>
    localStorage.setItem("raas_paisa_demo_configuration_v1", "broken data"),
  );
  await enter(page);
  await expect(
    page.getByRole("button", { name: "Add payment method", exact: true }),
  ).toBeDisabled();
  await expect(
    page.getByRole("button", { name: "Review 21-method setup", exact: true }),
  ).toBeDisabled();
  expect(
    await page.evaluate(() =>
      localStorage.getItem("raas_paisa_demo_configuration_v1"),
    ),
  ).toBe("broken data");
});
