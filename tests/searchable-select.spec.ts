import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
async function start(page: Page, width = 1440) {
  await page.goto("/login");
  await page
    .getByRole("button", { name: "Explore the demo", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Recent transactions" }),
  ).toBeVisible();
  await page
    .getByRole("button", {
      name: width <= 700 ? "Quick add transaction" : "Add transaction",
      exact: true,
    })
    .click();
}
for (const width of [320, 390, 768, 1440])
  test(`search and selection fit ${width}px with accessible open lists`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 740 });
    await page.emulateMedia({
      colorScheme: width === 390 || width === 1440 ? "dark" : "light",
    });
    await start(page, width);
    const category = page.getByRole("combobox", {
        name: "Category",
        exact: true,
      }),
      method = page.getByRole("combobox", {
        name: "Payment method",
        exact: true,
      });
    await category.click();
    await expect(category).toHaveAttribute("aria-expanded", "true");
    await expect(
      page.getByRole("listbox", { name: "Category options", exact: true }),
    ).toBeVisible();
    await category.fill("sHoP");
    await expect(
      page.getByRole("option", { name: "Shopping", exact: true }),
    ).toBeVisible();
    await expect(
      page
        .getByRole("listbox", { name: "Category options", exact: true })
        .getByRole("option"),
    ).toHaveCount(1);
    expect(
      (
        await new AxeBuilder({ page })
          .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
          .analyze()
      ).violations,
    ).toEqual([]);
    await page.getByRole("option", { name: "Shopping", exact: true }).click();
    await expect(category).toHaveValue("Shopping");
    await expect(category).toHaveAttribute("aria-expanded", "false");
    await method.fill("bank");
    await expect(
      page.getByRole("option", { name: "Bank transfer", exact: true }),
    ).toBeVisible();
    await page.screenshot({
      path: `screenshots/search-dropdown-${width}.png`,
      fullPage: true,
    });
    const popup = await page.locator(".search-select-popup").boundingBox();
    expect(popup!.x).toBeGreaterThanOrEqual(0);
    expect(popup!.x + popup!.width).toBeLessThanOrEqual(width);
    expect(popup!.y).toBeGreaterThanOrEqual(0);
    expect(popup!.y + popup!.height).toBeLessThanOrEqual(740);
    expect(
      (
        await new AxeBuilder({ page })
          .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
          .analyze()
      ).violations,
    ).toEqual([]);
    await method.press("Enter");
    await expect(method).toHaveValue("Bank transfer");
    await expect(
      page.getByRole("main", { name: "Add transaction", exact: true }),
    ).toBeVisible();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth > innerWidth,
      ),
    ).toBe(false);
  });
test("keyboard, empty results, Escape and outside dismissal preserve the committed value", async ({
  page,
}) => {
  await start(page);
  const category = page.getByRole("combobox", {
    name: "Category",
    exact: true,
  });
  await category.fill("shop");
  await category.press("Enter");
  await expect(category).toHaveValue("Shopping");
  await category.click();
  await category.fill("not an existing category");
  await expect(
    page.getByText("No matching options. Try another search.", { exact: true }),
  ).toBeVisible();
  await category.press("Enter");
  await expect(
    page.getByRole("main", { name: "Add transaction", exact: true }),
  ).toBeVisible();
  await category.press("Escape");
  await expect(category).toHaveValue("Shopping");
  await expect(page.getByRole("listbox")).toHaveCount(0);
  await category.press("ArrowDown");
  await expect(category).toHaveAttribute("aria-expanded", "true");
  await category.press("End");
  const last = await page.getByRole("option").last().innerText();
  await category.press("Enter");
  await expect(category).toHaveValue(last);
  await category.click();
  await category.fill("no match");
  await page
    .getByRole("heading", { name: "Add transaction", exact: true })
    .click();
  await expect(category).toHaveValue(last);
  await category.click();
  await category.press("Home");
  await category.press("ArrowDown");
  const active = await category.getAttribute("aria-activedescendant");
  expect(active).toBeTruthy();
  await category.press("Tab");
  await expect(category).toHaveAttribute("aria-expanded", "false");
  await expect(
    page.getByRole("listbox", { name: "Category options", exact: true }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("combobox", { name: "Payment method", exact: true }),
  ).toBeFocused();
});
test("only chosen configured options are saved; temporary search text is not a new option", async ({
  page,
}) => {
  await start(page);
  await page
    .getByLabel("Description", { exact: true })
    .fill("Search selection save");
  await page.getByLabel("Amount (INR)", { exact: true }).fill("123.45");
  await page.getByLabel("Date", { exact: true }).fill("2026-12-07");
  const category = page.getByRole("combobox", {
      name: "Category",
      exact: true,
    }),
    method = page.getByRole("combobox", {
      name: "Payment method",
      exact: true,
    });
  await category.fill("shopping");
  await category.press("Enter");
  await method.fill("cash");
  await method.press("Enter");
  await category.click();
  await category.fill("must not be stored");
  await page
    .getByRole("button", { name: "Add transaction", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Recent transactions" }),
  ).toBeVisible();
  const saved = await page.evaluate(() =>
    JSON.parse(
      localStorage.getItem("raas_paisa_demo_transactions_v1") || "[]",
    ).find(
      (entry: { title: string }) => entry.title === "Search selection save",
    ),
  );
  expect(saved.category).toBe("Shopping");
  expect(saved.method).toBe("Cash");
  expect(saved.amount).toBe(12345);
});
test("type switching resets the option lists and both fields keep working offline", async ({
  page,
  context,
}) => {
  await start(page);
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "Recent transactions" }),
  ).toBeVisible();
  await expect
    .poll(() => page.evaluate(() => !!navigator.serviceWorker.controller))
    .toBe(true);
  await context.setOffline(true);
  await page
    .getByRole("button", { name: "Add transaction", exact: true })
    .click();
  await page.getByRole("button", { name: "Income", exact: true }).click();
  const category = page.getByRole("combobox", {
      name: "Category",
      exact: true,
    }),
    method = page.getByRole("combobox", {
      name: "Payment method",
      exact: true,
    });
  await category.fill("salary");
  await category.press("Enter");
  await method.fill("bank");
  await method.press("Enter");
  await page
    .getByLabel("Description", { exact: true })
    .fill("Offline searchable income");
  await page.getByLabel("Amount (INR)", { exact: true }).fill("500");
  await page.getByLabel("Date", { exact: true }).fill("2026-12-07");
  await page
    .getByRole("button", { name: "Add transaction", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Recent transactions" }),
  ).toBeVisible();
  const saved = await page.evaluate(() =>
    JSON.parse(
      localStorage.getItem("raas_paisa_demo_transactions_v1") || "[]",
    ).find(
      (entry: { title: string }) => entry.title === "Offline searchable income",
    ),
  );
  expect(saved.type).toBe("income");
  expect(saved.category).toBe("Salary");
  expect(saved.method).toBe("Bank transfer");
  await context.setOffline(false);
});

test("fractional scroll alignment keeps the complete payment popup inside the viewport", async ({
  page,
}) => {
  await page.setViewportSize({ width: 768, height: 740 });
  await start(page, 768);
  const category = page.getByRole("combobox", {
    name: "Category",
    exact: true,
  });
  await category.fill("shop");
  await page.getByRole("option", { name: "Shopping", exact: true }).click();
  await page
    .getByRole("combobox", { name: "Payment method", exact: true })
    .fill("bank");
  await expect(
    page.getByRole("option", { name: "Bank transfer", exact: true }),
  ).toBeVisible();
  const popup = page.locator(".search-select-popup");
  // End alignment reproduces the fractional scroll rounding seen in hosted Chromium.
  await popup.evaluate((el) =>
    el.scrollIntoView({ block: "end", behavior: "instant" }),
  );
  const box = await popup.boundingBox();
  expect(box).not.toBeNull();
  expect(box!.y).toBeGreaterThanOrEqual(0);
  expect(box!.y + box!.height).toBeLessThanOrEqual(740);
  expect(box!.x).toBeGreaterThanOrEqual(0);
  expect(box!.x + box!.width).toBeLessThanOrEqual(768);
});
