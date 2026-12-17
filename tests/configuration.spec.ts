import { test, expect, type Locator } from "@playwright/test";
async function selectOption(scope: Locator, label: string, name: string) {
  await scope.getByRole("combobox", { name: label, exact: true }).fill(name);
  await scope.getByRole("option", { name, exact: true }).click();
}
const enter = async (page: import("@playwright/test").Page) => {
  await page.goto("/login");
  await page
    .getByRole("button", { name: "Explore the demo", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Configuration", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "A little setup. A better fit." }),
  ).toBeVisible();
};
const option = (page: import("@playwright/test").Page, name: string) =>
  page
    .locator(".config-option")
    .filter({ has: page.getByText(name, { exact: true }) });
async function add(
  page: import("@playwright/test").Page,
  kind: "category" | "payment method",
  name: string,
) {
  await page.getByRole("button", { name: `Add ${kind}`, exact: true }).click();
  await page.getByLabel("Option name").fill(name);
  await page.getByRole("button", { name: "Add option", exact: true }).click();
  await expect(
    page.locator('[role="dialog"], [data-transaction-screen]'),
  ).toHaveCount(0);
}
test("custom expense lists feed entry forms, type switching and persist on reload", async ({
  page,
}) => {
  await enter(page);
  await add(page, "category", "Education");
  await add(page, "payment method", "Digital wallet");
  await page.getByRole("button", { name: "Add category", exact: true }).click();
  await page.getByLabel("Option name").fill(" education ");
  await page.getByRole("button", { name: "Add option", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText("already used");
  await page.getByRole("button", { name: "Cancel", exact: true }).click();
  await page.getByRole("button", { name: "Income", exact: true }).click();
  await expect(option(page, "Education")).toHaveCount(0);
  await page.getByRole("button", { name: "Overview", exact: true }).click();
  await page
    .getByRole("button", { name: "Add transaction", exact: true })
    .click();
  const dialog = page.locator('[role="dialog"], [data-transaction-screen]');
  await selectOption(dialog, "Category", "Education");
  await selectOption(dialog, "Payment method", "Digital wallet");
  await dialog.getByRole("button", { name: "Income", exact: true }).click();
  await dialog.getByLabel("Category", { exact: true }).fill("Education");
  await expect(
    dialog.getByRole("option", { name: "Education", exact: true }),
  ).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(
    dialog.getByLabel("Payment method", { exact: true }),
  ).toHaveValue("UPI");
  await dialog.getByRole("button", { name: "Expense", exact: true }).click();
  await dialog
    .getByLabel("Description", { exact: true })
    .fill("Evening course");
  await dialog.getByLabel("Amount (INR)", { exact: true }).fill("450.25");
  await dialog.getByLabel("Date", { exact: true }).fill("2026-12-07");
  await selectOption(dialog, "Category", "Education");
  await selectOption(dialog, "Payment method", "Digital wallet");
  await dialog
    .getByRole("button", { name: "Add transaction", exact: true })
    .click();
  await page.getByLabel("Search transactions").fill("Evening course");
  await expect(page.locator(".transaction-card tbody")).toContainText(
    "Digital wallet",
  );
  await page.reload();
  await page
    .getByRole("button", { name: "Configuration", exact: true })
    .click();
  await expect(option(page, "Education")).toBeVisible();
  await expect(option(page, "Digital wallet")).toBeVisible();
});
test("renaming and archiving preserve historical transaction labels and edits", async ({
  page,
}) => {
  await enter(page);
  await page
    .getByRole("button", { name: "Rename Shopping", exact: true })
    .click();
  await page.getByLabel("Option name").fill("Home purchases");
  await page.getByRole("button", { name: "Save name", exact: true }).click();
  await expect(option(page, "Home purchases")).toContainText(
    "2 recorded transactions",
  );
  await expect(
    page.getByRole("button", { name: "Delete Home purchases", exact: true }),
  ).toBeDisabled();
  await page
    .getByRole("button", { name: "Archive Home purchases", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Archive option", exact: true })
    .click();
  await expect(option(page, "Home purchases")).toHaveCount(0);
  await page.getByRole("checkbox", { name: "Show archived options" }).check();
  await expect(option(page, "Home purchases")).toContainText("Archived");
  await page.getByRole("button", { name: "Rename Card", exact: true }).click();
  await page.getByLabel("Option name").fill("Credit card");
  await page.getByRole("button", { name: "Save name", exact: true }).click();
  await page.getByRole("button", { name: "Transactions", exact: true }).click();
  await page.getByLabel("Search transactions").fill("Amazon");
  await expect(page.locator(".transaction-card tbody")).toContainText(
    "Shopping",
  );
  await expect(page.locator(".transaction-card tbody")).toContainText("Card");
  await page
    .getByRole("button", { name: "Actions for Amazon", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Edit transaction", exact: true })
    .click();
  const dialog = page.locator('[role="dialog"], [data-transaction-screen]');
  await expect(dialog.getByLabel("Category", { exact: true })).toHaveValue(
    "Shopping",
  );
  await expect(
    dialog.getByLabel("Payment method", { exact: true }),
  ).toHaveValue("Card");
  await dialog.getByLabel("Category", { exact: true }).click();
  await expect(
    dialog.getByRole("option", {
      name: "Shopping (recorded label)",
      exact: true,
    }),
  ).toHaveCount(1);
  await page.keyboard.press("Escape");
  await dialog.getByLabel("Amount (INR)", { exact: true }).fill("2499.50");
  await dialog
    .getByRole("button", { name: "Save changes", exact: true })
    .click();
  await expect(dialog).toHaveCount(0);
  await expect(page.locator(".transaction-card tbody")).toContainText(
    "Shopping",
  );
  await page
    .getByRole("button", { name: "Configuration", exact: true })
    .click();
  await page.getByRole("checkbox", { name: "Show archived options" }).check();
  await page
    .getByRole("button", { name: "Restore Home purchases", exact: true })
    .click();
  await expect(option(page, "Home purchases")).toContainText("Active");
});
test("income payment methods can be added, renamed and deleted independently", async ({
  page,
}) => {
  await enter(page);
  await page.getByRole("button", { name: "Income", exact: true }).click();
  await add(page, "payment method", "Cheque");
  await page
    .getByRole("button", { name: "Rename Cheque", exact: true })
    .click();
  await page.getByLabel("Option name").fill("Bank cheque");
  await page.getByRole("button", { name: "Save name", exact: true }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.reload();
  await page
    .getByRole("button", { name: "Configuration", exact: true })
    .click();
  await page.getByRole("button", { name: "Income", exact: true }).click();
  await expect(option(page, "Bank cheque")).toBeVisible();
  await page
    .getByRole("button", { name: "Delete Bank cheque", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Delete option", exact: true })
    .click();
  await expect(option(page, "Bank cheque")).toHaveCount(0);
  await page.getByRole("button", { name: "Expense", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Rename Card", exact: true }),
  ).toBeVisible();
});
test("configuration is responsive on mobile", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/login");
  await page
    .getByRole("button", { name: "Explore the demo", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Open navigation", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Configuration", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "A little setup. A better fit." }),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await add(page, "category", "Courses & professional development");
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.screenshot({
    path: "screenshots/configuration-mobile.png",
    fullPage: true,
  });
});
test("malformed saved configuration is not silently replaced", async ({
  page,
}) => {
  await page.addInitScript(() =>
    localStorage.setItem("raas_paisa_demo_configuration_v1", "broken data"),
  );
  await enter(page);
  await expect(
    page.getByRole("button", { name: "Add category", exact: true }),
  ).toBeDisabled();
  expect(
    await page.evaluate(() =>
      localStorage.getItem("raas_paisa_demo_configuration_v1"),
    ),
  ).toBe("broken data");
});
