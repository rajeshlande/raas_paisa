import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
async function start(page: Page) {
  await page.goto("/login");
  await page
    .getByRole("button", { name: "Explore the demo", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Recent transactions" }),
  ).toBeVisible();
}
const audit = async (page: Page) => {
  await page.evaluate(async () => {
    await Promise.all(
      document
        .getAnimations()
        .filter((a) => a.effect?.getTiming().iterations !== Infinity)
        .map((a) => a.finished.catch(() => {})),
    );
  });
  return new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
    .analyze();
};
for (const width of [390, 1440]) {
  test(`accessibility checks across app surfaces at ${width}px`, async ({
    page,
  }) => {
    test.setTimeout(90000);
    await page.setViewportSize({ width, height: 900 });
    for (const route of ["/login", "/signup", "/forgot-password"]) {
      await page.goto(route);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      expect((await audit(page)).violations).toEqual([]);
    }
    await start(page);
    expect((await audit(page)).violations).toEqual([]);
    for (const section of [
      "configuration",
      "settings",
      "insights",
      "transactions",
    ]) {
      if (width === 390 && section === "configuration") {
        await page
          .getByRole("button", { name: "Mobile settings", exact: true })
          .click();
        await page
          .getByRole("button", {
            name: "Open app configuration",
            exact: true,
          })
          .click();
      } else
        await page
          .getByRole("button", {
            name:
              width === 390
                ? `Mobile ${section}`
                : section[0].toUpperCase() + section.slice(1),
            exact: true,
          })
          .click();
      expect((await audit(page)).violations).toEqual([]);
    }
    await page
      .getByRole("button", { name: "Search pages and actions", exact: true })
      .click();
    expect((await audit(page)).violations).toEqual([]);
    await page.keyboard.press("Escape");
  });
}
test("command launcher supports fuzzy search, keyboard selection and focus restoration", async ({
  page,
}) => {
  await start(page);
  const trigger = page.getByRole("button", {
    name: "Search pages and actions",
    exact: true,
  });
  await trigger.focus();
  await page.keyboard.press("Control+k");
  const input = page.getByRole("combobox", {
    name: "Search pages and actions",
  });
  await expect(input).toBeFocused();
  await page.keyboard.press("ArrowUp");
  await expect(
    page.getByRole("option", { name: /Help & getting started/ }),
  ).toBeInViewport();
  await input.fill("ctgrs");
  await expect(
    page.getByRole("option", { name: /Configuration/ }),
  ).toBeVisible();
  await page.keyboard.press("Enter");
  await expect(
    page.getByRole("heading", { name: "Configure your workspace." }),
  ).toBeVisible();
  await expect(trigger).toBeFocused();
  await trigger.click();
  await expect(input).toHaveValue("");
  await input.fill("nothing-like-this");
  await expect(
    page.getByText("No matching actions.", { exact: false }),
  ).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(trigger).toBeFocused();
  await trigger.click();
  await input.fill("add transaction");
  await page.keyboard.press("Enter");
  await expect(
    page.locator('[role="dialog"], [data-transaction-screen]'),
  ).toContainText("Add transaction");
  await expect(
    page
      .locator('[role="dialog"], [data-transaction-screen]')
      .getByLabel("Description", { exact: true }),
  ).toBeFocused();
  await page.keyboard.press("Control+k");
  await expect(
    page.locator('[role="dialog"], [data-transaction-screen]'),
  ).toHaveCount(1);
  await page.keyboard.press("Escape");
});
test("mobile drawer traps focus, marks navigation and restores trigger on Escape", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await start(page);
  const trigger = page.locator('button[aria-label="Open navigation"]');
  await trigger.click();
  const dialog = page.getByRole("dialog", { name: "Workspace navigation" });
  await expect(dialog).toBeVisible();
  expect((await audit(page)).violations).toEqual([]);
  await expect(trigger).toHaveAttribute("aria-expanded", "true");
  for (let i = 0; i < 16; i++) {
    await page.keyboard.press("Tab");
    expect(
      await dialog.evaluate((el) => el.contains(document.activeElement)),
    ).toBe(true);
  }
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(trigger).toBeFocused();
  await expect(trigger).toHaveAttribute("aria-expanded", "false");
  await trigger.click();
  await dialog
    .getByRole("button", { name: "Transactions", exact: true })
    .click();
  await expect(dialog).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Mobile transactions", exact: true }),
  ).toHaveAttribute("aria-current", "page");
  expect(await page.locator("aside.sidebar").isVisible()).toBe(false);
});
test("large lists paginate without changing full filtered CSV scope", async ({
  page,
}) => {
  await page.addInitScript(() => {
    localStorage.setItem(
      "raas_paisa_demo_transactions_v1",
      JSON.stringify(
        Array.from({ length: 1000 }, (_, i) => ({
          id: `quality-${String(i).padStart(4, "0")}`,
          title: `Sample entry ${i}`,
          type: "expense",
          amount: 12050,
          category: "Shopping",
          date: "2026-12-07",
          method: "UPI",
          note: "",
        })),
      ),
    );
  });
  await start(page);
  await page.getByRole("button", { name: "Transactions", exact: true }).click();
  await expect(page.locator("tbody tr")).toHaveCount(25);
  await expect(
    page.getByRole("status").filter({ hasText: "Page 1 of 40" }),
  ).toBeVisible();
  expect(await page.locator("*").count()).toBeLessThan(2500);
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await expect(page.getByText("Page 2 of 40", { exact: true })).toBeVisible();
  await page.getByLabel("Search transactions").fill("Sample entry 12");
  await expect(
    page.getByRole("button", { name: "Next", exact: true }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Remove search filter", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Clear all", exact: true }).click();
  await expect(page.getByText("Page 1 of 40", { exact: true })).toBeVisible();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export CSV", exact: true }).click();
  const stream = await (await download).createReadStream();
  const buffers: Buffer[] = [];
  for await (const chunk of stream!) buffers.push(chunk);
  expect(Buffer.concat(buffers).toString("utf8").split("\r\n")).toHaveLength(
    1001,
  );
});
test("filtered empty state clears the filters instead of asking for another entry", async ({
  page,
}) => {
  await start(page);
  await page.getByLabel("Search transactions").fill("no-such-entry");
  await expect(
    page.getByRole("heading", { name: "No matching transactions." }),
  ).toBeVisible();
  await page
    .locator(".empty-state")
    .getByRole("button", { name: "Clear filters", exact: true })
    .click();
  await expect(page.getByLabel("Search transactions")).toHaveValue("");
  await expect(page.getByText("Amazon", { exact: true }).first()).toBeVisible();
});
test("failed browser write preserves entry fields and supports an explicit retry", async ({
  page,
}) => {
  await start(page);
  await page.evaluate(() => {
    const original = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) {
      if (k === "raas_paisa_demo_transactions_v1")
        throw new DOMException("Quota exceeded", "QuotaExceededError");
      return original.call(this, k, v);
    };
    (window as typeof window & { restoreStorage?: () => void }).restoreStorage =
      () => {
        Storage.prototype.setItem = original;
      };
  });
  await page
    .getByRole("button", { name: "Add transaction", exact: true })
    .click();
  const dialog = page.locator('[role="dialog"], [data-transaction-screen]');
  await dialog
    .getByLabel("Description", { exact: true })
    .fill("Entry kept after failure");
  await dialog.getByLabel("Amount (INR)", { exact: true }).fill("123.45");
  await dialog.getByLabel("Date", { exact: true }).fill("2026-12-07");
  await dialog
    .getByRole("button", { name: "Add transaction", exact: true })
    .click();
  await expect(dialog.getByRole("alert")).toContainText("Your inputs are kept");
  await expect(dialog.getByLabel("Description", { exact: true })).toHaveValue(
    "Entry kept after failure",
  );
  await expect(dialog.getByLabel("Amount (INR)", { exact: true })).toHaveValue(
    "123.45",
  );
  await page.evaluate(() =>
    (
      window as typeof window & { restoreStorage?: () => void }
    ).restoreStorage?.(),
  );
  await dialog
    .getByRole("button", { name: "Add transaction", exact: true })
    .click();
  await expect(dialog).toHaveCount(0);
  await expect(
    page.getByText("Entry kept after failure", { exact: true }).first(),
  ).toBeVisible();
});
test("inline field errors are connected, focused and preserve input", async ({
  page,
}) => {
  await page.goto("/login");
  await page.getByLabel("Email address", { exact: true }).fill("not-email");
  await page
    .getByRole("button", { name: "Log in to demo", exact: true })
    .click();
  await expect(page.getByLabel("Email address", { exact: true })).toBeFocused();
  await expect(
    page.getByLabel("Email address", { exact: true }),
  ).toHaveAttribute("aria-describedby", "auth-email-error");
  await expect(page.locator("#auth-email-error")).toContainText("valid email");
  await expect(page.getByLabel("Email address", { exact: true })).toHaveValue(
    "not-email",
  );
  await start(page);
  await page
    .getByRole("button", { name: "Add transaction", exact: true })
    .click();
  const dialog = page.locator('[role="dialog"], [data-transaction-screen]');
  await dialog.getByLabel("Description", { exact: true }).fill("x");
  await dialog
    .getByRole("button", { name: "Add transaction", exact: true })
    .click();
  await expect(dialog.locator(".validation-summary")).toBeFocused();
  await dialog
    .locator(".validation-summary")
    .getByRole("link", { name: /^Description:/ })
    .click();
  await expect(dialog.getByLabel("Description", { exact: true })).toBeFocused();
  await expect(
    dialog.getByLabel("Description", { exact: true }),
  ).toHaveAttribute("aria-describedby", "entry-title-error");
  expect((await audit(page)).violations).toEqual([]);
});
test("branded recovery returns real 404 and metadata is unique and noindex", async ({
  page,
  request,
}) => {
  const titles = new Set();
  for (const path of ["/login", "/signup", "/forgot-password", "/dashboard"]) {
    const response = await request.get(path);
    expect(response.ok()).toBe(true);
    const html = await response.text();
    const title = html.match(/<title>(.*?)<\/title>/)?.[1];
    expect(title).toBeTruthy();
    titles.add(title);
    expect(html).toContain("noindex");
    expect(html).toContain('name="description"');
  }
  expect(titles.size).toBe(4);
  const response = await page.goto("/missing-page");
  expect(response?.status()).toBe(404);
  await expect(
    page.getByRole("heading", { name: "We can’t find that page." }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Go to dashboard", exact: true }),
  ).toHaveAttribute("href", "/dashboard");
  expect((await audit(page)).violations).toEqual([]);
  for (const path of ["/login", "/icons/icon-192.png", "/sw.js"]) {
    const r = await request.get(path);
    expect(r.headers()["x-content-type-options"]).toBe("nosniff");
    expect(r.headers()["permissions-policy"]).toContain("camera=()");
    expect(r.headers()["content-security-policy"]).toContain(
      "object-src 'none'",
    );
    expect(r.headers()["x-powered-by"]).toBeUndefined();
  }
  for (const path of ["/favicon.ico", "/favicon.svg", "/robots.txt"])
    expect((await request.get(path)).ok()).toBe(true);
});
test("reduced motion remains usable and destructive dialog focuses safe action", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await start(page);
  await page
    .getByRole("button", { name: "Actions for Amazon", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Delete transaction", exact: true })
    .click();
  const dialog = page.locator('[role="dialog"], [data-transaction-screen]');
  await expect(
    dialog.getByRole("button", { name: "Keep transaction", exact: true }),
  ).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  expect(
    await page
      .locator(".stat-primary")
      .evaluate((el) => parseFloat(getComputedStyle(el).transitionDuration)),
  ).toBeLessThanOrEqual(0.001);
  await page
    .getByRole("button", { name: "Search pages and actions", exact: true })
    .click();
  await expect(page.getByRole("combobox")).toBeFocused();
});
