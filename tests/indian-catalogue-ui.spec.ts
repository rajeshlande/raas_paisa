// The category library is on demand in Categories, not mixed into the payment section.
// Source completeness/eligibility policy remains in indian-category-master.spec.ts.
import { test, expect } from "@playwright/test";
import { DEFAULT_CONFIGURATION } from "../lib/configuration";
test("payment section does not automatically expose or activate catalogue/category controls", async ({
  page,
}) => {
  await page.goto("/login");
  await page
    .getByRole("button", { name: "Explore the demo", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Configuration", exact: true })
    .click();
  await expect(
    page.getByRole("region", {
      name: "Payment methods configuration",
      exact: true,
    }),
  ).toBeVisible();
  await expect(
    page.getByText("Browse Indian category master", { exact: true }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Add category", exact: true }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("button", {
      name: "Preview subcategory upgrade",
      exact: true,
    }),
  ).toHaveCount(0);
  expect(
    await page.evaluate(() =>
      localStorage.getItem("raas_paisa_demo_configuration_v1"),
    ),
  ).toBeNull();
});
test("previously activated catalogue categories remain transaction choices after redesign", async ({
  page,
}) => {
  const config = structuredClone(DEFAULT_CONFIGURATION);
  config.expense.categories.push({
    id: "retained-vegetables",
    name: "Vegetables",
    active: true,
    previousNames: [],
  });
  await page.addInitScript(
    (config) =>
      localStorage.setItem(
        "raas_paisa_demo_configuration_v1",
        JSON.stringify(config),
      ),
    config,
  );
  await page.goto("/login");
  await page
    .getByRole("button", { name: "Explore the demo", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Add transaction", exact: true })
    .click();
  await page
    .getByRole("combobox", { name: "Category", exact: true })
    .fill("Vegetables");
  await expect(
    page.getByRole("option", { name: "Vegetables", exact: true }),
  ).toBeVisible();
});
