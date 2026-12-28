// Uses the separate test gateway + production app on 3002, never a live project.
import {
  test,
  expect,
  type APIRequestContext,
  type Page,
} from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import packageInfo from "../package.json";
const origin = "http://localhost:3002";
const headers = { Origin: origin };
async function login(request: APIRequestContext, email = "alpha@example.test") {
  const result = await request.post("/api/auth/session", {
    headers,
    data: { action: "login", email, password: "correct-horse-one" },
  });
  expect(result.status()).toBe(200);
  expect(
    (await request.post("/api/finance/workspace", { headers })).status(),
  ).toBe(200);
}
async function loginPage(page: Page) {
  await page.goto("/account/login");
  await page
    .getByLabel("Email address", { exact: true })
    .fill("alpha@example.test");
  await page.getByLabel("Password", { exact: true }).fill("correct-horse-one");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Account transactions", exact: true }),
  ).toBeVisible();
}
const fields = {
  title: "HTTP contract entry",
  type: "expense",
  amount: "123.45",
  category: "Shopping",
  date: "2026-12-07",
  method: "UPI",
  note: "Account note",
};
test("HTTP boundary rejects anonymous and forged demo sessions, CSRF and invalid media", async ({
  request,
}) => {
  expect(
    (await request.get("/api/finance/transactions?month=2026-12")).status(),
  ).toBe(401);
  expect(
    (
      await request.post("/api/auth/session", { data: { action: "logout" } })
    ).status(),
  ).toBe(403);
  expect(
    (
      await request.post("/api/auth/session", {
        headers: { Origin: origin + ".evil.test" },
        data: { action: "logout" },
      })
    ).status(),
  ).toBe(403);
  expect(
    (
      await request.post("/api/auth/session", {
        headers: { ...headers, "Content-Type": "text/plain" },
        data: "{}",
      })
    ).status(),
  ).toBe(415);
  expect(
    (
      await request.post("/api/auth/session", {
        headers,
        data: {
          action: "login",
          email: "alpha@example.test",
          password: "not-the-password",
        },
      })
    ).status(),
  ).toBe(401);
});
test("cookie-backed CRUD is bounded, owner-scoped, revision-checked and no-store", async ({
  request,
  playwright,
}) => {
  await login(request);
  const id = crypto.randomUUID();
  let response = await request.post("/api/finance/transactions", {
    headers,
    data: { ...fields, id },
  });
  expect(response.status()).toBe(201);
  const row = await response.json();
  expect(row.amount).toBe(12345);
  expect(row.revision).toBe(1);
  expect(response.headers()["cache-control"]).toContain("no-store");
  expect(
    (
      await request.post("/api/finance/transactions", {
        headers,
        data: { ...fields, id, user_id: "foreign" },
      })
    ).status(),
  ).toBe(400);
  expect(
    (
      await request.get("/api/finance/transactions?month=2026-12&limit=10000")
    ).status(),
  ).toBe(400);
  const beta = await playwright.request.newContext({ baseURL: origin });
  await login(beta, "beta@example.test");
  const hidden = await beta.get(
    "/api/finance/transactions?month=2026-12&search=HTTP%20contract%20entry",
  );
  expect((await hidden.json()).items).toHaveLength(0);
  expect(
    (
      await beta.patch(`/api/finance/transactions/${id}`, {
        headers,
        data: { ...fields, revision: 1 },
      })
    ).status(),
  ).toBe(409);
  await beta.dispose();
  response = await request.patch(`/api/finance/transactions/${id}`, {
    headers,
    data: { ...fields, amount: "250.50", revision: 1 },
  });
  expect(response.status()).toBe(200);
  expect((await response.json()).revision).toBe(2);
  expect(
    (
      await request.patch(`/api/finance/transactions/${id}`, {
        headers,
        data: { ...fields, revision: 1 },
      })
    ).status(),
  ).toBe(409);
  expect(
    (
      await request.delete(`/api/finance/transactions/${id}`, {
        headers,
        data: { revision: 1 },
      })
    ).status(),
  ).toBe(409);
  expect(
    (
      await request.delete(`/api/finance/transactions/${id}`, {
        headers,
        data: { revision: 2 },
      })
    ).status(),
  ).toBe(200);
});
test("server configuration rejects stale revisions and exposes owner-only usage", async ({
  request,
}) => {
  await login(request);
  const current = await (
    await request.get("/api/finance/configuration")
  ).json();
  expect(current.usage).toBeDefined();
  const result = await request.patch("/api/finance/configuration", {
    headers,
    data: { configuration: current.configuration, revision: current.revision },
  });
  expect(result.status()).toBe(200);
  expect((await result.json()).revision).toBe(current.revision + 1);
  expect(
    (
      await request.patch("/api/finance/configuration", {
        headers,
        data: {
          configuration: current.configuration,
          revision: current.revision,
        },
      })
    ).status(),
  ).toBe(409);
});
test("signup PKCE callback fixes redirects and persists only HttpOnly account cookies", async ({
  page,
  context,
}) => {
  await page.goto("/account/signup");
  await page.getByLabel("Name", { exact: true }).fill("Alpha");
  await page
    .getByLabel("Email address", { exact: true })
    .fill("alpha@example.test");
  await page.getByLabel("Password", { exact: true }).fill("correct-horse-one");
  await page
    .getByRole("button", { name: "Create account", exact: true })
    .click();
  await expect(page.getByRole("status")).toContainText("check your email");
  await page.goto(
    "/api/auth/callback?code=confirm-alpha&next=https://untrusted.example",
  );
  await expect(page).toHaveURL(`${origin}/account`);
  await expect(
    page.getByRole("heading", { name: "Account transactions", exact: true }),
  ).toBeVisible();
  const cookies = (await context.cookies()).filter((c) =>
    c.name.startsWith("sb-"),
  );
  expect(cookies.length).toBeGreaterThan(0);
  expect(cookies.every((c) => c.httpOnly && c.sameSite === "Lax")).toBe(true);
  expect(await page.evaluate(() => document.cookie)).not.toContain(
    "auth-token",
  );
  await page.getByRole("button", { name: "Sign out", exact: true }).click();
  await expect(page).toHaveURL(`${origin}/account/login`);
  expect(
    (await context.cookies()).some(
      (c) => c.name.includes("auth-token") && c.value,
    ),
  ).toBe(false);
});
test("password recovery PKCE leads to protected reset then sign-in, not arbitrary redirects", async ({
  page,
}) => {
  await page.goto("/account/forgot-password");
  await page
    .getByLabel("Email address", { exact: true })
    .fill("alpha@example.test");
  await page
    .getByRole("button", { name: "Request reset link", exact: true })
    .click();
  await expect(page.getByRole("status")).toContainText(
    "If this address has an account",
  );
  await page.goto(
    "/api/auth/callback?code=recover-alpha&flow=recovery&next=https://untrusted.example",
  );
  await expect(
    page.getByRole("heading", { name: "Choose a new password", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByLabel("New password", { exact: true }),
  ).toHaveAttribute("minlength", "12");
  await page
    .getByLabel("New password", { exact: true })
    .fill("another-fictional-password");
  await page
    .getByRole("button", { name: "Update password", exact: true })
    .click();
  await expect(page.getByRole("status")).toContainText("Password updated");
});
for (const width of [390, 1440])
  test(`account UI saves online without reading demo data at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 950 });
    await page.addInitScript(() => {
      sessionStorage.setItem(
        "raas_paisa_demo_session",
        JSON.stringify({ name: "Forged demo", email: "demo@example.test" }),
      );
      localStorage.setItem(
        "raas_paisa_demo_transactions_v1",
        JSON.stringify([{ title: "DEMO MUST NOT UPLOAD" }]),
      );
    });
    await page.goto("/account");
    await expect(page).toHaveURL(`${origin}/account/login`);
    await loginPage(page);
    await expect(page.getByText("DEMO MUST NOT UPLOAD")).toHaveCount(0);
    await page
      .getByRole("button", { name: "Add transaction", exact: true })
      .click();
    const dialog = page.locator('[role="dialog"], [data-transaction-screen]');
    const title = `Cloud UI entry ${width}`;
    await dialog
      .getByRole("combobox", { name: "Category", exact: true })
      .fill("shop");
    await dialog.getByRole("option", { name: "Shopping", exact: true }).click();
    await dialog
      .getByRole("combobox", { name: "Payment method", exact: true })
      .fill("cash");
    await dialog
      .getByRole("combobox", { name: "Payment method", exact: true })
      .press("Enter");
    await dialog.getByLabel("Description", { exact: true }).fill(title);
    await dialog.getByLabel("Amount (INR)", { exact: true }).fill("17.25");
    await dialog.getByLabel("Date", { exact: true }).fill("2026-12-07");
    await dialog
      .getByRole("button", { name: "Add transaction", exact: true })
      .click();
    await expect(dialog).toHaveCount(0);
    await expect(
      page.getByRole("button", {
        name: `View details for ${title}`,
        exact: true,
      }),
    ).toBeVisible();
    expect(
      (
        await new AxeBuilder({ page })
          .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
          .analyze()
      ).violations,
    ).toEqual([]);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await page
      .getByRole("button", { name: `View details for ${title}`, exact: true })
      .click();
    await expect(dialog).toContainText("Saved to your Supabase account");
    await expect(dialog).not.toContainText("Saved in this browser");
    await page.keyboard.press("Escape");
    await page
      .getByRole("button", { name: "Configuration", exact: true })
      .click();
    await expect(
      page.getByText("Saved to your online account only.", {
        exact: false,
      }),
    ).toBeVisible();
    const before = await (
      await page.request.get("/api/finance/configuration")
    ).json();
    expect(before.contractVersion ?? 1).toBe(1);
    await page
      .getByRole("button", { name: "Review 21-method setup", exact: true })
      .click();
    const review = page.getByRole("dialog");
    await expect(review.getByRole("listitem")).toHaveCount(21);
    if (width === 390) {
      let writes = 0;
      const count = (req: import("@playwright/test").Request) => {
        if (
          req.method() === "PATCH" &&
          new URL(req.url()).pathname === "/api/finance/configuration"
        )
          writes++;
      };
      page.on("request", count);
      await review
        .getByRole("button", { name: /^Add \d+ missing methods$/ })
        .click();
      await expect(review).toHaveCount(0);
      page.off("request", count);
      expect(writes).toBe(1);
      const after = await (
        await page.request.get("/api/finance/configuration")
      ).json();
      expect(after.contractVersion ?? 1).toBe(1);
      expect(after.configuration.income).toEqual(before.configuration.income);
      expect(after.configuration.expense.categories).toEqual(
        before.configuration.expense.categories,
      );
      expect(
        after.configuration.expense.methods.some(
          (entry: { name: string }) =>
            entry.name === "Digital Rupee (e₹) – CBDC",
        ),
      ).toBe(true);
    } else {
      await expect(
        review.getByRole("button", {
          name: "Add 0 missing methods",
          exact: true,
        }),
      ).toBeDisabled();
      await review.getByRole("button", { name: "Cancel", exact: true }).click();
      expect(
        (await (await page.request.get("/api/finance/configuration")).json())
          .configuration,
      ).toEqual(before.configuration);
    }
    await page.screenshot({
      path: `screenshots/backend-fixture-configuration-${width}.png`,
      fullPage: true,
    });
  });

test("account conflicts retain form inputs and announce delete failures inside the confirmation", async ({
  page,
}) => {
  await loginPage(page);
  const title = "Conflict handling fixture";
  await page
    .getByRole("button", { name: "Add transaction", exact: true })
    .click();
  const dialog = page.locator('[role="dialog"], [data-transaction-screen]');
  await dialog.getByLabel("Description", { exact: true }).fill(title);
  await dialog.getByLabel("Amount (INR)", { exact: true }).fill("10");
  await dialog.getByLabel("Date", { exact: true }).fill("2026-12-07");
  await dialog
    .getByRole("button", { name: "Add transaction", exact: true })
    .click();
  await expect(dialog).toHaveCount(0);
  await page.route("**/api/finance/transactions/*", (route) => {
    if (
      route.request().method() === "PATCH" ||
      route.request().method() === "DELETE"
    )
      return route.fulfill({
        status: 409,
        contentType: "application/json",
        body: JSON.stringify({
          error:
            "This entry changed in another session. Reload before retrying.",
        }),
      });
    return route.continue();
  });
  await page
    .getByRole("button", { name: `View details for ${title}`, exact: true })
    .click();
  await dialog
    .getByRole("button", { name: "Edit transaction", exact: true })
    .click();
  await dialog.getByLabel("Amount (INR)", { exact: true }).fill("20");
  await dialog
    .getByRole("button", { name: "Save changes", exact: true })
    .click();
  await expect(dialog.getByRole("alert")).toContainText("another session");
  await expect(dialog.getByLabel("Amount (INR)", { exact: true })).toHaveValue(
    "20",
  );
  await dialog.getByRole("button", { name: "Cancel", exact: true }).click();
  await page
    .getByRole("button", { name: `View details for ${title}`, exact: true })
    .click();
  await dialog
    .getByRole("button", { name: "Delete transaction", exact: true })
    .click();
  await dialog
    .getByRole("button", { name: "Delete transaction", exact: true })
    .click();
  await expect(dialog.getByRole("alert")).toContainText("another session");
  await dialog
    .getByRole("button", { name: "Keep transaction", exact: true })
    .click();
  await expect(
    page.getByRole("button", {
      name: `View details for ${title}`,
      exact: true,
    }),
  ).toBeVisible();
});

test("configured account appearance is persistent and accessible in dark mode", async ({
  page,
}) => {
  test.setTimeout(60000);
  await page.emulateMedia({ colorScheme: "dark" });
  for (const width of [390, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    if (width === 390) await loginPage(page);
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    await page
      .getByRole("navigation", { name: "Account workspace", exact: true })
      .getByRole("button", { name: "Settings", exact: true })
      .click();
    await page
      .getByRole("navigation", { name: "Settings sections", exact: true })
      .getByRole("button", { name: /^About/ })
      .click();
    const about = page.getByRole("region", {
      name: "About raas paisa",
      exact: true,
    });
    await expect(
      about.getByLabel(`App version ${packageInfo.version}`, { exact: true }),
    ).toBeVisible();
    if (
      !(await about
        .locator(".release-notes")
        .evaluate((el) => (el as HTMLDetailsElement).open))
    )
      await about.locator("summary").click();
    const audit = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
      .analyze();
    expect(audit.violations).toEqual([]);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth > innerWidth,
      ),
    ).toBe(false);
    await page.screenshot({
      path: `screenshots/dark-account-${width}.png`,
      fullPage: true,
    });
  }
  await page
    .getByRole("combobox", { name: "Color theme" })
    .selectOption("light");
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
});

test("public entry aliases lead to real account forms, never a demo login", async ({
  page,
}) => {
  for (const [path, heading] of [
    ["/", "Sign in to your account"],
    ["/login", "Sign in to your account"],
    ["/signup", "Create your account"],
    ["/forgot-password", "Reset your password"],
    ["/dashboard", "Sign in to your account"],
  ]) {
    await page.goto(path);
    await expect(
      page.getByRole("heading", { name: heading, exact: true }),
    ).toBeVisible();
    await expect(
      page.locator('a[href="/login"],a[href="/dashboard"]'),
    ).toHaveCount(0);
    await expect(page.getByRole("button", { name: /demo/i })).toHaveCount(0);
  }
});

test("root verifies the real account session before opening the workspace", async ({
  page,
}) => {
  await login(page.request);
  await page.goto("/");
  await expect(page).toHaveURL(/\/account$/);
  await expect(
    page.getByRole("heading", { name: "Account transactions", exact: true }),
  ).toBeVisible();
});

test("legacy short credentials are authenticated by the provider unchanged; new passwords still require 12 characters", async ({
  request,
}) => {
  for (const password of ["old-pass", "x"]) {
    const denied = await request.post("/api/auth/session", {
      headers,
      data: { action: "login", email: "legacy@example.test", password },
    });
    expect(denied.status()).toBe(401);
    expect((await denied.json()).error).toBe(
      "Sign-in failed. Check your details and confirm your email.",
    );
  }
  const accepted = await request.post("/api/auth/session", {
    headers,
    data: {
      action: "login",
      email: "legacy@example.test",
      password: " old-pass ",
    },
  });
  expect(accepted.status()).toBe(200);
  expect(accepted.headers()["cache-control"]).toContain("no-store");
  for (const action of ["signup", "reset"]) {
    const denied = await request.post("/api/auth/session", {
      headers,
      data: {
        action,
        ...(action === "signup"
          ? { email: "new@example.test", name: "New" }
          : {}),
        password: "short-only",
      },
    });
    expect(denied.status()).toBe(400);
    expect((await denied.json()).error).toBe(
      "Use at least 12 characters for a new password.",
    );
  }
});

test("sign-in UI accepts the exact existing short password at phone and desktop sizes", async ({
  page,
}) => {
  for (const width of [390, 1440]) {
    await page.context().clearCookies();
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/account/login");
    const password = page.getByLabel("Password", { exact: true });
    await expect(password).toHaveAttribute("minlength", "1");
    await expect(page.locator("#cloud-password-hint")).toHaveText(
      "Enter your existing account password.",
    );
    await page
      .getByLabel("Email address", { exact: true })
      .fill("legacy@example.test");
    await password.fill(" old-pass ");
    const sent = page.waitForRequest(
      (r) => r.url().endsWith("/api/auth/session") && r.method() === "POST",
    );
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    expect((await sent).postDataJSON().password).toBe(" old-pass ");
    await expect(
      page.getByRole("heading", { name: "Account transactions", exact: true }),
    ).toBeVisible();
  }
});

test("signup UI explains the new-password minimum without raw schema errors or a network submission", async ({
  page,
}) => {
  await page.goto("/account/signup");
  await page.getByLabel("Name", { exact: true }).fill("New account");
  await page
    .getByLabel("Email address", { exact: true })
    .fill("new@example.test");
  const password = page.getByLabel("Password", { exact: true });
  await expect(password).toHaveAttribute("minlength", "12");
  await password.fill("short-only");
  await page.locator("form").evaluate((form) => {
    (form as HTMLFormElement).noValidate = true;
  });
  let calls = 0;
  page.on("request", (request) => {
    if (
      request.url().endsWith("/api/auth/session") &&
      request.method() === "POST"
    )
      calls++;
  });
  await page
    .getByRole("button", { name: "Create account", exact: true })
    .click();
  await expect(page.locator(".cloud-auth-card").getByRole("alert")).toHaveText(
    "Use at least 12 characters for a new password.",
  );
  await expect(password).toBeFocused();
  await expect(password).toHaveValue("short-only");
  expect(calls).toBe(0);
});
