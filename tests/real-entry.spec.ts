import { test, expect } from "@playwright/test";
const entries: Record<string, string> = {
  "/": "/account",
  "/login": "/account/login",
  "/signup": "/account/signup",
  "/forgot-password": "/account/forgot-password",
  "/dashboard": "/account",
};
for (const [source, target] of Object.entries(entries)) {
  test(`${source} redirects server-side to ${target} without a demo form`, async ({
    request,
  }) => {
    const response = await request.get(source, { maxRedirects: 0 });
    expect([307, 308]).toContain(response.status());
    expect(
      new URL(response.headers().location, "http://localhost:3000").pathname,
    ).toBe(target);
    expect(await response.text()).not.toContain("Log in to demo");
  });
}
test("saved demo session and local financial records cannot select the public login flow", async ({
  page,
}) => {
  await page.goto("/account/login");
  const retained = {
    session: JSON.stringify({
      name: "Retained",
      email: "fictional@example.test",
    }),
    records: '[{"id":"do-not-delete"}]',
  };
  await page.evaluate((values) => {
    sessionStorage.setItem("raas_paisa_demo_session", values.session);
    localStorage.setItem("raas_paisa_transactions", values.records);
  }, retained);
  await page.goto("/");
  await expect(page).toHaveURL(/\/account$/);
  await expect(
    page.getByRole("heading", { name: "Cloud accounts aren’t connected yet." }),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: /demo/i })).toHaveCount(0);
  await expect(
    page.locator('a[href="/login"],a[href="/dashboard"]'),
  ).toHaveCount(0);
  expect(
    await page.evaluate(() => ({
      session: sessionStorage.getItem("raas_paisa_demo_session"),
      records: localStorage.getItem("raas_paisa_transactions"),
    })),
  ).toEqual(retained);
});
test("unknown routes remain 404", async ({ request, page }) => {
  expect((await request.get("/not-a-real-screen")).status()).toBe(404);
  expect((await request.get("/constructor")).status()).toBe(404);
  const html = await (await request.get("/not-a-real-screen")).text();
  expect(html).not.toContain("demo login");
  expect(html).not.toContain("Create a demo workspace");
  await page.goto("/not-a-real-screen");
  await expect(
    page.getByRole("link", { name: "Back to sign in", exact: true }),
  ).toHaveAttribute("href", "/account/login");
});
test("installed app and offline fallback contain account-only entry points", async ({
  request,
}) => {
  const manifest = await (await request.get("/manifest.webmanifest")).json();
  expect(manifest.start_url).toBe("/account");
  expect(manifest.shortcuts[0].url).toBe("/account");
  const offline = await (await request.get("/offline.html")).text();
  expect(offline).toContain('href="/account"');
  expect(offline).not.toContain("Open saved demo");
});
