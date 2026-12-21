import { test, expect } from "@playwright/test";
import { DEFAULT_CONFIGURATION } from "../lib/configuration";
import {
  configurationPage,
  seedTaxonomy,
  mutateTaxonomyFixture,
} from "./fixtures/taxonomy-workspace";

for (const width of [390, 1440]) {
  for (const upgraded of [false, true]) {
    test(`Add reads latest ${upgraded ? "upgraded" : "legacy"} saved choices at ${width}px without a reload`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 844 });
      await page.goto("/login");
      await page
        .getByRole("button", { name: "Explore the demo", exact: true })
        .click();
      await expect(
        page.getByRole("heading", { name: "Recent transactions" }),
      ).toBeVisible();
      if (upgraded) {
        await seedTaxonomy(page);
        if (width < 701)
          await page
            .getByRole("button", { name: "Open navigation", exact: true })
            .click();
        await page
          .getByRole("button", { name: "Overview", exact: true })
          .click();
      }
      // Simulate saved storage arriving before the query's storage/focus refresh.
      // Same-document writes intentionally emit no synthetic storage event.
      const config = structuredClone(DEFAULT_CONFIGURATION);
      for (const type of ["income", "expense"] as const) {
        for (const kind of ["categories", "methods"] as const) {
          config[type][kind].push({
            id: `${type}-${kind}-fresh`,
            name: `Fresh ${type} ${kind}`,
            active: true,
            previousNames: [],
          });
          config[type][kind].push({
            id: `${type}-${kind}-archived`,
            name: `Archived ${type} ${kind}`,
            active: false,
            previousNames: [],
          });
        }
      }
      if (upgraded) {
        await mutateTaxonomyFixture(
          page,
          (workspace) => {
            for (const type of ["income", "expense"] as const) {
              for (const kind of ["categories", "methods"] as const) {
                workspace.configuration.data[type][kind].push(
                  ...config[type][kind].slice(-2).map((entry) => ({
                    ...entry,
                    ...(type === "expense" && kind === "categories"
                      ? { subcategories: [] }
                      : {}),
                  })),
                );
              }
            }
            return workspace;
          },
          false,
        );
      } else {
        await page.evaluate(
          (value) =>
            localStorage.setItem(
              "raas_paisa_demo_configuration_v1",
              JSON.stringify(value),
            ),
          config,
        );
      }
      const before = await page.evaluate(() =>
        Object.fromEntries(
          Object.keys(localStorage).map((k) => [k, localStorage.getItem(k)]),
        ),
      );
      await page
        .getByRole("button", {
          name: width < 701 ? "Quick add transaction" : "Add transaction",
          exact: true,
        })
        .click();
      await expect(
        page.getByRole("main", { name: "Add transaction", exact: true }),
      ).toBeVisible();
      for (const type of ["expense", "income"] as const) {
        await page
          .getByRole("button", {
            name: type === "expense" ? "Expense" : "Income",
            exact: true,
          })
          .click();
        for (const [kind, label] of [
          ["categories", "Category"],
          ["methods", "Payment method"],
        ] as const) {
          const select = page.getByRole("combobox", {
            name: label,
            exact: true,
          });
          await select.fill("Fresh");
          await expect(
            page.getByRole("option", {
              name: `Fresh ${type} ${kind}`,
              exact: true,
            }),
          ).toBeVisible();
          await expect(
            page.getByRole("option", {
              name: `Fresh ${type === "expense" ? "income" : "expense"} ${kind}`,
              exact: true,
            }),
          ).toHaveCount(0);
          await select.fill("Archived");
          await expect(
            page.getByText("No matching options. Try another search.", {
              exact: true,
            }),
          ).toBeVisible();
          await select.fill("Fresh");
          await select.press("Enter");
          await expect(select).toHaveValue(`Fresh ${type} ${kind}`);
        }
      }
      await page.getByRole("button", { name: "Cancel", exact: true }).click();
      expect(
        await page.evaluate(() =>
          Object.fromEntries(
            Object.keys(localStorage).map((k) => [k, localStorage.getItem(k)]),
          ),
        ),
      ).toEqual(before);
      await page
        .getByRole("button", {
          name: width < 701 ? "Quick add transaction" : "Add transaction",
          exact: true,
        })
        .click();
      await page
        .getByLabel("Description", { exact: true })
        .fill("Fresh saved choices");
      await page.getByLabel("Amount (INR)", { exact: true }).fill("123.45");
      for (const [label, value] of [
        ["Category", "Fresh expense categories"],
        ["Payment method", "Fresh expense methods"],
      ]) {
        const select = page.getByRole("combobox", { name: label, exact: true });
        await select.fill(value);
        await select.press("Enter");
      }
      await page
        .getByRole("button", { name: "Add transaction", exact: true })
        .click();
      await expect(
        page.getByRole("main", { name: "Add transaction", exact: true }),
      ).toHaveCount(0);
      const entry = await page.evaluate((v2) => {
        const rows = v2
          ? JSON.parse(localStorage.getItem("raas_paisa_demo_workspace_v2")!)
              .transactions
          : JSON.parse(
              localStorage.getItem("raas_paisa_demo_transactions_v1")!,
            );
        return rows.find(
          (row: { title: string }) => row.title === "Fresh saved choices",
        );
      }, upgraded);
      expect(entry).toMatchObject({
        category: "Fresh expense categories",
        method: "Fresh expense methods",
        amount: 12345,
      });
      if (upgraded) expect(entry.categoryId).toBe("expense-categories-fresh");
      await configurationPage(page);
    });
  }
}

test("Add refuses unreadable saved configuration instead of opening with cached defaults", async ({
  page,
}) => {
  await page.goto("/login");
  await page
    .getByRole("button", { name: "Explore the demo", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Recent transactions" }),
  ).toBeVisible();
  await page.evaluate(() =>
    localStorage.setItem("raas_paisa_demo_configuration_v1", "invalid"),
  );
  await page
    .getByRole("button", { name: "Add transaction", exact: true })
    .click();
  await expect(
    page.getByText(
      "Couldn’t load saved categories and payment methods. Your data is unchanged. Open Settings → App & data for recovery.",
      { exact: true },
    ),
  ).toBeVisible();
  await expect(
    page.getByRole("main", { name: "Add transaction", exact: true }),
  ).toHaveCount(0);
  expect(
    await page.evaluate(() =>
      localStorage.getItem("raas_paisa_demo_configuration_v1"),
    ),
  ).toBe("invalid");
});
