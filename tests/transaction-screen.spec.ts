import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
for (const width of [320, 390, 768, 1440])
  for (const theme of ["light", "dark"] as const) {
    test(`transaction is an individual ${theme} page at ${width}px`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 740 });
      await page.emulateMedia({ colorScheme: theme });
      await page.goto("/login");
      await page
        .getByRole("button", { name: "Explore the demo", exact: true })
        .click();
      await expect(
        page.getByRole("heading", { name: "Recent transactions" }),
      ).toBeVisible();
      const entryCount = await page.evaluate(() =>
        localStorage.getItem("raas_paisa_demo_transactions_v1"),
      );
      await page
        .getByRole("button", {
          name: width <= 700 ? "Quick add transaction" : "Add transaction",
          exact: true,
        })
        .click();
      const screen = page.getByRole("main", {
        name: "Add transaction",
        exact: true,
      });
      await expect(screen).toBeVisible();
      await expect(page).toHaveURL(/#add-transaction$/);
      await expect(page).toHaveTitle("Add transaction | raas paisa");
      await expect(page.getByRole("dialog")).toHaveCount(0);
      await expect(page.locator(".dialog-overlay")).toHaveCount(0);
      await expect(page.getByRole("main")).toHaveCount(1);
      await expect(
        page.getByRole("heading", { name: "Recent transactions" }),
      ).toBeHidden();
      await expect(
        screen.getByLabel("Description", { exact: true }),
      ).toBeFocused();
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth > innerWidth,
        ),
      ).toBe(false);
      expect(
        (
          await new AxeBuilder({ page })
            .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
            .analyze()
        ).violations,
      ).toEqual([]);
      await screen
        .getByLabel("Description", { exact: true })
        .fill("Not saved on back");
      await page.screenshot({
        path: `screenshots/transaction-page-${theme}-${width}.png`,
        fullPage: true,
      });
      await page.goBack();
      await expect(screen).toHaveCount(0);
      await expect(
        page.getByRole("heading", { name: "Recent transactions" }),
      ).toBeVisible();
      expect(
        await page.evaluate(() =>
          localStorage.getItem("raas_paisa_demo_transactions_v1"),
        ),
      ).toBe(entryCount);
      await page
        .getByRole("button", {
          name: width <= 700 ? "Quick add transaction" : "Add transaction",
          exact: true,
        })
        .click();
      await expect(
        screen.getByLabel("Description", { exact: true }),
      ).toHaveValue("");
      await screen.getByRole("button", { name: "Cancel", exact: true }).click();
      await expect(screen).toHaveCount(0);
      await expect(page).not.toHaveURL(/#add-transaction$/);
    });
  }

test("editing replaces details with a dedicated page and Cancel keeps the original entry", async ({
  page,
}) => {
  await page.goto("/login");
  await page
    .getByRole("button", { name: "Explore the demo", exact: true })
    .click();
  await page
    .getByRole("button", { name: "View details for Amazon", exact: true })
    .click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Edit transaction", exact: true })
    .click();
  const screen = page.getByRole("main", {
    name: "Edit transaction",
    exact: true,
  });
  await expect(screen).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page).toHaveURL(/#edit-transaction$/);
  await expect(screen.getByLabel("Amount (INR)")).toHaveValue("2499.00");
  await screen.getByLabel("Amount (INR)").fill("1");
  await page
    .getByRole("button", { name: "Back to transactions", exact: true })
    .click();
  await expect(screen).toHaveCount(0);
  await expect(page).not.toHaveURL(/#edit-transaction$/);
  await page
    .getByRole("button", { name: "View details for Amazon", exact: true })
    .click();
  await expect(page.getByRole("dialog")).toContainText("₹2,499.00");
});
