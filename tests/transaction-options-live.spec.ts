import { test, expect, type Page } from "@playwright/test";
import { configurationPage, seedTaxonomy } from "./fixtures/taxonomy-workspace";

async function enter(page: Page) {
  await page.goto("/login");
  await page
    .getByRole("button", { name: "Explore the demo", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Recent transactions" }),
  ).toBeVisible();
}
for (const upgraded of [false, true]) {
  test(`open Add receives real Configuration saves from another tab, format ${upgraded ? 2 : 1}`, async ({
    page,
    context,
  }) => {
    await enter(page);
    if (upgraded) {
      await seedTaxonomy(page);
      await page.getByRole("button", { name: "Overview", exact: true }).click();
    }
    await page
      .getByRole("button", { name: "Add transaction", exact: true })
      .click();
    await page
      .getByLabel("Description", { exact: true })
      .fill("Keep this draft");
    await page.getByLabel("Amount (INR)", { exact: true }).fill("123.45");
    const other = await context.newPage();
    await enter(other);
    await configurationPage(other);
    await other
      .getByRole("button", { name: "Review 21-method setup", exact: true })
      .click();
    await other
      .getByRole("button", { name: /^Add \d+ missing methods$/ })
      .click();
    await expect(other.getByRole("dialog")).toHaveCount(0);
    await expect(other.locator('[data-config-name="Cheque"]')).toBeVisible();
    await other
      .getByRole("navigation", { name: "Configuration sections", exact: true })
      .getByRole("button", { name: /^Categories/ })
      .click();
    await other
      .getByRole("button", { name: "Add category", exact: true })
      .click();
    await other
      .getByLabel("Category name", { exact: true })
      .fill("Live saved groceries");
    await other
      .locator("[data-entry-screen]")
      .getByRole("button", { name: "Add category", exact: true })
      .click();
    await expect(other.locator("[data-entry-screen]")).toHaveCount(0);
    await page.bringToFront();
    await expect(
      page.getByRole("status").filter({ hasText: "Saved choices updated" }),
    ).toBeVisible();
    const method = page.getByRole("combobox", {
      name: "Payment method",
      exact: true,
    });
    await method.fill("Cheque");
    await expect(
      page.getByRole("option", { name: "Cheque", exact: true }),
    ).toBeVisible();
    await method.press("Enter");
    const category = page.getByRole("combobox", {
      name: "Category",
      exact: true,
    });
    await category.fill("Live saved");
    await expect(
      page.getByRole("option", { name: "Live saved groceries", exact: true }),
    ).toBeVisible();
    await category.press("Enter");
    await expect(page.getByLabel("Description", { exact: true })).toHaveValue(
      "Keep this draft",
    );
    await expect(page.getByLabel("Amount (INR)", { exact: true })).toHaveValue(
      "123.45",
    );
    if (upgraded) {
      const before = await page.evaluate(() =>
        localStorage.getItem("raas_paisa_demo_workspace_v2"),
      );
      await page
        .getByRole("button", { name: "Add transaction", exact: true })
        .click();
      await expect(
        page
          .getByRole("alert")
          .filter({ hasText: "Your entry couldn’t be saved." }),
      ).toContainText("Workspace changed in another tab");
      await expect(page.getByLabel("Description", { exact: true })).toHaveValue(
        "Keep this draft",
      );
      expect(
        await page.evaluate(() =>
          localStorage.getItem("raas_paisa_demo_workspace_v2"),
        ),
      ).toBe(before);
    }
    await page.getByRole("button", { name: "Income", exact: true }).click();
    await method.fill("Cheque");
    await expect(
      page.getByRole("option", { name: "Cheque", exact: true }),
    ).toHaveCount(0);
    await method.press("Escape");
    await page.getByRole("button", { name: "Cancel", exact: true }).click();
    await page
      .getByRole("button", { name: "Add transaction", exact: true })
      .click();
    await method.fill("Cheque");
    await expect(
      page.getByRole("option", { name: "Cheque", exact: true }),
    ).toBeVisible();
    await other.close();
  });
}
