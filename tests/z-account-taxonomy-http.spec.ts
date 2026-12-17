// Production HTTP/UI against the local test double, NOT hosted Auth/PostgREST/RLS certification.
import {
  test,
  expect,
  type APIRequestContext,
  type Page,
} from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { mkdir } from "node:fs/promises";
import type { CloudConfiguration } from "../lib/backend/schema";
const origin = "http://localhost:3002",
  headers = { Origin: origin };
async function login(request: APIRequestContext, email = "beta@example.test") {
  expect(
    (
      await request.post("/api/auth/session", {
        headers,
        data: { action: "login", email, password: "correct-horse-one" },
      })
    ).status(),
  ).toBe(200);
  expect(
    (await request.post("/api/finance/workspace", { headers })).status(),
  ).toBe(200);
}
async function configuration(
  request: APIRequestContext,
): Promise<CloudConfiguration> {
  const r = await request.get("/api/finance/configuration");
  expect(r.status()).toBe(200);
  return r.json();
}
async function upgrade(request: APIRequestContext) {
  const c = await configuration(request);
  if (c.contractVersion === 2) return c;
  c.configuration.expense.categories.forEach((p) => (p.subcategories = []));
  const r = await request.patch("/api/finance/configuration", {
    headers,
    data: {
      contractVersion: 2,
      configuration: c.configuration,
      revision: c.revision,
    },
  });
  expect(r.status()).toBe(200);
  return r.json() as Promise<CloudConfiguration>;
}
const fields = {
  title: "Taxonomy HTTP entry",
  type: "expense",
  amount: "123.45",
  category: "Food & drinks",
  date: "2026-12-07",
  method: "UPI",
  note: "Online only",
};
const finance = (page: Page) =>
  page.evaluate(() =>
    Object.fromEntries(
      Object.keys(localStorage)
        .filter((k) => /raas_paisa_demo|raas-paisa-demo/.test(k))
        .map((k) => [k, localStorage.getItem(k)]),
    ),
  );
test("P7 taxonomy HTTP explicit upgrade, v2 create/read/filter and old-client rejection are no-store and owner scoped", async ({
  request,
  playwright,
}) => {
  await login(request);
  const c = await upgrade(request);
  const parent = c.configuration.expense.categories[0],
    id = crypto.randomUUID();
  parent.subcategories!.push({
    id,
    name: `Child ${id.slice(0, 8)}`,
    active: true,
    previousNames: [],
  });
  expect(
    (
      await request.patch("/api/finance/configuration", {
        headers,
        data: {
          contractVersion: 2,
          configuration: c.configuration,
          revision: c.revision,
        },
      })
    ).status(),
  ).toBe(200);
  const body = {
    ...fields,
    id: crypto.randomUUID(),
    contractVersion: 2,
    categoryId: parent.id,
    subcategoryId: id,
    subcategoryLabel: parent.subcategories!.at(-1)!.name,
  };
  const created = await request.post("/api/finance/transactions", {
    headers,
    data: body,
  });
  expect(created.status()).toBe(201);
  expect((await created.json()).subcategoryId).toBe(id);
  expect(created.headers()["cache-control"]).toContain("no-store");
  const list = await request.get(
    `/api/finance/transactions?month=2026-12&categoryId=${parent.id}&subcategoryId=${id}`,
  );
  expect((await list.json()).count).toBe(1);
  const old = await request.post("/api/finance/transactions", {
    headers,
    data: { ...fields, id: crypto.randomUUID() },
  });
  expect(old.status()).toBe(409);
  expect((await old.json()).code).toBe("UPGRADE_REQUIRED");
  const current = await configuration(request);
  const oldConfig = structuredClone(current.configuration);
  oldConfig.expense.categories.forEach((p) => delete p.subcategories);
  expect(
    (
      await request.patch("/api/finance/configuration", {
        headers,
        data: { configuration: oldConfig, revision: current.revision },
      })
    ).status(),
  ).toBe(409);
  const alpha = await playwright.request.newContext({ baseURL: origin });
  await login(alpha, "alpha@example.test");
  expect(
    (
      await (
        await alpha.get(
          `/api/finance/transactions?month=2026-12&search=Taxonomy%20HTTP%20entry`,
        )
      ).json()
    ).items,
  ).toHaveLength(0);
  await alpha.dispose();
});
test("P7 taxonomy HTTP validates parent pairing, payload byte limits, owner fields, origin and missing auth", async ({
  request,
  playwright,
}) => {
  await login(request);
  const c = await upgrade(request);
  const base = {
    ...fields,
    id: crypto.randomUUID(),
    contractVersion: 2,
    categoryId: c.configuration.expense.categories[0].id,
    subcategoryId: null,
    subcategoryLabel: null,
  };
  for (const patch of [
    { user_id: "forged" },
    { subcategoryId: "bad" },
    { amount: "1.001" },
  ])
    expect(
      (
        await request.post("/api/finance/transactions", {
          headers,
          data: { ...base, ...patch },
        })
      ).status(),
    ).toBe(400);
  expect(
    (
      await request.post("/api/finance/transactions", {
        headers,
        data: { ...base, note: "x".repeat(6000) },
      })
    ).status(),
  ).toBe(413);
  expect(
    (
      await request.patch("/api/finance/configuration", {
        headers,
        data: {
          contractVersion: 2,
          revision: c.revision,
          configuration: { large: "x".repeat(70000) },
        },
      })
    ).status(),
  ).toBe(413);
  expect(
    (
      await request.post("/api/finance/transactions", {
        headers: { Origin: origin + ".evil.test" },
        data: base,
      })
    ).status(),
  ).toBe(403);
  for (const query of [
    "subcategoryId=none",
    "categoryId=bad&subcategoryId=none",
    "categoryId=one&categoryId=two",
  ])
    expect(
      (
        await request.get(`/api/finance/transactions?month=2026-12&${query}`)
      ).status(),
    ).toBe(400);
  const anonymous = await playwright.request.newContext({ baseURL: origin });
  expect(
    (
      await anonymous.get("/api/finance/summary/taxonomy?month=2026-12")
    ).status(),
  ).toBe(401);
  await anonymous.dispose();
});
test("P7 taxonomy HTTP complete-month totals reconcile beyond paging and child usage", async ({
  request,
}) => {
  await login(request);
  const c = await upgrade(request),
    p = c.configuration.expense.categories[0],
    child = p.subcategories![0];
  for (let n = 0; n < 27; n++)
    expect(
      (
        await request.post("/api/finance/transactions", {
          headers,
          data: {
            ...fields,
            id: crypto.randomUUID(),
            contractVersion: 2,
            categoryId: p.id,
            subcategoryId: child.id,
            subcategoryLabel: child.name,
            amount: "1.01",
          },
        })
      ).status(),
    ).toBe(201);
  const listing = await (
    await request.get(
      `/api/finance/transactions?month=2026-12&categoryId=${p.id}&subcategoryId=${child.id}`,
    )
  ).json();
  expect(listing.count).toBeGreaterThan(25);
  expect(listing.items).toHaveLength(25);
  const totals = await request.get(
    "/api/finance/summary/taxonomy?month=2026-12",
  );
  expect(totals.status()).toBe(200);
  const breakdown = await totals.json(),
    summary = await (
      await request.get("/api/finance/summary?month=2026-12")
    ).json();
  expect(breakdown.total).toBe(summary.expense);
  expect(
    breakdown.items.reduce(
      (s: number, r: { amount: number }) => s + r.amount,
      0,
    ),
  ).toBe(breakdown.total);
  expect(
    (await configuration(request)).usage?.[`subcategory:${child.id}`],
  ).toBeGreaterThan(25);
});
for (const width of [320, 390, 768, 1440])
  for (const theme of ["light", "dark"] as const)
    test(`P7 taxonomy account configuration/editor accessible and isolated ${width} ${theme}`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 1000 });
      await page.emulateMedia({ colorScheme: theme });
      await login(page.request, "alpha@example.test");
      await page.addInitScript(() => {
        localStorage.setItem(
          "raas_paisa_demo_transactions_v1",
          "do not read or overwrite",
        );
      });
      await page.goto("/account");
      await expect(
        page.getByRole("heading", {
          name: "Account transactions",
          exact: true,
        }),
      ).toBeVisible();
      const before = await finance(page);
      await page
        .getByRole("button", { name: "Configuration", exact: true })
        .click();
      await expect(
        page
          .getByRole("region", {
            name: "Account subcategory upgrade",
            exact: true,
          })
          .or(
            page.getByRole("region", {
              name: "Account taxonomy configuration",
              exact: true,
            }),
          ),
      ).toBeVisible();
      const upgradeButton = page.getByRole("button", {
        name: "Enable account subcategories",
        exact: true,
      });
      if (await upgradeButton.count()) {
        await page
          .getByRole("checkbox", {
            name: "I understand that this upgrades only my online account and older clients must reload.",
          })
          .check();
        await upgradeButton.click();
      }
      await expect(
        page.getByRole("region", { name: "Account taxonomy configuration" }),
      ).toBeVisible();
      const parent = page.locator(".subcategory-manager").filter({
        has: page.locator("summary", {
          hasText: "Subcategories for Food & drinks",
        }),
      });
      await parent.locator("summary").click();
      await parent
        .getByRole("button", {
          name: "Add subcategory to Food & drinks",
          exact: true,
        })
        .click();
      const name = `Child ${width} ${theme}`;
      await page
        .getByRole("textbox", { name: "Subcategory name", exact: true })
        .fill(name);
      await page
        .getByRole("dialog")
        .getByRole("button", { name: "Add subcategory", exact: true })
        .click();
      await expect(parent.getByText(name, { exact: true })).toBeVisible();
      async function scan(state: string) {
        expect(
          await page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
        ).toBe(true);
        expect(
          (
            await new AxeBuilder({ page })
              .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
              .analyze()
          ).violations,
        ).toEqual([]);
        await mkdir("reports/p7-taxonomy", { recursive: true });
        await page.screenshot({
          path: `reports/p7-taxonomy/${state}-${width}-${theme}.png`,
          fullPage: true,
        });
      }
      await scan("configuration");
      await page
        .getByRole("button", { name: "Transactions", exact: true })
        .click();
      await page
        .getByRole("button", { name: "Add transaction", exact: true })
        .click();
      await page
        .getByRole("textbox", { name: "Description", exact: true })
        .fill(`Account child ${width} ${theme}`);
      await page.getByLabel("Amount (INR)", { exact: true }).fill("12.34");
      await page
        .getByRole("combobox", { name: "Category", exact: true })
        .click();
      await page
        .getByRole("option", { name: "Food & drinks", exact: true })
        .click();
      await page
        .getByRole("combobox", { name: "Subcategory (optional)", exact: true })
        .click();
      await page.getByRole("option", { name, exact: true }).click();
      await scan("editor");
      await page
        .getByRole("button", { name: "Add transaction", exact: true })
        .click();
      await expect(page.locator("[data-transaction-screen]")).toHaveCount(0);
      await page
        .getByRole("combobox", { name: "Expense parent filter" })
        .selectOption("expense-category-0");
      const config = await configuration(page.request),
        child = config.configuration.expense.categories[0].subcategories!.find(
          (c) => c.name === name,
        )!;
      await page
        .getByRole("combobox", { name: "Subcategory filter" })
        .selectOption(child.id);
      await expect(
        page.getByRole("button", {
          name: `View details for Account child ${width} ${theme}`,
          exact: true,
        }),
      ).toBeVisible();
      await scan("breakdown");
      expect(await finance(page)).toEqual(before);
    });
test("P7 taxonomy version conflicts retain transaction draft without local writes", async ({
  page,
}) => {
  await login(page.request, "alpha@example.test");
  await page.goto("/account");
  await expect(
    page.getByRole("heading", { name: "Account transactions", exact: true }),
  ).toBeVisible();
  const before = await finance(page);
  await page
    .getByRole("button", { name: "Add transaction", exact: true })
    .click();
  await page
    .getByRole("textbox", { name: "Description", exact: true })
    .fill("Retained account draft");
  await page.getByLabel("Amount (INR)", { exact: true }).fill("12.34");
  await page.route("**/api/finance/transactions", (route) =>
    route.fulfill({
      status: 409,
      contentType: "application/json",
      body: JSON.stringify({
        error: "Reload the current app and review this account format.",
        code: "UPGRADE_REQUIRED",
      }),
    }),
  );
  await page
    .getByRole("button", { name: "Add transaction", exact: true })
    .click();
  await expect(
    page.locator("[data-transaction-screen]").getByRole("alert"),
  ).toContainText("inputs are kept");
  await expect(
    page.getByRole("textbox", { name: "Description", exact: true }),
  ).toHaveValue("Retained account draft");
  expect(await finance(page)).toEqual(before);
});

test("P7 taxonomy account offline transaction save retains draft and never queues a retry", async ({
  page,
  context,
}) => {
  await login(page.request, "alpha@example.test");
  await upgrade(page.request);
  await page.goto("/account");
  await expect(
    page.getByRole("heading", { name: "Account transactions", exact: true }),
  ).toBeVisible();
  const before = await finance(page);
  await page
    .getByRole("button", { name: "Add transaction", exact: true })
    .click();
  await page
    .getByRole("textbox", { name: "Description", exact: true })
    .fill("Offline account draft");
  await page.getByLabel("Amount (INR)", { exact: true }).fill("45.67");
  await context.setOffline(true);
  await page
    .getByRole("button", { name: "Add transaction", exact: true })
    .click();
  await expect(
    page.locator("[data-transaction-screen]").getByRole("alert"),
  ).toContainText("inputs are kept");
  await expect(page.getByLabel("Amount (INR)", { exact: true })).toHaveValue(
    "45.67",
  );
  expect(await finance(page)).toEqual(before);
  await context.setOffline(false);
  const rows = await (
    await page.request.get(
      "/api/finance/transactions?month=2026-12&search=Offline%20account%20draft",
    )
  ).json();
  expect(rows.count).toBe(0);
});
test("P7 taxonomy configuration CAS failure keeps a child draft until explicit review", async ({
  page,
}) => {
  await login(page.request, "alpha@example.test");
  await upgrade(page.request);
  await page.goto("/account");
  await expect(
    page.getByRole("heading", { name: "Account transactions", exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Configuration", exact: true })
    .click();
  await expect(
    page.getByRole("region", { name: "Account taxonomy configuration" }),
  ).toBeVisible();
  const parent = page.locator(".subcategory-manager").filter({
    has: page.locator("summary", {
      hasText: "Subcategories for Food & drinks",
    }),
  });
  await parent.locator("summary").click();
  await parent
    .getByRole("button", {
      name: "Add subcategory to Food & drinks",
      exact: true,
    })
    .click();
  await page
    .getByRole("textbox", { name: "Subcategory name", exact: true })
    .fill("Unsent child draft");
  const c = await configuration(page.request);
  expect(
    (
      await page.request.patch("/api/finance/configuration", {
        headers,
        data: {
          contractVersion: 2,
          configuration: c.configuration,
          revision: c.revision,
        },
      })
    ).status(),
  ).toBe(200);
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Add subcategory", exact: true })
    .click();
  await expect(page.getByRole("dialog").getByRole("alert")).toContainText(
    "changed",
  );
  await expect(
    page.getByRole("textbox", { name: "Subcategory name", exact: true }),
  ).toHaveValue("Unsent child draft");
  expect(
    (
      await configuration(page.request)
    ).configuration.expense.categories[0].subcategories!.some(
      (c) => c.name === "Unsent child draft",
    ),
  ).toBe(false);
});
