// Built account UI against the local gateway double; not hosted Supabase certification.
import {
  test,
  expect,
  type Page,
  type APIRequestContext,
} from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { mkdir } from "node:fs/promises";
const headers = { Origin: "http://localhost:3002" };
const name = (prefix: string) => `${prefix} ${crypto.randomUUID().slice(0, 6)}`;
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
}
async function seed(
  r: APIRequestContext,
  label = name("Savings"),
  patch: Record<string, unknown> = {},
) {
  const b = {
    contractVersion: 1,
    id: crypto.randomUUID(),
    initialObservationId: crypto.randomUUID(),
    initialRevisionId: crypto.randomUUID(),
    kind: "asset",
    group: "cash_bank",
    name: label,
    balance: "1000.01",
    valuationDate: "2020-01-01",
    note: "Opening value",
    ...patch,
  };
  expect(
    (await r.post("/api/finance/wealth/items", { headers, data: b })).status(),
  ).toBe(201);
  return b;
}
async function history(r: APIRequestContext, id: string) {
  const res = await r.get(
    `/api/finance/wealth/items/${id}/observations?limit=100`,
  );
  expect(res.status()).toBe(200);
  return res.json();
}
async function valuation(
  r: APIRequestContext,
  id: string,
  date: string,
  balance = "2000.02",
) {
  const h = await history(r, id),
    same = h.rows.find((o: any) => o.valuationDate === date);
  const body = {
    contractVersion: 1,
    id: crypto.randomUUID(),
    observationId: same?.observationId ?? crypto.randomUUID(),
    itemRevision: h.itemRevision,
    expectedObservationRevision: same?.revision ?? 0,
    valuationDate: date,
    balance,
    note: "API revision",
  };
  expect(
    (
      await r.post(`/api/finance/wealth/items/${id}/observations`, {
        headers,
        data: body,
      })
    ).status(),
  ).toBe(201);
  return body;
}
async function open(page: Page) {
  await login(page.request);
  await page.goto("/account");
  await page
    .getByRole("navigation", { name: "Account workspace" })
    .getByRole("button", { name: "Net worth", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Refresh wealth", exact: true }),
  ).toBeEnabled();
  await page.getByLabel("Wealth items per page").selectOption("100");
  await expect(
    page.getByRole("button", { name: "Refresh wealth", exact: true }),
  ).toBeEnabled();
}
const region = (p: Page) =>
  p.getByRole("region", { name: "Account wealth", exact: true });
const item = (p: Page, label: string) =>
  p.getByRole("article", { name: `${label} wealth item`, exact: true });
const form = (p: Page) =>
  p.getByRole("region", { name: "Account wealth form", exact: true });
async function openValue(page: Page, label: string, date = "2020-01-01") {
  await item(page, label)
    .getByRole("button", { name: `Record value for ${label}`, exact: true })
    .click();
  await page.getByLabel("Wealth valuation date", { exact: true }).fill(date);
  await expect(
    form(page).getByText("Observation revision 1.", { exact: false }),
  ).toBeVisible();
}
const finance = (p: Page) =>
  p.evaluate(() =>
    JSON.stringify(
      Object.fromEntries(
        Object.keys(localStorage)
          .filter((k) => /demo/.test(k))
          .map((k) => [k, localStorage.getItem(k)]),
      ),
    ),
  );
test("P7 wealth UI creates exact asset/debt and preserves demo/transaction/budget data", async ({
  page,
}) => {
  await open(page);
  const before = await finance(page),
    summary = await (
      await page.request.get("/api/finance/summary?month=2020-01")
    ).json(),
    budget = await (
      await page.request.get("/api/finance/budgets?month=2020-01")
    ).json();
  await page
    .getByRole("button", { name: "Add wealth item", exact: true })
    .click();
  const a = name("UI cash");
  await page.getByLabel("Wealth item name", { exact: true }).fill(a);
  await page.getByLabel("Wealth balance (INR)", { exact: true }).fill("0.01");
  await page
    .getByLabel("Wealth valuation date", { exact: true })
    .fill("2020-01-01");
  await page
    .getByRole("button", { name: "Create account item", exact: true })
    .click();
  await expect(item(page, a)).toContainText("₹0.01");
  await page
    .getByRole("button", { name: "Add wealth item", exact: true })
    .click();
  const debt = name("UI debt");
  await page
    .getByLabel("Wealth item type", { exact: true })
    .selectOption("liability");
  await expect(
    page.getByLabel("Wealth item group", { exact: true }),
  ).toHaveValue("credit_card");
  await page.getByLabel("Wealth item name", { exact: true }).fill(debt);
  await page
    .getByLabel("Wealth balance (INR)", { exact: true })
    .fill("2000.02");
  await page
    .getByLabel("Wealth valuation date", { exact: true })
    .fill("2020-01-01");
  await page
    .getByRole("button", { name: "Create account item", exact: true })
    .click();
  await expect(item(page, debt)).toContainText("Liability");
  expect(await finance(page)).toBe(before);
  expect(
    await (await page.request.get("/api/finance/summary?month=2020-01")).json(),
  ).toEqual(summary);
  expect(
    await (await page.request.get("/api/finance/budgets?month=2020-01")).json(),
  ).toEqual(budget);
});
test("P7 wealth UI correction retains old revision, requires renewed confirmation after editing", async ({
  page,
}) => {
  await login(page.request);
  const b = await seed(page.request);
  await open(page);
  await openValue(page, b.name);
  await page
    .getByLabel("Wealth balance (INR)", { exact: true })
    .fill("1234.56");
  await page
    .getByLabel(
      "I confirm this correction appends a revision for the selected date.",
    )
    .check();
  await page
    .getByLabel("Wealth valuation note", { exact: true })
    .fill("Corrected statement");
  await expect(
    page.getByLabel(
      "I confirm this correction appends a revision for the selected date.",
    ),
  ).not.toBeChecked();
  await expect(
    page.getByRole("button", { name: "Save valuation", exact: true }),
  ).toBeDisabled();
  await page
    .getByLabel(
      "I confirm this correction appends a revision for the selected date.",
    )
    .check();
  await page
    .getByRole("button", { name: "Save valuation", exact: true })
    .click();
  await expect(item(page, b.name)).toContainText("₹1,234.56");
  const h = await history(page.request, b.id);
  expect(h.totalDates).toBe(1);
  expect(h.totalRevisions).toBe(2);
  expect(h.rows.map((o: any) => o.amountPaise)).toEqual([123456, 100001]);
});
test("P7 wealth UI as-of unknown/stale 35/36-day boundary and invalid future input keeps date", async ({
  page,
}) => {
  await login(page.request);
  const b = await seed(page.request);
  await open(page);
  await page.getByLabel("Account wealth as-of date").fill("2019-12-31");
  await page.getByRole("button", { name: "Apply as-of date" }).click();
  await expect(item(page, b.name)).toContainText("Unknown");
  await expect(region(page)).toContainText("Incomplete");
  for (const [date, expected] of [
    ["2020-02-05", "Not stale"],
    ["2020-02-06", "Stale"],
  ]) {
    await page.getByLabel("Account wealth as-of date").fill(date);
    await page.getByRole("button", { name: "Apply as-of date" }).click();
    await expect(item(page, b.name)).toContainText(expected);
  }
  await page.getByLabel("Account wealth as-of date").fill("2100-01-01");
  await page.getByRole("button", { name: "Apply as-of date" }).click();
  await expect(region(page).getByRole("alert")).toContainText(
    "real as-of date",
  );
  await expect(page.getByLabel("Account wealth as-of date")).toHaveValue(
    "2100-01-01",
  );
});
test("P7 wealth UI metadata conflict retains draft until explicit reload, archive stays in totals/disclosure", async ({
  page,
}) => {
  await login(page.request);
  const b = await seed(page.request);
  await open(page);
  await item(page, b.name)
    .getByRole("button", { name: `Edit details for ${b.name}`, exact: true })
    .click();
  await page
    .getByLabel("Wealth item name", { exact: true })
    .fill("Unsaved rename");
  const newName = name("Server rename");
  expect(
    (
      await page.request.patch(`/api/finance/wealth/items/${b.id}`, {
        headers,
        data: {
          contractVersion: 1,
          revision: 1,
          name: newName,
          archived: false,
        },
      })
    ).status(),
  ).toBe(200);
  await page
    .getByRole("button", { name: "Save item details", exact: true })
    .click();
  await expect(form(page).getByRole("alert")).toContainText("changed");
  await expect(
    page.getByLabel("Wealth item name", { exact: true }),
  ).toHaveValue("Unsaved rename");
  await page.getByRole("button", { name: "Reload saved version" }).click();
  await expect(
    page.getByLabel("Wealth item name", { exact: true }),
  ).toHaveValue(newName);
  await page.getByLabel("Archive this item (its balance still counts)").check();
  await page
    .getByRole("button", { name: "Save item details", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Add wealth item", exact: true }),
  ).toBeVisible();
  await expect(item(page, newName)).toHaveCount(0);
  await page
    .getByText("Archived balances still count", { exact: true })
    .click();
  await page.getByLabel("Include archived items in the list").check();
  await expect(item(page, newName)).toContainText("Archived");
  expect(
    (await (await page.request.get("/api/finance/wealth?limit=100")).json())
      .totals.archivedAssetsPaise,
  ).toBeGreaterThanOrEqual(100001);
});
test("P7 wealth UI stale valuation item/date revisions keep input and explicit reload replaces saved fields", async ({
  page,
}) => {
  await login(page.request);
  const b = await seed(page.request);
  await open(page);
  await openValue(page, b.name);
  await page.getByLabel("Wealth balance (INR)", { exact: true }).fill("999.99");
  await page
    .getByLabel(
      "I confirm this correction appends a revision for the selected date.",
    )
    .check();
  await valuation(page.request, b.id, "2020-01-01", "2222.22");
  await page
    .getByRole("button", { name: "Save valuation", exact: true })
    .click();
  await expect(form(page).getByRole("alert")).toContainText("changed");
  await expect(
    page.getByLabel("Wealth balance (INR)", { exact: true }),
  ).toHaveValue("999.99");
  await page.getByRole("button", { name: "Reload saved version" }).click();
  await expect(
    page.getByLabel("Wealth balance (INR)", { exact: true }),
  ).toHaveValue("2222.22");
  await expect(
    page.getByLabel(
      "I confirm this correction appends a revision for the selected date.",
    ),
  ).not.toBeChecked();
});
test("P7 wealth UI offline draft retained, no automatic retry or local finance persistence", async ({
  page,
  context,
}) => {
  await login(page.request);
  const b = await seed(page.request);
  await open(page);
  const before = await finance(page);
  await openValue(page, b.name);
  await page.getByLabel("Wealth balance (INR)", { exact: true }).fill("55.55");
  await page
    .getByLabel(
      "I confirm this correction appends a revision for the selected date.",
    )
    .check();
  let writes = 0;
  page.on("request", (r) => {
    if (r.method() === "POST" && r.url().endsWith("/observations")) writes++;
  });
  await context.setOffline(true);
  await page
    .getByRole("button", { name: "Save valuation", exact: true })
    .click();
  await expect(form(page).getByRole("alert")).toContainText(
    "online connection",
  );
  await expect(
    page.getByLabel("Wealth balance (INR)", { exact: true }),
  ).toHaveValue("55.55");
  await context.setOffline(false);
  expect(writes).toBe(0);
  await page.getByRole("button", { name: "Cancel", exact: true }).click();
  await expect(item(page, b.name)).toBeVisible();
  expect((await history(page.request, b.id)).totalRevisions).toBe(1);
  expect(await finance(page)).toBe(before);
});
test("P7 wealth UI lost create response locks retry, checks stable IDs and confirms only one saved item", async ({
  page,
}) => {
  await open(page);
  await page
    .getByRole("button", { name: "Add wealth item", exact: true })
    .click();
  const label = name("Lost create");
  await page.getByLabel("Wealth item name", { exact: true }).fill(label);
  await page.getByLabel("Wealth balance (INR)", { exact: true }).fill("77.77");
  let submitted: any,
    writes = 0;
  await page.route("**/api/finance/wealth/items", async (route) => {
    if (route.request().method() !== "POST") return route.continue();
    writes++;
    submitted = route.request().postDataJSON();
    const res = await route.fetch();
    expect(res.status()).toBe(201);
    await route.abort("failed");
  });
  await page
    .getByRole("button", { name: "Create account item", exact: true })
    .click();
  await expect(form(page).getByRole("alert")).toContainText("uncertain");
  await expect(
    page.getByLabel("Wealth item name", { exact: true }),
  ).toBeDisabled();
  await expect(
    page.getByRole("button", { name: "Create account item", exact: true }),
  ).toBeDisabled();
  await page.getByRole("button", { name: "Check saved state" }).click();
  await expect(region(page)).toContainText("Saved state confirmed");
  expect(writes).toBe(1);
  const h = await history(page.request, submitted.id);
  expect(h.totalRevisions).toBe(1);
  expect(h.rows[0].id).toBe(submitted.initialRevisionId);
});
test("P7 wealth UI lost closure response is resolved by close-operation ID without duplicate zero", async ({
  page,
}) => {
  await login(page.request);
  const b = await seed(page.request);
  await open(page);
  await item(page, b.name)
    .getByRole("button", { name: `Close ${b.name}`, exact: true })
    .click();
  await page.getByLabel("Wealth closure date").fill("2020-02-01");
  await expect(form(page)).toContainText("Latest valuation: 2020-01-01");
  const confirm = page.getByLabel(
    "I confirm an explicit zero balance and closure on this date; earlier values remain in history.",
  );
  await confirm.check();
  await page.getByLabel("Wealth closure date").fill("2020-02-02");
  await expect(confirm).not.toBeChecked();
  await expect(form(page)).toContainText("No saved observation on 2020-02-02");
  await confirm.check();
  let submitted: any,
    writes = 0;
  await page.route(
    `**/api/finance/wealth/items/${b.id}/close`,
    async (route) => {
      writes++;
      submitted = route.request().postDataJSON();
      const response = await route.fetch();
      expect(response.status()).toBe(200);
      await route.abort("failed");
    },
  );
  await page
    .getByRole("button", { name: "Confirm zero and close", exact: true })
    .click();
  await expect(form(page).getByRole("alert")).toContainText("uncertain");
  await page.getByRole("button", { name: "Check saved state" }).click();
  await expect(region(page)).toContainText("Saved state confirmed");
  const h = await history(page.request, b.id);
  expect(h.closeOperationId).toBe(submitted.id);
  expect(h.totalRevisions).toBe(2);
  expect(h.rows[0].amountPaise).toBe(0);
  expect(writes).toBe(1);
});
test("P7 wealth UI failed-before-commit check never retries; explicit reset keeps original stable IDs", async ({
  page,
}) => {
  await open(page);
  await page
    .getByRole("button", { name: "Add wealth item", exact: true })
    .click();
  const label = name("No commit");
  await page.getByLabel("Wealth item name", { exact: true }).fill(label);
  await page.getByLabel("Wealth balance (INR)", { exact: true }).fill("88.88");
  let first: any;
  await page.route(
    "**/api/finance/wealth/items",
    async (route) => {
      first = route.request().postDataJSON();
      await route.abort("failed");
    },
    { times: 1 },
  );
  await page
    .getByRole("button", { name: "Create account item", exact: true })
    .click();
  await expect(form(page).getByRole("alert")).toContainText("uncertain");
  await page.getByRole("button", { name: "Check saved state" }).click();
  await expect(form(page).getByRole("alert")).toContainText(
    "No matching saved operation",
  );
  await expect(
    page.getByRole("button", { name: "Create account item", exact: true }),
  ).toBeDisabled();
  await page
    .getByRole("button", { name: "Reset draft after saved-state review" })
    .click();
  await expect(
    page.getByLabel("Wealth item name", { exact: true }),
  ).toHaveValue("");
  await page.getByLabel("Wealth item name", { exact: true }).fill(label);
  await page.getByLabel("Wealth balance (INR)", { exact: true }).fill("88.88");
  await page
    .getByRole("button", { name: "Create account item", exact: true })
    .click();
  await expect(region(page)).toContainText("Account wealth saved");
  expect((await history(page.request, first.id)).rows[0].id).toBe(
    first.initialRevisionId,
  );
});
test("P7 wealth UI history pages old dates, correction opens right logical ID and browser Back restores history", async ({
  page,
}) => {
  await login(page.request);
  const b = await seed(page.request);
  for (let n = 1; n <= 26; n++)
    await valuation(
      page.request,
      b.id,
      `2020-02-${String(n).padStart(2, "0")}`,
      String(n),
    );
  await open(page);
  await item(page, b.name)
    .getByRole("button", { name: `History for ${b.name}`, exact: true })
    .click();
  await expect(
    page.getByRole("region", { name: "Account wealth history" }),
  ).toContainText("27 valuation dates");
  await page.getByRole("button", { name: "Older revisions" }).click();
  await expect(
    page.getByRole("article", { name: "2020-01-01 revision 1", exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", {
      name: "Correct value dated 2020-01-01",
      exact: true,
    })
    .click();
  await expect(
    page.getByLabel("Wealth balance (INR)", { exact: true }),
  ).toHaveValue("1000.01");
  await expect(form(page)).toContainText("Observation revision 1.");
  await page.goBack();
  await expect(
    page.getByRole("region", { name: "Account wealth history" }),
  ).toBeVisible();
  expect((await history(page.request, b.id)).totalRevisions).toBe(27);
});
test("P7 wealth UI month-end range uses leap day and matches full-owner API totals, future rejected", async ({
  page,
}) => {
  await open(page);
  await page
    .getByRole("button", { name: "Month-end trends", exact: true })
    .click();
  await page.getByLabel("Trend end month").fill("2020-02");
  await page.getByLabel("Trend month count").fill("2");
  await page.getByRole("button", { name: "Apply trend range" }).click();
  await expect(page.getByRole("table")).toContainText("2020-02-29");
  await expect(page.getByRole("table")).toContainText("2020-01-31");
  const t = await (
    await page.request.get(
      "/api/finance/wealth/trends?endMonth=2020-02&count=2",
    )
  ).json();
  for (const p of t.points) {
    const s = await (
      await page.request.get(`/api/finance/wealth?asOf=${p.asOf}&limit=1`)
    ).json();
    expect(s.totals).toEqual(p.totals);
  }
  await page.getByLabel("Trend end month").fill("2100-01");
  await page.getByRole("button", { name: "Apply trend range" }).click();
  await expect(region(page).getByRole("alert")).toContainText(
    "completed month",
  );
});
test("P7 wealth UI pending write blocks browser Back and account navigation; commits once", async ({
  page,
}) => {
  await open(page);
  await page
    .getByRole("button", { name: "Add wealth item", exact: true })
    .click();
  await page
    .getByLabel("Wealth item name", { exact: true })
    .fill(name("Pending"));
  await page.getByLabel("Wealth balance (INR)", { exact: true }).fill("1");
  let release!: () => void, arrived!: () => void;
  const hold = new Promise<void>((resolve) => (release = resolve)),
    seen = new Promise<void>((resolve) => (arrived = resolve));
  let id = "";
  await page.route("**/api/finance/wealth/items", async (route) => {
    id = route.request().postDataJSON().id;
    const response = await route.fetch();
    arrived();
    await hold;
    await route.fulfill({ response });
  });
  await page
    .getByRole("button", { name: "Create account item", exact: true })
    .click();
  await seen;
  await expect(
    page
      .getByRole("navigation", { name: "Account workspace" })
      .getByRole("button", { name: "Transactions", exact: true }),
  ).toBeDisabled();
  await page.goBack();
  await expect(form(page)).toBeVisible();
  release();
  await expect(region(page)).toContainText("Account wealth saved");
  expect((await history(page.request, id)).totalRevisions).toBe(1);
});
test("P7 wealth UI invalid creation focuses error without dropping fields or sending writes", async ({
  page,
}) => {
  await open(page);
  await page
    .getByRole("button", { name: "Add wealth item", exact: true })
    .click();
  const label = name("Invalid");
  await page.getByLabel("Wealth item name", { exact: true }).fill(label);
  await page.getByLabel("Wealth balance (INR)", { exact: true }).fill("-1");
  let writes = 0;
  page.on("request", (r) => {
    if (r.method() === "POST" && r.url().endsWith("/wealth/items")) writes++;
  });
  await page
    .getByRole("button", { name: "Create account item", exact: true })
    .click();
  await expect(form(page).getByRole("alert")).toBeFocused();
  await expect(
    page.getByLabel("Wealth balance (INR)", { exact: true }),
  ).toHaveValue("-1");
  await page.getByLabel("Wealth balance (INR)", { exact: true }).fill("1");
  await page
    .getByLabel("Wealth valuation date", { exact: true })
    .fill("2100-01-01");
  await page
    .getByRole("button", { name: "Create account item", exact: true })
    .click();
  await expect(form(page).getByRole("alert")).toContainText("future");
  await expect(
    page.getByLabel("Wealth item name", { exact: true }),
  ).toHaveValue(label);
  expect(writes).toBe(0);
});
test("P7 wealth UI lost metadata response checks current matching values with no duplicate save", async ({
  page,
}) => {
  await login(page.request);
  const b = await seed(page.request);
  await open(page);
  await item(page, b.name)
    .getByRole("button", { name: `Edit details for ${b.name}`, exact: true })
    .click();
  const next = name("Confirmed rename");
  await page.getByLabel("Wealth item name", { exact: true }).fill(next);
  let writes = 0;
  await page.route(`**/api/finance/wealth/items/${b.id}`, async (route) => {
    writes++;
    const response = await route.fetch();
    expect(response.status()).toBe(200);
    await route.abort("failed");
  });
  await page
    .getByRole("button", { name: "Save item details", exact: true })
    .click();
  await expect(form(page).getByRole("alert")).toContainText("uncertain");
  await page.getByRole("button", { name: "Check saved state" }).click();
  await expect(region(page)).toContainText("Saved state confirmed");
  expect(writes).toBe(1);
  expect((await history(page.request, b.id)).itemRevision).toBe(2);
});
test("P7 wealth UI existing-date zero closure retains history and earlier correction, blocks later nonzero values", async ({
  page,
}) => {
  await login(page.request);
  const b = await seed(page.request);
  await valuation(page.request, b.id, "2020-02-01");
  await open(page);
  await item(page, b.name)
    .getByRole("button", { name: `Close ${b.name}`, exact: true })
    .click();
  await page.getByLabel("Wealth closure date").fill("2019-12-31");
  await expect(form(page)).toContainText("Latest valuation: 2020-02-01");
  await page
    .getByLabel(
      "I confirm an explicit zero balance and closure on this date; earlier values remain in history.",
    )
    .check();
  await page
    .getByRole("button", { name: "Confirm zero and close", exact: true })
    .click();
  await expect(form(page).getByRole("alert")).toContainText("precede");
  await page.getByLabel("Wealth closure date").fill("2020-02-01");
  await expect(form(page)).toContainText("Observation revision 1.");
  await page
    .getByLabel(
      "I confirm an explicit zero balance and closure on this date; earlier values remain in history.",
    )
    .check();
  await page
    .getByRole("button", { name: "Confirm zero and close", exact: true })
    .click();
  await expect(item(page, b.name)).toContainText("Closed 2020-02-01");
  let h = await history(page.request, b.id);
  expect(h.totalDates).toBe(2);
  expect(h.totalRevisions).toBe(3);
  await item(page, b.name)
    .getByRole("button", { name: `Record value for ${b.name}`, exact: true })
    .click();
  await page
    .getByLabel("Wealth valuation date", { exact: true })
    .fill("2020-02-02");
  await expect(form(page)).toContainText("No saved observation on 2020-02-02");
  await page.getByLabel("Wealth balance (INR)", { exact: true }).fill("1");
  await page
    .getByRole("button", { name: "Save valuation", exact: true })
    .click();
  await expect(form(page).getByRole("alert")).toContainText("closed");
  await page
    .getByLabel("Wealth valuation date", { exact: true })
    .fill("2020-01-01");
  await expect(form(page)).toContainText("Observation revision 1.");
  await page.getByLabel("Wealth balance (INR)", { exact: true }).fill("7.77");
  await page
    .getByLabel(
      "I confirm this correction appends a revision for the selected date.",
    )
    .check();
  await page
    .getByRole("button", { name: "Save valuation", exact: true })
    .click();
  await expect(item(page, b.name)).toContainText("₹0.00");
  h = await history(page.request, b.id);
  expect(h.totalRevisions).toBe(4);
  expect(
    h.rows.find(
      (o: any) => o.valuationDate === "2020-01-01" && o.currentRevision,
    ).amountPaise,
  ).toBe(777);
});
test("P7 wealth UI unavailable read fails closed, then explicit refresh restores totals", async ({
  page,
}) => {
  await open(page);
  await page.route(
    "**/api/finance/wealth?**",
    (route) =>
      route.fulfill({
        status: 503,
        json: { error: "Temporary wealth read failure" },
      }),
    { times: 1 },
  );
  await page
    .getByRole("button", { name: "Refresh wealth", exact: true })
    .click();
  await expect(region(page).getByRole("alert")).toContainText(
    "No zero balance",
  );
  await expect(region(page).locator(".wealth-stats")).toHaveCount(0);
  await page
    .getByRole("button", { name: "Refresh wealth", exact: true })
    .click();
  await expect(region(page).locator(".wealth-stats")).toBeVisible();
});
test("P7 wealth UI item pagination keeps full-owner totals, not page-only values", async ({
  page,
}) => {
  await login(page.request);
  for (let n = 0; n < 11; n++) await seed(page.request, name(`Page ${n}`));
  await open(page);
  const totals = await region(page).locator(".wealth-stats").innerText();
  await page.getByLabel("Wealth items per page").selectOption("10");
  await expect(
    page.getByRole("button", { name: "Next items", exact: true }),
  ).toBeEnabled();
  expect(await region(page).locator(".wealth-stats").innerText()).toBe(totals);
  await page.getByRole("button", { name: "Next items", exact: true }).click();
  await expect(region(page).getByText("Page 2", { exact: true })).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Previous items", exact: true }),
  ).toBeEnabled();
  expect(await region(page).locator(".wealth-stats").innerText()).toBe(totals);
});
for (const theme of ["light", "dark"])
  for (const width of [320, 390, 768, 1440])
    test(`P7 wealth UI accessible responsive views ${width} ${theme}`, async ({
      page,
    }) => {
      await login(page.request);
      const b = await seed(page.request, `Screen ${theme} ${width}`);
      await page.addInitScript(
        (t) => localStorage.setItem("raas_paisa_theme_v1", t),
        theme,
      );
      await page.setViewportSize({ width, height: 1000 });
      await open(page);
      await mkdir("reports/p7-wealth-ui", { recursive: true });
      async function capture(view: string) {
        await expect(region(page)).toBeVisible();
        expect(
          await page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
        ).toBe(true);
        expect(
          (
            await new AxeBuilder({ page })
              .include(".account-wealth")
              .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
              .analyze()
          ).violations,
        ).toEqual([]);
        await page.screenshot({
          path: `reports/p7-wealth-ui/${width}-${theme}-${view}.png`,
          fullPage: true,
        });
      }
      await capture("overview");
      await item(page, b.name)
        .getByRole("button", {
          name: `Record value for ${b.name}`,
          exact: true,
        })
        .click();
      await page
        .getByLabel("Wealth valuation date", { exact: true })
        .fill("2020-01-01");
      await expect(form(page)).toContainText("Observation revision 1.");
      await capture("editor");
      await page.getByRole("button", { name: "Cancel", exact: true }).click();
      await item(page, b.name)
        .getByRole("button", { name: `History for ${b.name}`, exact: true })
        .click();
      await expect(
        page.getByRole("region", { name: "Account wealth history" }),
      ).toContainText("1 valuation dates");
      await capture("history");
      await page
        .getByRole("button", { name: "Back to wealth", exact: true })
        .click();
      await item(page, b.name)
        .getByRole("button", { name: `Close ${b.name}`, exact: true })
        .click();
      await expect(form(page)).toContainText("Latest valuation: 2020-01-01");
      await capture("closure");
      await page.getByRole("button", { name: "Cancel", exact: true }).click();
      await page
        .getByRole("button", { name: "Month-end trends", exact: true })
        .click();
      await expect(page.getByRole("table")).toBeVisible();
      await capture("trends");
    });

test("account phone tabs and install help keep online-only boundaries explicit", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await login(page.request);
  await page.goto("/account");
  const nav = page.getByRole("navigation", {
    name: "Account workspace",
    exact: true,
  });
  await expect(nav).toBeVisible();
  const bounds = await nav.boundingBox();
  expect(bounds!.y + bounds!.height).toBeLessThanOrEqual(801);
  expect(bounds!.y).toBeGreaterThan(700);
  for (const button of await nav.getByRole("button").all()) {
    const b = await button.boundingBox();
    expect(b!.width).toBeGreaterThanOrEqual(44);
    expect(b!.height).toBeGreaterThanOrEqual(44);
  }
  await nav.getByRole("button", { name: "Budgets", exact: true }).click();
  await expect(
    nav.getByRole("button", { name: "Budgets", exact: true }),
  ).toHaveAttribute("aria-current", "page");
  await page
    .getByRole("button", { name: "Install raas paisa", exact: true })
    .click();
  await expect(page.getByRole("dialog")).toContainText(
    "account workspace requires internet access",
  );
  await page.getByRole("button", { name: "Got it", exact: true }).click();
  await page.context().setOffline(true);
  await expect(page.getByRole("status")).toContainText(
    "Account data needs a connection",
  );
  await expect(
    page.getByRole("button", { name: "Add transaction", exact: true }),
  ).toBeDisabled();
  await page.context().setOffline(false);
});

test("payment setup account merge is one guarded write and fails honestly", async ({
  page,
}) => {
  await login(page.request);
  const initial = await (
    await page.request.get("/api/finance/configuration")
  ).json();
  console.log("Payment setup account fixture format", initial.contractVersion);
  await page.goto("/account");
  const demoBefore = await page.evaluate(() =>
    JSON.stringify(
      Object.keys(localStorage)
        .filter((key) => key.startsWith("raas_paisa_demo"))
        .map((key) => [key, localStorage.getItem(key)]),
    ),
  );
  await page
    .getByRole("navigation", { name: "Account workspace" })
    .getByRole("button", { name: "Configuration", exact: true })
    .click();
  await expect(
    page.getByRole("region", {
      name: "Payment methods configuration",
      exact: true,
    }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Review 21-method setup", exact: true })
    .click();
  const { paymentSetupPreview } = await import("../lib/payment-methods");
  const missing = paymentSetupPreview(
    initial.configuration.expense.methods,
  ).filter((entry) => entry.add).length;
  expect(missing).toBeGreaterThan(0);
  let reject = true,
    writes = 0;
  await page.route("**/api/finance/configuration", async (route) => {
    if (route.request().method() === "PATCH") {
      writes++;
      if (reject) {
        reject = false;
        await route.fulfill({
          status: 409,
          json: { error: "Configuration changed; reload before retrying." },
        });
        return;
      }
    }
    await route.continue();
  });
  await page
    .getByRole("button", {
      name: `Add ${missing} missing methods`,
      exact: true,
    })
    .click();
  await expect(page.getByRole("dialog").getByRole("alert")).toContainText(
    "Configuration changed",
  );
  const failed = await (
    await page.request.get("/api/finance/configuration")
  ).json();
  expect(failed).toEqual(initial);
  await page
    .getByRole("button", {
      name: `Add ${missing} missing methods`,
      exact: true,
    })
    .click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  expect(writes).toBe(2);
  const after = await (
    await page.request.get("/api/finance/configuration")
  ).json();
  expect(after.contractVersion).toBe(initial.contractVersion);
  expect(after.configuration.expense.methods).toHaveLength(
    initial.configuration.expense.methods.length + missing,
  );
  expect(after.configuration.expense.categories).toEqual(
    initial.configuration.expense.categories,
  );
  expect(after.configuration.income).toEqual(initial.configuration.income);
  for (const entry of initial.configuration.expense.methods)
    expect(
      after.configuration.expense.methods.find(
        (item: any) => item.id === entry.id,
      ),
    ).toEqual(entry);
  expect(
    await page.evaluate(() =>
      JSON.stringify(
        Object.keys(localStorage)
          .filter((key) => key.startsWith("raas_paisa_demo"))
          .map((key) => [key, localStorage.getItem(key)]),
      ),
    ),
  ).toBe(demoBefore);
});
