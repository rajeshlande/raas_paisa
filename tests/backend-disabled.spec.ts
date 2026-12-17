import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
test("unconfigured cloud pages are explicit, accessible and never fall back to demo identity", async ({
  page,
  request,
}) => {
  for (const width of [390, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/account/login");
    await expect(
      page.getByRole("heading", {
        name: "Cloud accounts aren’t connected yet.",
      }),
    ).toBeVisible();
    await expect(page.locator("input[type=password]")).toHaveCount(0);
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
  }
  const response = await request.get("/account");
  expect(response.headers()["cache-control"]).toContain("no-store");
  expect(response.headers()["x-robots-tag"]).toContain("noindex");
});
test("unconfigured account API endpoints fail closed with private, generic responses", async ({
  request,
}) => {
  for (const path of [
    "/api/finance/transactions?month=2026-12",
    "/api/finance/configuration",
    "/api/finance/summary?month=2026-12",
    "/api/auth/callback?code=invalid",
  ]) {
    const result = await request.get(path);
    expect(result.status()).toBe(503);
    expect(result.headers()["cache-control"]).toContain("no-store");
    expect(await result.text()).not.toContain("service_role");
  }
  const result = await request.post("/api/auth/session", {
    data: {
      action: "login",
      email: "not-real@example.test",
      password: "fictional-only",
    },
  });
  expect(result.status()).toBe(503);
});

test("the public PWA never stores cloud pages or API responses and offers no cloud offline fallback", async ({
  page,
  context,
}) => {
  await page.goto("/login");
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
    if (!navigator.serviceWorker.controller)
      await new Promise<void>((resolve) =>
        navigator.serviceWorker.addEventListener(
          "controllerchange",
          () => resolve(),
          { once: true },
        ),
      );
  });
  await page.evaluate(async () => {
    await fetch("/account/login");
    await fetch("/api/finance/configuration");
  });
  const paths = await page.evaluate(async () => {
    const paths: string[] = [];
    for (const key of await caches.keys())
      for (const request of await (await caches.open(key)).keys())
        paths.push(new URL(request.url).pathname);
    return paths;
  });
  expect(
    paths.some(
      (path) =>
        path === "/account" ||
        path.startsWith("/account/") ||
        path.startsWith("/api/"),
    ),
  ).toBe(false);
  await context.setOffline(true);
  expect(
    await page.evaluate(async () => {
      try {
        await fetch("/account");
        return true;
      } catch {
        return false;
      }
    }),
  ).toBe(false);
  expect(
    await page.evaluate(async () => {
      try {
        await fetch("/api/finance/configuration");
        return true;
      } catch {
        return false;
      }
    }),
  ).toBe(false);
});
