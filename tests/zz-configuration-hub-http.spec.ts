// Production app against the local HTTP gateway double; not hosted Supabase acceptance.
import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
const headers = { Origin: "http://localhost:3002" };
const section = (page: Page, name: string) =>
  page
    .getByRole("navigation", {
      name:
        name === "App & data" ? "Settings sections" : "Configuration sections",
      exact: true,
    })
    .getByRole("button", { name: new RegExp(`^${name}`) });
async function enter(page: Page) {
  expect(
    (
      await page.request.post("/api/auth/session", {
        headers,
        data: {
          action: "login",
          email: "beta@example.test",
          password: "correct-horse-one",
        },
      })
    ).status(),
  ).toBe(200);
  expect(
    (await page.request.post("/api/finance/workspace", { headers })).status(),
  ).toBe(200);
  await page.goto("/account");
  await page
    .getByRole("navigation", { name: "Account workspace", exact: true })
    .getByRole("button", { name: "Configuration", exact: true })
    .click();
  await expect(
    page.getByRole("region", { name: "App configuration", exact: true }),
  ).toBeVisible();
}
const config = async (page: Page) =>
  (await page.request.get("/api/finance/configuration")).json();
const local = (page: Page) =>
  page.evaluate(() =>
    JSON.stringify(
      Object.keys(localStorage)
        .filter((k) => k.includes("demo"))
        .sort()
        .map((k) => [k, localStorage.getItem(k)]),
    ),
  );
test("account hub reviews legacy upgrade and saves category/child edits without touching demo or methods", async ({
  page,
}) => {
  await enter(page);
  const before = await config(page),
    demo = await local(page);
  await section(page, "Categories").click();
  if (before.contractVersion !== 2) {
    await page
      .getByRole("button", { name: "Preview subcategory upgrade", exact: true })
      .click();
    await page.getByRole("button", { name: "Cancel", exact: true }).click();
    expect(await config(page)).toEqual(before);
    await page
      .getByRole("button", { name: "Preview subcategory upgrade", exact: true })
      .click();
    await page.getByRole("checkbox", { name: /I closed older tabs/ }).check();
    await page
      .getByRole("button", { name: "Enable subcategories", exact: true })
      .click();
    await expect(page.getByRole("dialog")).toHaveCount(0);
  }
  const base = await config(page);
  expect(base.contractVersion).toBe(2);
  const label = `Hub category ${crypto.randomUUID().slice(0, 6)}`;
  await page.getByRole("button", { name: "Add category", exact: true }).click();
  await page.getByLabel("Category name", { exact: true }).fill(label);
  await page
    .locator("[data-entry-screen]")
    .getByRole("button", { name: "Add category", exact: true })
    .click();
  await expect(page.locator("[data-entry-screen]")).toHaveCount(0);
  const parent = page.locator(`[data-category-name="${label}"]`);
  await expect(parent).toBeVisible();
  await parent.locator("summary").click();
  await parent
    .getByRole("button", { name: `Add subcategory to ${label}`, exact: true })
    .click();
  await page.getByLabel("Subcategory name", { exact: true }).fill("Child hub");
  await page
    .locator("[data-entry-screen]")
    .getByRole("button", { name: "Add subcategory", exact: true })
    .click();
  await expect(page.locator("[data-entry-screen]")).toHaveCount(0);
  await expect(parent.locator('[data-child-name="Child hub"]')).toBeVisible();
  const after = await config(page);
  expect(after.configuration.income).toEqual(before.configuration.income);
  expect(after.configuration.expense.methods).toEqual(
    before.configuration.expense.methods,
  );
  expect(await local(page)).toBe(demo);
  await expect(
    page
      .getByRole("navigation", { name: "Configuration sections", exact: true })
      .getByRole("button"),
  ).toHaveCount(2);
  await page
    .getByRole("navigation", { name: "Account workspace", exact: true })
    .getByRole("button", { name: "Settings", exact: true })
    .click();
  await expect(
    page
      .getByRole("navigation", { name: "Settings sections", exact: true })
      .getByRole("button"),
  ).toHaveCount(3);
  await section(page, "App & data").click();
  await expect(
    page.getByRole("heading", { name: "Your account workspace", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Reset sample data", exact: true }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Export recovery copies", exact: true }),
  ).toHaveCount(0);
});
test("account category conflicts and offline writes keep drafts and perform no demo fallback", async ({
  page,
  context,
}) => {
  await enter(page);
  await section(page, "Categories").click();
  const demo = await local(page);
  await page.getByRole("button", { name: "Add category", exact: true }).click();
  await page
    .getByLabel("Category name", { exact: true })
    .fill("Retained account draft");
  const current = await config(page);
  expect(
    (
      await page.request.patch("/api/finance/configuration", {
        headers,
        data: {
          ...(current.contractVersion === 2 ? { contractVersion: 2 } : {}),
          configuration: current.configuration,
          revision: current.revision,
        },
      })
    ).status(),
  ).toBe(200);
  await page
    .locator("[data-entry-screen]")
    .getByRole("button", { name: "Add category", exact: true })
    .click();
  await expect(
    page.locator("[data-entry-screen]").getByRole("alert"),
  ).toContainText("changed");
  await expect(page.getByLabel("Category name", { exact: true })).toHaveValue(
    "Retained account draft",
  );
  await page.getByRole("button", { name: "Cancel", exact: true }).click();
  await page.reload();
  await page
    .getByRole("navigation", { name: "Account workspace", exact: true })
    .getByRole("button", { name: "Configuration", exact: true })
    .click();
  await section(page, "Categories").click();
  await page.getByRole("button", { name: "Add category", exact: true }).click();
  await page
    .getByLabel("Category name", { exact: true })
    .fill("Offline account category");
  await context.setOffline(true);
  await page
    .locator("[data-entry-screen]")
    .getByRole("button", { name: "Add category", exact: true })
    .click();
  await expect(
    page.locator("[data-entry-screen]").getByRole("alert"),
  ).toContainText("online connection");
  expect(await local(page)).toBe(demo);
  await context.setOffline(false);
});
test("account hub phone sections fit and pass accessibility", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 900 });
  await page.emulateMedia({ reducedMotion: "reduce", colorScheme: "dark" });
  await enter(page);
  await section(page, "Categories").click();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  expect(
    (
      await new AxeBuilder({ page })
        .include(".configuration-hub")
        .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
        .analyze()
    ).violations,
  ).toEqual([]);
});

test("account hash destinations survive reload, Back/Forward and invalid panels", async ({
  page,
}) => {
  await enter(page);
  await section(page, "Categories").click();
  await expect(page).toHaveURL(/#account\/configuration\/categories$/);
  await page.reload();
  await expect(
    page.getByRole("heading", {
      name: "Categories & subcategories",
      exact: true,
    }),
  ).toBeVisible();
  await page
    .getByRole("navigation", { name: "Account workspace", exact: true })
    .getByRole("button", { name: "Settings", exact: true })
    .click();
  await page
    .getByRole("navigation", { name: "Settings sections" })
    .getByRole("button", { name: /^About/ })
    .click();
  await expect(page).toHaveURL(/#account\/settings\/about$/);
  await page.reload();
  await expect(
    page.getByRole("region", { name: "About settings", exact: true }),
  ).toBeVisible();
  await page.goto("/account#account/configuration/not-allowed");
  await expect(section(page, "Payment methods")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await section(page, "Categories").click();
  await page.goBack();
  await expect(page).toHaveURL(/not-allowed$/);
  await expect(section(page, "Payment methods")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await page.goForward();
  await expect(section(page, "Categories")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
});

test("account list and summary publish while configuration is delayed, and failed choices never enable Add", async ({
  page,
}) => {
  await enter(page);
  let release!: () => void;
  const delayed = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route("**/api/finance/configuration", async (route) => {
    await delayed;
    await route.fulfill({
      status: 503,
      json: { error: "Options unavailable" },
    });
  });
  await page.goto("/account");
  await expect(
    page.getByRole("heading", { name: "Account transactions", exact: true }),
  ).toBeVisible();
  await expect(page.getByText(/matching entries$/).last()).not.toContainText(
    "Refreshing",
  );
  await expect(page.locator(".cloud-stats strong").first()).not.toHaveText("—");
  await expect(
    page.getByRole("button", { name: "Add transaction", exact: true }),
  ).toBeDisabled();
  release();
  await expect(
    page.getByRole("alert").filter({ hasText: "configuration unavailable" }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Account transactions", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Add transaction", exact: true }),
  ).toBeDisabled();
  await page.unroute("**/api/finance/configuration");
  await page
    .getByRole("button", { name: "Retry account reads", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Add transaction", exact: true }),
  ).toBeEnabled();
  expect(await local(page)).toBe("[]");
});

test("account configuration remains usable through summary and list failures without demo fallback", async ({
  page,
}) => {
  await enter(page);
  await page.route("**/api/finance/summary?*", (route) =>
    route.fulfill({ status: 503, json: { error: "Summary unavailable" } }),
  );
  await page.route("**/api/finance/transactions?*", (route) =>
    route.fulfill({ status: 503, json: { error: "List unavailable" } }),
  );
  await page.goto("/account");
  await expect(
    page.getByRole("alert").filter({ hasText: "summary unavailable" }),
  ).toBeVisible();
  await expect(
    page.getByRole("alert").filter({ hasText: "transactions unavailable" }),
  ).toBeVisible();
  await expect(page.locator(".cloud-stats strong").first()).toHaveText("—");
  await expect(
    page.getByRole("button", { name: "Add transaction", exact: true }),
  ).toBeEnabled();
  await page
    .getByRole("button", { name: "Add transaction", exact: true })
    .click();
  await expect(page.locator(".choice-context")).toContainText(
    "Account workspace",
  );
  await page.getByRole("button", { name: "Cancel", exact: true }).click();
  await page
    .getByRole("navigation", { name: "Account workspace", exact: true })
    .getByRole("button", { name: "Configuration", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Add payment method", exact: true }),
  ).toBeEnabled();
  expect(await local(page)).toBe("[]");
});

for (const width of [390, 1440]) {
  test(`account colour palettes are shared presentation only at ${width}px`, async ({
    page,
  }) => {
    test.setTimeout(90000);
    await page.setViewportSize({ width, height: 1000 });
    await enter(page);
    const configurationBefore = await config(page);
    const demoBefore = await local(page);
    await page
      .getByRole("navigation", { name: "Account workspace", exact: true })
      .getByRole("button", { name: "Settings", exact: true })
      .click();
    const writes: string[] = [];
    page.on("request", (request) => {
      if (request.url().includes("/api/finance/") && request.method() !== "GET")
        writes.push(request.method() + " " + request.url());
    });
    for (const mode of ["Light", "Dark"]) {
      await page.getByRole("radio", { name: mode, exact: true }).check();
      for (const name of ["Blue", "Purple", "Amber", "Green"]) {
        await page.getByRole("radio", { name, exact: true }).check();
        await expect(page.locator("html")).toHaveAttribute(
          "data-colour",
          name.toLowerCase(),
        );
        await expect(page.locator("html")).toHaveAttribute(
          "data-theme",
          mode.toLowerCase(),
        );
        expect(
          (
            await new AxeBuilder({ page })
              .include(".appearance-settings")
              .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
              .analyze()
          ).violations,
        ).toEqual([]);
        expect(
          await page.evaluate(
            () => document.documentElement.scrollWidth > innerWidth,
          ),
        ).toBe(false);
      }
    }
    await page.getByRole("radio", { name: "Purple", exact: true }).check();
    // Selecting a palette never writes through the financial API. Reload has
    // the existing idempotent workspace-bootstrap POST, unrelated to themes.
    expect(writes).toEqual([]);
    await page.reload();
    await expect(
      page.getByRole("radio", { name: "Purple", exact: true }),
    ).toBeChecked();
    expect(await config(page)).toEqual(configurationBefore);
    expect(await local(page)).toBe(demoBefore);
    expect(writes).toEqual([
      "POST http://localhost:3002/api/finance/workspace",
    ]);
    await page.goto("/login");
    await expect(page.locator("html")).toHaveAttribute("data-colour", "purple");
    await expect(page).toHaveURL(/\/account\/login$/);
    await expect(
      page.getByRole("heading", {
        name: "Sign in to your account",
        exact: true,
      }),
    ).toBeVisible();
    await expect(page.getByRole("button", { name: /demo/i })).toHaveCount(0);
    await page.goto("/account");
    await expect(page.locator("html")).toHaveAttribute("data-colour", "purple");
    await expect(
      page.getByRole("heading", { name: "Account transactions", exact: true }),
    ).toBeVisible();
  });
}
