// Synthetic Auth gateway + canonical SQL in local PGlite; never a hosted project.
import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
const origin = "http://localhost:3002",
  headers = { Origin: origin };
const base = () => ({
  contractVersion: 1,
  id: crypto.randomUUID(),
  direction: "lent",
  person: "Loan test " + crypto.randomUUID().slice(0, 6),
  relationship: "family",
  amount: "1000.01",
  loanDate: "2026-01-01",
  dueDate: "2026-01-02",
  note: "Personal loan only",
});
async function enter(page: Page) {
  await page.goto("/login");
  await page
    .getByLabel("Email address", { exact: true })
    .fill("alpha@example.test");
  await page.getByLabel("Password", { exact: true }).fill("correct-horse-one");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Account transactions", exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Lending & borrowing", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Lending & borrowing", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Add loan", exact: true }),
  ).toBeEnabled();
}
async function apiLogin(page: Page, email = "alpha@example.test") {
  expect(
    (
      await page.request.post("/api/auth/session", {
        headers,
        data: { action: "login", email, password: "correct-horse-one" },
      })
    ).status(),
  ).toBe(200);
}
test("lending APIs require a verified account, exact origin, strict inputs and private responses", async ({
  page,
}) => {
  const loan = base();
  expect((await page.request.get("/api/finance/loans")).status()).toBe(401);
  await apiLogin(page);
  expect(
    (await page.request.post("/api/finance/loans", { data: loan })).status(),
  ).toBe(403);
  expect(
    (
      await page.request.post("/api/finance/loans", {
        headers: { Origin: "https://evil.invalid" },
        data: loan,
      })
    ).status(),
  ).toBe(403);
  for (const change of [
    { amount: "0" },
    { amount: "1.001" },
    { user_id: crypto.randomUUID() },
    { loanDate: "2026-02-30" },
    { dueDate: "2025-12-01" },
  ])
    expect(
      (
        await page.request.post("/api/finance/loans", {
          headers,
          data: { ...loan, ...change },
        })
      ).status(),
    ).toBe(400);
  expect(
    (
      await page.request.post("/api/finance/loans", {
        headers,
        data: { ...loan, contractVersion: 2 },
      })
    ).status(),
  ).toBe(409);
  for (const q of ["limit=101", "status=paid", "limit=2&limit=3", "user_id=x"])
    expect((await page.request.get("/api/finance/loans?" + q)).status()).toBe(
      400,
    );
  const r = await page.request.post("/api/finance/loans", {
    headers,
    data: loan,
  });
  expect(r.status()).toBe(201);
  expect(r.headers()["cache-control"]).toContain("no-store");
  expect(r.headers()["cdn-cache-control"]).toBe("no-store");
});
test("repayments are exact, revision checked, owner isolated, voidable and separate from existing finances", async ({
  page,
  browser,
}) => {
  await apiLogin(page);
  const loan = base();
  expect(
    (
      await page.request.post("/api/finance/loans", { headers, data: loan })
    ).status(),
  ).toBe(201);
  const before = await (
    await page.request.get("/api/finance/summary?month=2026-01")
  ).json();
  const payment = {
    contractVersion: 1,
    revision: 1,
    id: crypto.randomUUID(),
    amount: "250.01",
    date: "2026-01-02",
    note: "Part repayment",
  };
  expect(
    (
      await page.request.post(`/api/finance/loans/${loan.id}/repayments`, {
        headers,
        data: payment,
      })
    ).status(),
  ).toBe(201);
  let detail = await (
    await page.request.get(`/api/finance/loans/${loan.id}`)
  ).json();
  expect(detail.loan.outstandingPaise).toBe(75000);
  expect(detail.loan.revision).toBe(2);
  expect(
    (
      await page.request.post(`/api/finance/loans/${loan.id}/repayments`, {
        headers,
        data: { ...payment, id: crypto.randomUUID() },
      })
    ).status(),
  ).toBe(409);
  expect(
    (
      await page.request.post(`/api/finance/loans/${loan.id}/repayments`, {
        headers,
        data: {
          ...payment,
          id: crypto.randomUUID(),
          revision: 2,
          amount: "750.01",
        },
      })
    ).status(),
  ).toBe(400);
  const other = await browser.newContext({ baseURL: origin });
  await other.request.post("/api/auth/session", {
    headers,
    data: {
      action: "login",
      email: "beta@example.test",
      password: "correct-horse-one",
    },
  });
  expect(
    (await other.request.get(`/api/finance/loans/${loan.id}`)).status(),
  ).toBe(404);
  await other.close();
  expect(
    (
      await page.request.post(
        `/api/finance/loans/${loan.id}/repayments/${payment.id}/void`,
        {
          headers,
          data: { contractVersion: 1, revision: 2, reason: "Incorrect record" },
        },
      )
    ).status(),
  ).toBe(200);
  detail = await (
    await page.request.get(`/api/finance/loans/${loan.id}`)
  ).json();
  expect(detail.loan.outstandingPaise).toBe(100001);
  expect(detail.repayments[0].voidReason).toBe("Incorrect record");
  expect(
    (
      await page.request.delete(`/api/finance/loans/${loan.id}`, {
        headers,
        data: { contractVersion: 1, revision: 3 },
      })
    ).status(),
  ).toBe(400);
  expect(
    await (await page.request.get("/api/finance/summary?month=2026-01")).json(),
  ).toEqual(before);
});
test("phone lending UI creates, partially repays, settles and voids a mistake without touching local records", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 900 });
  await enter(page);
  await page.evaluate(() =>
    localStorage.setItem("retained-loan-test", "keep this local record"),
  );
  const person = "Family " + crypto.randomUUID().slice(0, 6);
  await page.getByRole("button", { name: "Add loan", exact: true }).click();
  let dialog = page.locator("[data-entry-screen]");
  await dialog.getByLabel("Person’s name", { exact: true }).fill(person);
  await dialog
    .getByRole("combobox", { name: "Relationship", exact: true })
    .selectOption("family");
  await dialog.getByLabel("Loan amount (INR)", { exact: true }).fill("1000.01");
  await dialog.getByLabel("Loan date", { exact: true }).fill("2026-01-01");
  await dialog
    .getByLabel("Due date (optional)", { exact: true })
    .fill("2026-01-02");
  await dialog.getByRole("button", { name: "Save loan", exact: true }).click();
  await expect(dialog).toHaveCount(0);
  const details = page.locator(".loan-detail");
  await expect(details).toContainText(person);
  await expect(details).toContainText("₹1,000.01");
  await details
    .getByRole("button", { name: "Record repayment", exact: true })
    .click();
  await dialog
    .getByLabel("Repayment amount (INR)", { exact: true })
    .fill("250.01");
  await dialog.getByLabel("Repayment date", { exact: true }).fill("2026-01-02");
  await dialog
    .getByRole("button", { name: "Save repayment", exact: true })
    .click();
  await expect(dialog).toHaveCount(0);
  await expect(details).toContainText("₹750.00");
  await details
    .getByRole("button", { name: "Record repayment", exact: true })
    .click();
  await dialog
    .getByLabel("Repayment amount (INR)", { exact: true })
    .fill("750");
  await dialog
    .getByRole("button", { name: "Save repayment", exact: true })
    .click();
  await expect(dialog).toHaveCount(0);
  await expect(details).toContainText("Settled");
  await details
    .getByRole("button", { name: "Void repayment", exact: true })
    .first()
    .click();
  dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await expect(page.locator("[data-entry-screen]")).toHaveCount(0);
  await expect(
    dialog.getByRole("button", { name: "Cancel", exact: true }),
  ).toBeFocused();
  await dialog.getByLabel("Reason for voiding").fill("Recorded twice");
  await dialog
    .getByRole("button", { name: "Confirm void repayment", exact: true })
    .click();
  await expect(dialog).toHaveCount(0);
  await expect(details).toContainText("Voided — Recorded twice");
  await expect(
    details.getByRole("button", { name: "Delete loan", exact: true }),
  ).toBeDisabled();
  expect(
    await page.evaluate(() => localStorage.getItem("retained-loan-test")),
  ).toBe("keep this local record");
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth > innerWidth,
    ),
  ).toBe(false);
});
test("failed/conflicting saves retain the draft, require explicit saved-state review and never auto retry", async ({
  page,
}) => {
  await enter(page);
  await page.getByRole("button", { name: "Add loan", exact: true }).click();
  const dialog = page.locator("[data-entry-screen]");
  await dialog.getByLabel("Person’s name").fill("Kept draft");
  await dialog.getByLabel("Loan amount (INR)").fill("20");
  let attempts = 0;
  await page.route("**/api/finance/loans", (route) => {
    if (route.request().method() === "POST") {
      attempts++;
      return route.fulfill({
        status: 409,
        json: { error: "Concurrent update" },
      });
    }
    return route.continue();
  });
  await dialog.getByRole("button", { name: "Save loan", exact: true }).click();
  await expect(dialog.getByRole("alert")).toContainText("Your input is kept");
  await expect(dialog.getByLabel("Person’s name")).toHaveValue("Kept draft");
  await expect(
    dialog.getByRole("button", { name: "Save loan", exact: true }),
  ).toBeDisabled();
  expect(attempts).toBe(1);
  await page.unroute("**/api/finance/loans");
  await dialog
    .getByRole("button", { name: "Check saved loan before retry", exact: true })
    .click();
  await expect(
    dialog.getByRole("button", { name: "Save loan", exact: true }),
  ).toBeEnabled();
  expect(attempts).toBe(1);
  await dialog.getByRole("button", { name: "Cancel", exact: true }).click();
});
for (const width of [320, 1440])
  for (const mode of ["light", "dark"])
    test(`lending list and form are accessible at ${width}px ${mode}`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 1000 });
      await enter(page);
      await page.getByLabel("Color theme", { exact: true }).selectOption(mode);
      await expect(page.locator("html")).toHaveAttribute("data-theme", mode);
      expect(
        (
          await new AxeBuilder({ page })
            .include(".personal-loans")
            .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
            .analyze()
        ).violations,
      ).toEqual([]);
      await page.getByRole("button", { name: "Add loan", exact: true }).click();
      // Audit the nonmodal screen after it is mounted.
      await page.locator("[data-entry-screen]").evaluate(async (element) => {
        await Promise.all(
          element.getAnimations().map((animation) => animation.finished),
        );
      });
      expect(
        (
          await new AxeBuilder({ page })
            .include("[data-entry-screen]")
            .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
            .analyze()
        ).violations,
      ).toEqual([]);
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth > innerWidth,
        ),
      ).toBe(false);
      await page.keyboard.press("Escape");
      await expect(page.locator("[data-entry-screen]")).toHaveCount(0);
    });

test("Back cancels only the lending draft without saving or leaving the section", async ({
  page,
}) => {
  await enter(page);
  await page.getByRole("button", { name: "Add loan", exact: true }).click();
  const dialog = page.locator("[data-entry-screen]");
  await dialog.getByLabel("Person’s name").fill("Never saved");
  await expect(page).toHaveURL(/#account-loans\/form$/);
  await page.goBack();
  await expect(dialog).toHaveCount(0);
  await expect(page).toHaveURL(/#account\/loans$/);
  await expect(
    page.getByRole("heading", { name: "Lending & borrowing", exact: true }),
  ).toBeVisible();
});
test("offline and unavailable lending reads never become an empty or demo ledger", async ({
  page,
  context,
}) => {
  await enter(page);
  await page.route("**/api/finance/loans?*", (r) =>
    r.fulfill({ status: 503, json: { error: "Schema step5 not installed" } }),
  );
  await page
    .getByRole("button", { name: "Refresh lending", exact: true })
    .click();
  await expect(
    page.locator(".personal-loans").getByRole("alert"),
  ).toContainText("Lending unavailable");
  await expect(
    page.getByRole("button", { name: "Add loan", exact: true }),
  ).toBeDisabled();
  await page.unroute("**/api/finance/loans?*");
  await page
    .getByRole("button", { name: "Refresh lending", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Add loan", exact: true }),
  ).toBeEnabled();
  await page.getByRole("button", { name: "Add loan", exact: true }).click();
  await page
    .locator("[data-entry-screen]")
    .getByLabel("Person’s name")
    .fill("Offline draft");
  await context.setOffline(true);
  await expect(
    page
      .locator("[data-entry-screen]")
      .getByRole("button", { name: "Save loan", exact: true }),
  ).toBeDisabled();
  await expect(
    page.locator("[data-entry-screen]").getByLabel("Person’s name"),
  ).toHaveValue("Offline draft");
  await context.setOffline(false);
  await page
    .locator("[data-entry-screen]")
    .getByRole("button", { name: "Cancel", exact: true })
    .click();
});

test("borrowed loan correction and confirmed deletion are explicit and cancel is inert", async ({
  page,
}) => {
  await enter(page);
  const loan = {
    ...base(),
    direction: "borrowed",
    person: "Borrowed " + crypto.randomUUID().slice(0, 6),
    dueDate: null,
  };
  expect(
    (
      await page.request.post("/api/finance/loans", { headers, data: loan })
    ).status(),
  ).toBe(201);
  await page
    .getByRole("button", { name: "Refresh lending", exact: true })
    .click();
  await page.locator(".loan-open").filter({ hasText: loan.person }).click();
  const details = page.locator(".loan-detail");
  let dialog = page.locator("[data-entry-screen]");
  await details.getByRole("button", { name: "Edit loan", exact: true }).click();
  await expect(
    dialog.getByRole("combobox", { name: "Loan direction", exact: true }),
  ).toHaveCount(0);
  await dialog.getByLabel("Loan amount (INR)", { exact: true }).fill("55.12");
  await dialog.getByRole("button", { name: "Save loan", exact: true }).click();
  await expect(dialog).toHaveCount(0);
  await expect(details).toContainText("₹55.12");
  await details
    .getByRole("button", { name: "Delete loan", exact: true })
    .click();
  dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await expect(page.locator("[data-entry-screen]")).toHaveCount(0);
  await dialog.getByRole("button", { name: "Cancel", exact: true }).click();
  await expect(dialog).toHaveCount(0);
  expect(
    (await page.request.get(`/api/finance/loans/${loan.id}`)).status(),
  ).toBe(200);
  await details
    .getByRole("button", { name: "Delete loan", exact: true })
    .click();
  await dialog
    .getByRole("button", { name: "Confirm delete loan", exact: true })
    .click();
  await expect(dialog).toHaveCount(0);
  await expect(
    page.locator(".loan-open").filter({ hasText: loan.person }),
  ).toHaveCount(0);
  expect(
    (await page.request.get(`/api/finance/loans/${loan.id}`)).status(),
  ).toBe(404);
});

test("pending lending save blocks Back and lost committed response cannot create a duplicate", async ({
  page,
}) => {
  await enter(page);
  await page.getByRole("button", { name: "Add loan", exact: true }).click();
  const dialog = page.locator("[data-entry-screen]");
  await dialog
    .getByLabel("Person’s name", { exact: true })
    .fill("Lost response");
  await dialog.getByLabel("Loan amount (INR)", { exact: true }).fill("42.01");
  let release!: () => void,
    arrived!: () => void,
    id = "",
    writes = 0;
  const hold = new Promise<void>((resolve) => (release = resolve)),
    seen = new Promise<void>((resolve) => (arrived = resolve));
  await page.route("**/api/finance/loans", async (route) => {
    writes++;
    id = route.request().postDataJSON().id;
    const response = await route.fetch();
    expect(response.status()).toBe(201);
    arrived();
    await hold;
    await route.fulfill({
      status: 503,
      json: { error: "Interrupted response" },
    });
  });
  await dialog.getByRole("button", { name: "Save loan", exact: true }).click();
  await seen;
  await expect(
    dialog.getByRole("button", { name: "Back", exact: true }),
  ).toBeDisabled();
  await expect(
    dialog.getByRole("button", { name: "Cancel", exact: true }),
  ).toBeDisabled();
  await expect(
    page.getByRole("button", {
      name: "Lending & borrowing",
      exact: true,
      includeHidden: true,
    }),
  ).toBeDisabled();
  await page.goBack();
  await expect(dialog).toBeVisible();
  release();
  await expect(dialog.getByRole("alert")).toContainText("Your input is kept");
  await dialog
    .getByRole("button", { name: "Check saved loan before retry", exact: true })
    .click();
  await expect(dialog.getByRole("alert")).toContainText("already saved");
  await expect(
    dialog.getByRole("button", { name: "Save loan", exact: true }),
  ).toBeDisabled();
  expect(writes).toBe(1);
  expect(
    (await (await page.request.get(`/api/finance/loans/${id}`)).json()).loan
      .amountPaise,
  ).toBe(4201);
  await dialog.getByRole("button", { name: "Cancel", exact: true }).click();
  await expect(dialog).toHaveCount(0);
});
