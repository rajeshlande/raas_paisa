import { test, expect } from "@playwright/test";
const start = async (page: import("@playwright/test").Page) => {
  await page.goto("/login");
  await page
    .getByRole("button", { name: "Explore the demo", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Recent transactions" }),
  ).toBeVisible();
};
const ready = async (page: import("@playwright/test").Page) => {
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
};
test("manifest, icon metadata and worker cache policy are served correctly", async ({
  page,
  request,
}) => {
  await start(page);
  await ready(page);
  await expect(page.locator('link[rel="manifest"]')).toHaveAttribute(
    "href",
    "/manifest.webmanifest",
  );
  const response = await request.get("/manifest.webmanifest");
  expect(response.ok()).toBe(true);
  const manifest = await response.json();
  expect(manifest.name).toBe("raas paisa");
  expect(manifest.display).toBe("standalone");
  expect(manifest.start_url).toBe("/login");
  for (const icon of manifest.icons) {
    const image = await request.get(icon.src);
    expect(image.ok()).toBe(true);
    expect(image.headers()["content-type"]).toContain("image/png");
    const bytes = await image.body();
    expect(bytes.readUInt32BE(16)).toBe(Number(icon.sizes.split("x")[0]));
  }
  const worker = await request.get("/sw.js");
  expect(worker.headers()["cache-control"]).toContain("no-store");
  expect(await worker.text()).not.toContain("__PWA_ASSETS__");
  const keys = await page.evaluate(async () => {
    const result: string[] = [];
    for (const key of await caches.keys())
      if (key.startsWith("raas-paisa-public-shell-"))
        result.push(
          ...(await (await caches.open(key)).keys()).map(
            (r) => new URL(r.url).pathname,
          ),
        );
    return result;
  });
  expect(keys).toContain("/dashboard");
  expect(keys).toContain("/offline.html");
  expect(keys.some((k) => k.startsWith("/_next/static/"))).toBe(true);
  expect(keys.some((k) => k.startsWith("/api/"))).toBe(false);
});
test("offline reload, transaction create/edit and configuration persist without network", async ({
  page,
  context,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await start(page);
  await ready(page);
  await context.setOffline(true);
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "Recent transactions" }),
  ).toBeVisible();
  await expect(
    page.getByText(
      "You’re offline. Demo entries save on this device only — nothing is synced.",
    ),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Quick add transaction", exact: true })
    .click();
  const dialog = page.locator('[role="dialog"], [data-transaction-screen]');
  await dialog
    .getByLabel("Description", { exact: true })
    .fill("OFFLINE PRIVATE TEST ENTRY");
  await dialog.getByLabel("Amount (INR)", { exact: true }).fill("120.25");
  await dialog.getByLabel("Date", { exact: true }).fill("2026-12-07");
  await dialog
    .getByRole("button", { name: "Add transaction", exact: true })
    .click();
  await expect(dialog).toHaveCount(0);
  await page
    .getByRole("button", { name: "Mobile transactions", exact: true })
    .click();
  await page
    .getByLabel("Search transactions")
    .fill("OFFLINE PRIVATE TEST ENTRY");
  await expect(
    page.getByRole("article", {
      name: "OFFLINE PRIVATE TEST ENTRY",
      exact: true,
    }),
  ).toContainText("₹120.25");
  await page
    .getByRole("button", {
      name: "Edit OFFLINE PRIVATE TEST ENTRY",
      exact: true,
    })
    .click();
  await dialog.getByLabel("Amount (INR)", { exact: true }).fill("130.50");
  await dialog
    .getByRole("button", { name: "Save changes", exact: true })
    .click();
  await expect(
    page.getByRole("article", {
      name: "OFFLINE PRIVATE TEST ENTRY",
      exact: true,
    }),
  ).toContainText("₹130.50");
  await page
    .getByRole("button", { name: "Mobile settings", exact: true })
    .click();
  await page
    .getByRole("button", {
      name: "Open app configuration",
      exact: true,
    })
    .click();
  await page
    .getByRole("button", { name: "Add payment method", exact: true })
    .click();
  await page.getByLabel("Payment method name").fill("Offline method");
  await page.getByRole("button", { name: "Add method", exact: true }).click();
  await expect(page.getByText("Offline method", { exact: true })).toBeVisible();
  await page.reload();
  await page
    .getByRole("button", { name: "Mobile settings", exact: true })
    .click();
  await page
    .getByRole("button", {
      name: "Open app configuration",
      exact: true,
    })
    .click();
  await expect(page.getByText("Offline method", { exact: true })).toBeVisible();
  await page
    .getByRole("button", { name: "Mobile transactions", exact: true })
    .click();
  await page
    .getByLabel("Search transactions")
    .fill("OFFLINE PRIVATE TEST ENTRY");
  await expect(
    page.getByRole("article", {
      name: "OFFLINE PRIVATE TEST ENTRY",
      exact: true,
    }),
  ).toContainText("₹130.50");
  const cacheContents = await page.evaluate(async () => {
    let result = "";
    for (const name of await caches.keys())
      if (name.startsWith("raas-paisa-public-shell-")) {
        const cache = await caches.open(name);
        for (const req of await cache.keys())
          if (
            ["/dashboard", "/login", "/signup"].includes(
              new URL(req.url).pathname,
            )
          )
            result += await (await cache.match(req))!.text();
      }
    return result;
  });
  expect(cacheContents).not.toContain("OFFLINE PRIVATE TEST ENTRY");
  expect(cacheContents).not.toContain("Offline method");
  await page.screenshot({
    path: "screenshots/mobile-pwa-offline.png",
    fullPage: true,
  });
  await context.setOffline(false);
  await expect(page.getByText("You’re offline.", { exact: false })).toHaveCount(
    0,
  );
});
test("cached shell supports a fresh offline page and unknown-route fallback", async ({
  page,
  context,
}) => {
  await start(page);
  await ready(page);
  await context.setOffline(true);
  const fresh = await context.newPage();
  await fresh.goto("/login");
  await expect(
    fresh.getByRole("heading", { name: "Welcome back.", exact: true }),
  ).toBeVisible();
  await fresh
    .getByRole("button", { name: "Explore the demo", exact: true })
    .click();
  await expect(
    fresh.getByRole("heading", { name: "Recent transactions" }),
  ).toBeVisible();
  await fresh.goto("/not-an-app-route");
  await expect(
    fresh.getByRole("heading", {
      name: "A little pause. Your entries stay with you.",
    }),
  ).toBeVisible();
  await context.setOffline(false);
});
test("installation instructions and offline setup status are available", async ({
  page,
}) => {
  await start(page);
  await ready(page);
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  await page
    .getByRole("navigation", { name: "Settings sections", exact: true })
    .getByRole("button", { name: /^App & data/ })
    .click();
  await expect(
    page.getByText("Offline setup ready", { exact: true }),
  ).toBeVisible();
  await page
    .locator(".pwa-settings")
    .getByRole("button", { name: "Install raas paisa", exact: true })
    .click();
  await expect(
    page.locator('[role="dialog"], [data-transaction-screen]'),
  ).toContainText("iPhone · Safari");
  await expect(
    page.locator('[role="dialog"], [data-transaction-screen]'),
  ).toContainText("Add to Home Screen");
  await expect(
    page.locator('[role="dialog"], [data-transaction-screen]'),
  ).toContainText("account workspace requires internet access");
  await page.getByRole("button", { name: "Got it", exact: true }).click();
});
for (const width of [320, 390, 768])
  test(`responsive navigation and cards fit ${width}px screens`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 844 });
    await start(page);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    if (width <= 700) {
      await expect(
        page.getByRole("navigation", { name: "Mobile workspace navigation" }),
      ).toBeVisible();
      await expect(
        page.locator(".transaction-card .table-scroll"),
      ).toBeHidden();
      const card = page.getByRole("article", { name: "Amazon", exact: true });
      await expect(card).toBeVisible();
      const bounds = await card
        .getByRole("button", { name: "Edit Amazon", exact: true })
        .boundingBox();
      expect(bounds!.height).toBeGreaterThanOrEqual(44);
      await page
        .getByRole("button", { name: "Mobile settings", exact: true })
        .click();
      await page
        .getByRole("button", {
          name: "Open app configuration",
          exact: true,
        })
        .click();
      await expect(
        page.getByRole("heading", { name: "Configure your workspace." }),
      ).toBeVisible();
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
      await page
        .getByRole("button", { name: "Add payment method", exact: true })
        .click();
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
      const editor = page.locator("[data-entry-screen]");
      await expect(editor).toBeVisible();
      await expect(page.getByRole("dialog")).toHaveCount(0);
      await expect(
        editor.getByRole("heading", {
          name: "Add payment method",
          exact: true,
        }),
      ).toBeVisible();
      await editor.getByRole("button", { name: "Back", exact: true }).click();
      await expect(editor).toHaveCount(0);
      await expect(
        page.getByRole("heading", { name: "Configure your workspace." }),
      ).toBeVisible();
      await page
        .getByRole("button", { name: "Mobile overview", exact: true })
        .click();
      await page.screenshot({
        path: `screenshots/mobile-pwa-${width}.png`,
        fullPage: true,
      });
    }
  });

test("phone auth screens fit and transaction page remains scrollable with reduced height", async ({
  page,
}) => {
  for (const width of [320, 430]) {
    await page.setViewportSize({ width, height: 740 });
    for (const route of ["/login", "/signup", "/forgot-password"]) {
      await page.goto(route);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
    }
  }
  await page.setViewportSize({ width: 390, height: 480 });
  await start(page);
  await page
    .getByRole("button", { name: "Quick add transaction", exact: true })
    .click();
  const dialog = page.locator('[role="dialog"], [data-transaction-screen]');
  await expect(dialog).toBeVisible();
  await dialog
    .getByLabel("Description", { exact: true })
    .fill("Short viewport entry");
  const box = await dialog.boundingBox();
  expect(box!.height).toBeGreaterThan(480);
  await expect(
    dialog.getByLabel("Description", { exact: true }),
  ).toBeInViewport();
  const inputSize = await dialog
    .getByLabel("Description", { exact: true })
    .evaluate((el) => getComputedStyle(el).fontSize);
  expect(parseFloat(inputSize)).toBeGreaterThanOrEqual(16);
  await dialog
    .getByLabel("A little note (optional)", { exact: true })
    .fill("Scrollable page");
  const saveButton = dialog.getByRole("button", {
    name: "Add transaction",
    exact: true,
  });
  await saveButton.scrollIntoViewIfNeeded();
  await expect(saveButton).toBeEnabled();
  await expect(saveButton).toBeInViewport();
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
});
