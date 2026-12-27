import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import {
  configurationPage,
  seedTaxonomy,
  mutateTaxonomyFixture,
} from "./fixtures/taxonomy-workspace";
const section = (page: Page, name: string) =>
  page
    .getByRole("navigation", {
      name: ["Appearance", "App & data", "About"].includes(name)
        ? "Settings sections"
        : "Configuration sections",
      exact: true,
    })
    .getByRole("button", { name: new RegExp(`^${name}`) });
async function settings(page: Page) {
  await page
    .getByRole("button", {
      name:
        (page.viewportSize()?.width ?? 1440) <= 700
          ? "Mobile settings"
          : "Settings",
      exact: true,
    })
    .click();
  await expect(
    page.getByRole("region", { name: "App settings", exact: true }),
  ).toBeVisible();
}
async function enter(page: Page) {
  await page.goto("/login");
  await page
    .getByRole("button", { name: "Explore the demo", exact: true })
    .click();
  await configurationPage(page);
  await expect(
    page.getByRole("region", { name: "App configuration", exact: true }),
  ).toBeVisible();
}
const finance = (page: Page) =>
  page.evaluate(() =>
    JSON.stringify(
      Object.keys(localStorage)
        .filter(
          (key) =>
            key.startsWith("raas_paisa_demo_") &&
            key !== "raas_paisa_demo_session",
        )
        .sort()
        .map((key) => [key, localStorage.getItem(key)]),
    ),
  );
async function addCategory(page: Page, name: string) {
  await page.getByRole("button", { name: "Add category", exact: true }).click();
  await page.getByLabel("Category name", { exact: true }).fill(name);
  await page
    .locator("[data-entry-screen]")
    .getByRole("button", { name: "Add category", exact: true })
    .click();
  await expect(page.locator("[data-entry-screen]")).toHaveCount(0);
}
test("Configuration has two sections and Settings has three; keyboard screen changes never write finance", async ({
  page,
}) => {
  await enter(page);
  const before = await finance(page);
  const configNav = page.getByRole("navigation", {
    name: "Configuration sections",
    exact: true,
  });
  await expect(configNav.getByRole("button")).toHaveCount(2);
  for (const name of ["Appearance", "App & data", "About"])
    await expect(
      configNav.getByRole("button", { name: new RegExp(`^${name}`) }),
    ).toHaveCount(0);
  for (const name of ["Categories", "Payment methods"]) {
    const button = section(page, name);
    await button.focus();
    await page.keyboard.press("Enter");
    await expect(button).toHaveAttribute("aria-pressed", "true");
  }
  await settings(page);
  const nav = page.getByRole("navigation", {
    name: "Settings sections",
    exact: true,
  });
  await expect(nav.getByRole("button")).toHaveCount(3);
  for (const name of ["Payment methods", "Categories"])
    await expect(
      nav.getByRole("button", { name: new RegExp(`^${name}`) }),
    ).toHaveCount(0);
  for (const name of ["App & data", "About", "Appearance"]) {
    const button = section(page, name);
    await button.focus();
    await page.keyboard.press("Enter");
    await expect(button).toHaveAttribute("aria-pressed", "true");
  }
  await page
    .getByRole("button", { name: "Open app configuration", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Payment Methods List", exact: true }),
  ).toBeVisible();
  expect(await finance(page)).toBe(before);
});
for (const upgraded of [false, true])
  test(`category CRUD keeps methods/history and separate income lists format${upgraded ? 2 : 1}`, async ({
    page,
  }) => {
    await enter(page);
    if (upgraded) await seedTaxonomy(page);
    const transactions = await page.evaluate(() =>
      localStorage.getItem("raas_paisa_demo_transactions_v1"),
    );
    await section(page, "Categories").click();
    await addCategory(page, "Household hub");
    await page
      .getByRole("button", {
        name: "Rename category Household hub",
        exact: true,
      })
      .click();
    await page.getByLabel("Category name", { exact: true }).fill("Home hub");
    await page
      .getByRole("button", { name: "Save category name", exact: true })
      .click();
    await expect(page.locator("[data-entry-screen]")).toHaveCount(0);
    await page
      .getByRole("button", { name: "Archive category Home hub", exact: true })
      .click();
    await page
      .getByRole("dialog")
      .getByRole("button", { name: "Archive category", exact: true })
      .click();
    await page.getByLabel("Show archived options", { exact: true }).check();
    await page
      .getByRole("button", { name: "Restore category Home hub", exact: true })
      .click();
    await page
      .getByRole("dialog")
      .getByRole("button", { name: "Restore category", exact: true })
      .click();
    await page.getByRole("button", { name: "Income", exact: true }).click();
    await expect(page.locator('[data-category-name="Home hub"]')).toHaveCount(
      0,
    );
    await addCategory(page, "Income hub");
    await page
      .getByRole("button", { name: "Delete category Income hub", exact: true })
      .click();
    await page
      .getByRole("dialog")
      .getByRole("button", { name: "Delete category", exact: true })
      .click();
    await expect(page.locator('[data-category-name="Income hub"]')).toHaveCount(
      0,
    );
    await section(page, "Payment methods").click();
    await expect(page.locator('[data-config-name="UPI"]')).toBeVisible();
    expect(
      await page.evaluate(() =>
        localStorage.getItem("raas_paisa_demo_transactions_v1"),
      ),
    ).toBe(transactions);
  });
test("legacy compatibility review is opt-in and optional child CRUD preserves recorded labels", async ({
  page,
}) => {
  await enter(page);
  await section(page, "Categories").click();
  const before = await finance(page);
  await page
    .getByRole("button", { name: "Preview subcategory upgrade", exact: true })
    .click();
  await page.getByRole("button", { name: "Cancel", exact: true }).click();
  expect(await finance(page)).toBe(before);
  await page
    .getByRole("button", { name: "Preview subcategory upgrade", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Enable subcategories", exact: true }),
  ).toBeDisabled();
  await page.getByRole("checkbox", { name: /I closed old tabs/ }).check();
  await page
    .getByRole("button", { name: "Enable subcategories", exact: true })
    .click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  const parent = page.locator('[data-category-name="Food & drinks"]');
  await parent.locator("summary").click();
  await parent
    .getByRole("button", {
      name: "Add subcategory to Food & drinks",
      exact: true,
    })
    .click();
  await page
    .getByLabel("Subcategory name", { exact: true })
    .fill("Hub groceries");
  await page
    .locator("[data-entry-screen]")
    .getByRole("button", { name: "Add subcategory", exact: true })
    .click();
  await expect(page.locator("[data-entry-screen]")).toHaveCount(0);
  await expect(
    parent.locator('[data-child-name="Hub groceries"]'),
  ).toBeVisible();
  await expect(
    parent.getByRole("button", {
      name: "Delete category Food & drinks",
      exact: true,
    }),
  ).toBeDisabled();
  await page
    .getByRole("button", {
      name: "Delete subcategory Hub groceries",
      exact: true,
    })
    .click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Delete subcategory", exact: true })
    .click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(parent.locator('[data-child-name="Hub groceries"]')).toHaveCount(
    0,
  );
});
test("category validation and quota failures retain a draft with no partial save", async ({
  page,
}) => {
  await enter(page);
  await section(page, "Categories").click();
  await page.getByRole("button", { name: "Add category", exact: true }).click();
  await page.getByLabel("Category name", { exact: true }).fill("food & DRINKS");
  await page
    .locator("[data-entry-screen]")
    .getByRole("button", { name: "Add category", exact: true })
    .click();
  await expect(
    page.locator("[data-entry-screen]").getByRole("alert"),
  ).toContainText("already used");
  await page
    .getByLabel("Category name", { exact: true })
    .fill("Quota category");
  const before = await finance(page);
  await page.evaluate(() => {
    const set = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, value) {
      if (key === "raas_paisa_demo_configuration_v1")
        throw new DOMException("Storage quota reached", "QuotaExceededError");
      return set.call(this, key, value);
    };
  });
  await page
    .locator("[data-entry-screen]")
    .getByRole("button", { name: "Add category", exact: true })
    .click();
  await expect(
    page.locator("[data-entry-screen]").getByRole("alert"),
  ).toBeVisible();
  await expect(page.getByLabel("Category name", { exact: true })).toHaveValue(
    "Quota category",
  );
  expect(await finance(page)).toBe(before);
});
test("stale v2 child draft cannot overwrite a changed workspace", async ({
  page,
}) => {
  await enter(page);
  await seedTaxonomy(page);
  await section(page, "Categories").click();
  await page
    .locator('[data-category-name="Food & drinks"]')
    .locator("summary")
    .click();
  await page
    .getByRole("button", {
      name: "Add subcategory to Food & drinks",
      exact: true,
    })
    .click();
  await page
    .getByLabel("Subcategory name", { exact: true })
    .fill("Stale child");
  await mutateTaxonomyFixture(page, (w) => w, false);
  const before = await finance(page);
  await page
    .locator("[data-entry-screen]")
    .getByRole("button", { name: "Add subcategory", exact: true })
    .click();
  await expect(
    page.locator("[data-entry-screen]").getByRole("alert"),
  ).toContainText("changed");
  await expect(
    page.getByLabel("Subcategory name", { exact: true }),
  ).toHaveValue("Stale child");
  expect(await finance(page)).toBe(before);
});
test("App and data exposes sensitive recovery export and confirmed sample reset; theme stays device-local", async ({
  page,
}) => {
  await enter(page);
  const before = await finance(page);
  await settings(page);
  await section(page, "Appearance").click();
  await page.getByRole("radio", { name: "Dark", exact: true }).check();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  expect(await finance(page)).toBe(before);
  await section(page, "App & data").click();
  await expect(
    page.getByRole("heading", { name: "Your workspace", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText("Asia/Kolkata (IST)", { exact: true }),
  ).toBeVisible();
  const download = page.waitForEvent("download");
  await page
    .getByRole("button", { name: "Export recovery copies", exact: true })
    .click();
  expect((await download).suggestedFilename()).toBe(
    "raas-paisa-demo-recovery.json",
  );
  await page
    .getByRole("button", { name: "Reset sample data", exact: true })
    .click();
  await expect(page.getByRole("dialog")).toContainText(
    "replaces all your locally saved demo transactions",
  );
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Cancel", exact: true })
    .click();
  expect(await finance(page)).toBe(before);
});
for (const width of [320, 390, 1440])
  for (const theme of ["light", "dark"] as const)
    test(`hub sections accessible and contained ${width} ${theme}`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.emulateMedia({ colorScheme: theme, reducedMotion: "reduce" });
      await enter(page);
      await section(page, "Categories").click();
      await expect(section(page, "Categories")).toHaveAttribute(
        "aria-pressed",
        "true",
      );
      await section(page, "Categories").click();
      const audit = await new AxeBuilder({ page })
        .include(".configuration-hub")
        .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
        .analyze();
      expect(audit.violations).toEqual([]);
      expect(
        (await section(page, "Categories").boundingBox())!.height,
      ).toBeGreaterThanOrEqual(44);
      await page.screenshot({
        path: `screenshots/configuration-hub-${width}-${theme}.png`,
        fullPage: true,
      });
      await settings(page);
      for (const name of ["Appearance", "App & data", "About"]) {
        await section(page, name).click();
        expect(
          await page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
        ).toBe(true);
        const result = await new AxeBuilder({ page })
          .include(".settings-hub")
          .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
          .analyze();
        expect(result.violations).toEqual([]);
      }
      await page.screenshot({
        path: `screenshots/settings-split-${width}-${theme}.png`,
        fullPage: true,
      });
    });

test("category library is read-only until an explicit supported activation", async ({
  page,
}) => {
  await enter(page);
  await section(page, "Categories").click();
  const before = await finance(page);
  await page.getByText("Indian category library", { exact: true }).click();
  const library = page.getByRole("region", {
    name: "Indian financial category master",
    exact: true,
  });
  await library.getByRole("searchbox").fill("Vegetables");
  expect(await finance(page)).toBe(before);
  await library
    .getByRole("button", { name: "Activate category: Vegetables", exact: true })
    .click();
  await expect(page.locator('[data-category-name="Vegetables"]')).toBeVisible();
  await expect(library).toContainText("No transaction was created");
});

test("used category rename preserves history and does not allow deletion", async ({
  page,
}) => {
  await enter(page);
  const before = await page.evaluate(() =>
    localStorage.getItem("raas_paisa_demo_transactions_v1"),
  );
  await section(page, "Categories").click();
  await expect(
    page.getByRole("button", {
      name: "Delete category Food & drinks",
      exact: true,
    }),
  ).toBeDisabled();
  await page
    .getByRole("button", { name: "Rename category Food & drinks", exact: true })
    .click();
  await page
    .getByLabel("Category name", { exact: true })
    .fill("Food hub renamed");
  await page
    .getByRole("button", { name: "Save category name", exact: true })
    .click();
  await expect(page.locator("[data-entry-screen]")).toHaveCount(0);
  expect(
    await page.evaluate(() =>
      localStorage.getItem("raas_paisa_demo_transactions_v1"),
    ),
  ).toBe(before);
  await expect(
    page.getByRole("button", {
      name: "Delete category Food hub renamed",
      exact: true,
    }),
  ).toBeDisabled();
});

for (const width of [320, 1440])
  for (const mode of ["light", "dark"] as const)
    test(`entry editors are normal screens with safe Back and explicit Save at ${width}px ${mode}`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.emulateMedia({ colorScheme: mode });
      await enter(page);
      await seedTaxonomy(page);
      const screen = page.locator("[data-entry-screen]");
      async function checkScreen(title: string) {
        await expect(screen).toBeVisible();
        await expect(page.getByRole("dialog")).toHaveCount(0);
        await expect(page.getByRole("main")).toHaveCount(1);
        await expect(
          screen.getByRole("heading", { level: 1, name: title, exact: true }),
        ).toBeFocused();
        await expect(
          page.getByRole("navigation", {
            name: "Configuration sections",
            exact: true,
          }),
        ).toHaveCount(0);
        expect(
          await screen.evaluate((el) => getComputedStyle(el).position),
        ).toBe("static");
        await page.keyboard.press("Control+k");
        await expect(page.getByRole("dialog")).toHaveCount(0);
        expect(
          await page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
        ).toBe(true);
        expect(
          (
            await new AxeBuilder({ page })
              .include("[data-entry-screen]")
              .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
              .analyze()
          ).violations,
        ).toEqual([]);
      }
      const paymentAdd = page.getByRole("button", {
        name: "Add payment method",
        exact: true,
      });
      const before = await finance(page);
      const url = page.url();
      await paymentAdd.focus();
      await paymentAdd.press("Enter");
      await checkScreen("Add payment method");
      await page
        .getByLabel("Payment method name", { exact: true })
        .fill("Not saved");
      expect(await finance(page)).toBe(before);
      await page.goBack();
      await expect(screen).toHaveCount(0);
      await expect(page).toHaveURL(url);
      await expect(paymentAdd).toBeFocused();
      expect(await finance(page)).toBe(before);
      await paymentAdd.click();
      await page
        .getByLabel("Payment method name", { exact: true })
        .fill("Screen wallet");
      await screen
        .getByRole("button", { name: "Add method", exact: true })
        .click();
      await expect(screen).toHaveCount(0);
      await page
        .getByRole("button", {
          name: "Edit payment method Screen wallet",
          exact: true,
        })
        .click();
      await page
        .getByLabel("Payment method name", { exact: true })
        .fill("Discard this rename");
      await screen.getByRole("button", { name: "Back", exact: true }).click();
      await expect(
        page.locator('[data-config-name="Screen wallet"]'),
      ).toBeVisible();
      await section(page, "Categories").click();
      await page
        .getByRole("button", { name: "Add category", exact: true })
        .click();
      await checkScreen("Add category");
      await page
        .getByLabel("Category name", { exact: true })
        .fill("Screen category");
      await screen
        .getByRole("button", { name: "Add category", exact: true })
        .click();
      await expect(screen).toHaveCount(0);
      await page
        .getByRole("button", {
          name: "Rename category Screen category",
          exact: true,
        })
        .click();
      await page
        .getByLabel("Category name", { exact: true })
        .fill("Screen renamed");
      await screen
        .getByRole("button", { name: "Save category name", exact: true })
        .click();
      const parent = page.locator('[data-category-name="Screen renamed"]');
      await parent.locator("summary").click();
      await parent
        .getByRole("button", {
          name: "Add subcategory to Screen renamed",
          exact: true,
        })
        .click();
      await checkScreen("Add subcategory");
      await page
        .getByLabel("Subcategory name", { exact: true })
        .fill("Screen child");
      await screen
        .getByRole("button", { name: "Add subcategory", exact: true })
        .click();
      await expect(screen).toHaveCount(0);
      await parent
        .getByRole("button", {
          name: "Rename subcategory Screen child",
          exact: true,
        })
        .click();
      await page
        .getByLabel("Subcategory name", { exact: true })
        .fill("Renamed child");
      await screen
        .getByRole("button", { name: "Save subcategory name", exact: true })
        .click();
      await expect(
        parent.locator('[data-child-name="Renamed child"]'),
      ).toBeVisible();
      await parent
        .getByRole("button", {
          name: "Delete subcategory Renamed child",
          exact: true,
        })
        .click();
      await expect(page.getByRole("dialog")).toBeVisible();
      await expect(screen).toHaveCount(0);
      await page
        .getByRole("dialog")
        .getByRole("button", { name: "Cancel", exact: true })
        .click();
      await expect(
        parent.locator('[data-child-name="Renamed child"]'),
      ).toBeVisible();
    });
