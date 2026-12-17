// Test-double production browser/HTTP coverage, not hosted Supabase certification.
import {
  test,
  expect,
  type APIRequestContext,
  type Page,
} from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { mkdir } from "node:fs/promises";
const origin = "http://localhost:3002",
  headers = { Origin: origin };
async function login(r: APIRequestContext) {
  expect(
    (
      await r.post("/api/auth/session", {
        headers,
        data: {
          action: "login",
          email: "beta@example.test",
          password: "correct-horse-one",
        },
      })
    ).status(),
  ).toBe(200);
  await r.post("/api/finance/workspace", { headers });
  let c = await (await r.get("/api/finance/configuration")).json();
  if (c.contractVersion !== 2) {
    c.configuration.expense.categories.forEach(
      (p: any) => (p.subcategories = []),
    );
    const res = await r.patch("/api/finance/configuration", {
      headers,
      data: {
        contractVersion: 2,
        configuration: c.configuration,
        revision: c.revision,
      },
    });
    expect(res.status()).toBe(200);
    c = await res.json();
  }
  return c;
}
async function read(r: APIRequestContext, month = "2098-12") {
  const res = await r.get(`/api/finance/budgets?month=${month}`);
  expect(res.status()).toBe(200);
  return res.json();
}
async function clean(r: APIRequestContext, month = "2098-12") {
  const s = await read(r, month);
  if (s.budget)
    expect(
      (
        await r.delete(`/api/finance/budgets/${s.budget.id}`, {
          headers,
          data: {
            contractVersion: 2,
            configurationRevision: s.configurationRevision,
            revision: s.budget.revision,
            confirmPastEdit: true,
          },
        })
      ).status(),
    ).toBe(200);
}
async function create(r: APIRequestContext, month = "2098-12") {
  await clean(r, month);
  const s = await read(r, month);
  const body = {
    contractVersion: 2,
    id: crypto.randomUUID(),
    month,
    configurationRevision: s.configurationRevision,
    confirmPastEdit: true,
    limit: "1000.01",
    allocations: [
      { categoryId: s.parents.find((p: any) => p.active).id, limit: "0" },
    ],
  };
  const res = await r.post("/api/finance/budgets", { headers, data: body });
  expect(res.status()).toBe(201);
  return { body, s: await read(r, month) };
}
async function open(page: Page, month = "2098-12") {
  await login(page.request);
  await page.goto("/account");
  const region = page.getByRole("navigation", { name: "Account workspace" });
  await expect(region).toBeVisible();
  await page
    .getByRole("navigation", { name: "Account workspace" })
    .getByRole("button", { name: "Budgets", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Account monthly budgets" }),
  ).toBeVisible();
  await page.getByLabel("Account budget month").fill(month);
  await expect(
    page.getByRole("button", {
      name: /Set account budget|Edit account budget/,
      exact: true,
    }),
  ).toBeEnabled();
}
test("P7 budget HTTP strict/auth/origin/query/body/format guards and private no-store", async ({
  request,
  playwright,
}) => {
  const anon = await playwright.request.newContext({ baseURL: origin });
  expect((await anon.get("/api/finance/budgets?month=2098-12")).status()).toBe(
    401,
  );
  await anon.dispose();
  await login(request);
  for (const query of [
    "",
    "?month=2098-13",
    "?month=2098-12&month=2098-11",
    "?month=2098-12&limit=25",
  ])
    expect((await request.get("/api/finance/budgets" + query)).status()).toBe(
      400,
    );
  const response = await request.get("/api/finance/budgets?month=2098-12");
  expect(response.headers()["cache-control"]).toContain("no-store");
  expect(
    (
      await request.post("/api/finance/budgets", { headers, data: {} })
    ).status(),
  ).toBe(409);
  expect(
    (
      await request.post("/api/finance/budgets", {
        headers: { Origin: "https://evil.test" },
        data: {},
      })
    ).status(),
  ).toBe(403);
  expect(
    (
      await request.patch("/api/finance/budgets/not-uuid", {
        headers,
        data: { contractVersion: 2 },
      })
    ).status(),
  ).toBe(400);
});
test("P7 budget HTTP create/read/update conflict/delete and owner isolation", async ({
  request,
  playwright,
}) => {
  await login(request);
  const { body, s } = await create(request);
  expect(s.budget.limitPaise).toBe(100001);
  expect(s.budget.allocations[0].limitPaise).toBe(0);
  expect(
    (
      await request.post("/api/finance/budgets", {
        headers,
        data: { ...body, user_id: "forged" },
      })
    ).status(),
  ).toBe(400);
  expect(
    (
      await request.post("/api/finance/budgets", { headers, data: body })
    ).status(),
  ).toBe(409);
  const other = await playwright.request.newContext({ baseURL: origin });
  await other.post("/api/auth/session", {
    headers,
    data: {
      action: "login",
      email: "alpha@example.test",
      password: "correct-horse-one",
    },
  });
  await other.post("/api/finance/workspace", { headers });
  expect(
    (
      await other.delete(`/api/finance/budgets/${s.budget.id}`, {
        headers,
        data: {
          contractVersion: 2,
          configurationRevision: 1,
          revision: s.budget.revision,
          confirmPastEdit: true,
        },
      })
    ).status(),
  ).not.toBe(200);
  await other.dispose();
  const update = {
    contractVersion: 2,
    configurationRevision: s.configurationRevision,
    revision: s.budget.revision,
    confirmPastEdit: true,
    limit: "1500",
    allocations: [],
  };
  expect(
    (
      await request.patch(`/api/finance/budgets/${s.budget.id}`, {
        headers,
        data: update,
      })
    ).status(),
  ).toBe(200);
  expect(
    (
      await request.patch(`/api/finance/budgets/${s.budget.id}`, {
        headers,
        data: update,
      })
    ).status(),
  ).toBe(409);
  await clean(request);
});
test("P7 budget HTTP preceding-copy preview revisions and explicit replacement", async ({
  request,
}) => {
  await login(request);
  const { s: source } = await create(request, "2098-11");
  const { s: target } = await create(request);
  const preview = await (
    await request.get("/api/finance/budgets/copy?month=2098-12")
  ).json();
  expect(preview.source.budget.id).toBe(source.budget.id);
  const body = {
    contractVersion: 2,
    id: target.budget.id,
    month: "2098-12",
    revision: target.budget.revision,
    configurationRevision: target.configurationRevision,
    sourceId: source.budget.id,
    sourceRevision: source.budget.revision,
    confirmPastEdit: true,
    confirmReplace: false,
    acknowledgeExcluded: true,
  };
  expect(
    (
      await request.post("/api/finance/budgets/copy", { headers, data: body })
    ).status(),
  ).toBe(400);
  expect(
    (
      await request.post("/api/finance/budgets/copy", {
        headers,
        data: {
          ...body,
          confirmReplace: true,
          sourceRevision: source.budget.revision + 1,
        },
      })
    ).status(),
  ).toBe(409);
  expect(
    (
      await request.post("/api/finance/budgets/copy", {
        headers,
        data: { ...body, confirmReplace: true },
      })
    ).status(),
  ).toBe(200);
  await clean(request);
  await clean(request, "2098-11");
});
test("P7 budget browser draft stays on offline/conflict, explicit reload and back; demo untouched", async ({
  page,
  context,
}) => {
  await login(page.request);
  await clean(page.request);
  await open(page);
  const before = await page.evaluate(() =>
    JSON.stringify(
      Object.fromEntries(
        Object.keys(localStorage)
          .filter((k) => /demo/.test(k))
          .map((k) => [k, localStorage.getItem(k)]),
      ),
    ),
  );
  await page
    .getByRole("button", { name: "Set account budget", exact: true })
    .click();
  await page.getByLabel("Account overall limit (INR)").fill("1234.56");
  await context.setOffline(true);
  await page
    .getByRole("button", { name: "Save account budget", exact: true })
    .click();
  await expect(
    page.locator(".budget-workspace").getByRole("alert"),
  ).toContainText("online connection");
  await expect(page.getByLabel("Account overall limit (INR)")).toHaveValue(
    "1234.56",
  );
  await context.setOffline(false);
  await create(page.request);
  await page
    .getByRole("button", { name: "Save account budget", exact: true })
    .click();
  await expect(
    page.locator(".budget-workspace").getByRole("alert"),
  ).toContainText("changed");
  await expect(page.getByLabel("Account overall limit (INR)")).toHaveValue(
    "1234.56",
  );
  await page.getByRole("button", { name: "Reload saved version" }).click();
  await expect(page.getByLabel("Account overall limit (INR)")).toHaveValue(
    "1000.01",
  );
  await page.goBack();
  await expect(
    page.getByRole("button", { name: "Edit account budget", exact: true }),
  ).toBeFocused();
  expect(
    await page.evaluate(() =>
      JSON.stringify(
        Object.fromEntries(
          Object.keys(localStorage)
            .filter((k) => /demo/.test(k))
            .map((k) => [k, localStorage.getItem(k)]),
        ),
      ),
    ),
  ).toBe(before);
  await clean(page.request);
});
test("P7 budget browser saves exact amounts, zero allocation, confirmed deletion and missing plan", async ({
  page,
}) => {
  await login(page.request);
  await clean(page.request);
  await open(page);
  await page
    .getByRole("button", { name: "Set account budget", exact: true })
    .click();
  await page.getByLabel("Account overall limit (INR)").fill("1000.01");
  const checkbox = page.getByRole("checkbox", { name: /^Allocate / }).first();
  await checkbox.check();
  await page
    .getByRole("button", { name: "Save account budget", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Edit account budget", exact: true }),
  ).toBeVisible();
  expect((await read(page.request)).budget.limitPaise).toBe(100001);
  await page
    .getByRole("button", { name: "Delete account budget", exact: true })
    .click();
  await expect(page.locator("[data-account-budget-form]")).toContainText(
    "Transactions, configuration",
  );
  await page
    .getByRole("button", { name: "Delete budget", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Set account budget", exact: true }),
  ).toBeVisible();
});
test("P7 budget browser past acknowledgement resets on edits, copy requires replacement", async ({
  page,
}) => {
  await login(page.request);
  await clean(page.request, "1901-01");
  await open(page, "1901-01");
  await page
    .getByRole("button", { name: "Set account budget", exact: true })
    .click();
  await page.getByLabel("Account overall limit (INR)").fill("10");
  await expect(
    page.getByRole("button", { name: "Save account budget", exact: true }),
  ).toBeDisabled();
  await page.getByLabel("I confirm this change to a past month.").check();
  await page.getByLabel("Account overall limit (INR)").fill("20");
  await expect(
    page.getByLabel("I confirm this change to a past month."),
  ).not.toBeChecked();
  await page.getByRole("button", { name: "Cancel", exact: true }).click();
  await create(page.request, "2098-11");
  await create(page.request);
  await page.getByLabel("Account budget month").fill("2098-12");
  await expect(
    page.getByRole("button", { name: "Edit account budget", exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Copy previous month", exact: true })
    .click();
  await expect(
    page.getByText("Limits only, never transactions", { exact: false }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Confirm account copy" }),
  ).toBeDisabled();
  await page
    .getByLabel("Replace this month’s existing budget and allocations.")
    .check();
  await page.getByRole("button", { name: "Confirm account copy" }).click();
  await expect(
    page.getByRole("button", { name: "Edit account budget", exact: true }),
  ).toBeVisible();
  await clean(page.request);
  await clean(page.request, "2098-11");
});
for (const theme of ["light", "dark"])
  test(`P7 budget ${theme} 320/390/768/1440 accessible layout and screenshots`, async ({
    page,
  }) => {
    await login(page.request);
    await create(page.request);
    await create(page.request, "2098-11");
    await page.addInitScript(
      (t) => localStorage.setItem("raas_paisa_theme_v1", t),
      theme,
    );
    await open(page);
    await mkdir("reports/p7-budgets", { recursive: true });
    for (const width of [320, 390, 768, 1440]) {
      await page.setViewportSize({ width, height: 1000 });
      for (const view of ["overview", "editor", "copy"]) {
        if (view === "editor")
          await page
            .getByRole("button", { name: "Edit account budget", exact: true })
            .click();
        if (view === "copy") {
          await page
            .getByRole("button", { name: "Cancel", exact: true })
            .click();
          await page
            .getByRole("button", { name: "Copy previous month", exact: true })
            .click();
        }
        if (view === "copy")
          await expect(
            page.getByLabel(
              "Replace this month’s existing budget and allocations.",
            ),
          ).toBeVisible();
        await expect(page.locator(".budget-workspace")).toBeVisible();
        expect(
          await page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
        ).toBe(true);
        expect(
          (
            await new AxeBuilder({ page })
              .include(".budget-workspace")
              .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
              .analyze()
          ).violations,
        ).toEqual([]);
        await page.screenshot({
          path: `reports/p7-budgets/${width}-${theme}-${view}.png`,
          fullPage: true,
        });
      }
      await page.getByRole("button", { name: "Cancel", exact: true }).click();
    }
    await clean(page.request);
  });
