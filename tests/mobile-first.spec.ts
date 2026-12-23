import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
async function demo(page: Page) {
  await page.goto("/login");
  await page
    .getByRole("button", { name: "Explore the demo", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Recent transactions" }),
  ).toBeVisible();
}
async function fits(page: Page) {
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
}
for (const width of [320, 360, 390, 430])
  for (const theme of ["light", "dark"] as const) {
    test(`pocket ledger touch, hierarchy and navigation ${width} ${theme}`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 844 });
      await page.emulateMedia({ colorScheme: theme, reducedMotion: "reduce" });
      await demo(page);
      const quick = page.getByRole("button", {
        name: "Quick add transaction",
        exact: true,
      });
      await expect(quick).toHaveText("");
      await expect(quick.locator("svg")).toHaveCount(1);
      const quickBox = await quick.boundingBox();
      expect(quickBox!.width).toBe(48);
      expect(quickBox!.height).toBe(48);
      await fits(page);
      await expect(
        page.locator(".insights-analysis, .overview-insights"),
      ).toHaveCount(0);
      const primary = await page
        .locator(".ledger-stats .stat-primary")
        .boundingBox();
      const stats = await page.locator(".ledger-stats").boundingBox();
      expect(Math.abs(primary!.width - stats!.width)).toBeLessThan(2);
      for (const target of [
        page.getByLabel("Reporting month", { exact: true }),
        page.getByRole("button", {
          name: "Quick add transaction",
          exact: true,
        }),
      ]) {
        const box = await target.boundingBox();
        expect(box!.height).toBeGreaterThanOrEqual(44);
        expect(box!.width).toBeGreaterThanOrEqual(44);
      }
      const nav = page.getByRole("navigation", {
        name: "Mobile workspace navigation",
      });
      for (const button of await nav.getByRole("button").all()) {
        const box = await button.boundingBox();
        expect(box!.height).toBeGreaterThanOrEqual(44);
        expect(box!.width).toBeGreaterThanOrEqual(44);
      }
      await nav
        .getByRole("button", { name: "Mobile insights", exact: true })
        .click();
      const period = await page.getByLabel("Cash flow period").boundingBox();
      expect(period!.height).toBeGreaterThanOrEqual(44);
      expect(period!.width).toBeGreaterThanOrEqual(44);
      await expect(page.locator(".ledger-stats")).toHaveCount(0);
      await nav
        .getByRole("button", { name: "Mobile transactions", exact: true })
        .click();
      await expect(
        nav.getByRole("button", { name: "Mobile transactions", exact: true }),
      ).toHaveAttribute("aria-current", "page");
      await expect(
        page.getByRole("heading", { name: "Every little transaction." }),
      ).toBeVisible();
      await fits(page);
      expect(
        (
          await new AxeBuilder({ page })
            .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
            .analyze()
        ).violations,
      ).toEqual([]);
    });
  }
test("phone installation help is available before demo login and on the account boundary", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 740 });
  for (const route of ["/login", "/account/login"]) {
    await page.goto(route);
    await page
      .getByRole("button", { name: "Install raas paisa", exact: true })
      .click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toContainText("iPhone · Safari");
    await expect(dialog).toContainText("Android · Chrome or Edge");
    await expect(dialog).toContainText(
      "account workspace requires internet access",
    );
    await expect(dialog).toContainText("never stored in the offline cache");
    await fits(page);
    await dialog.getByRole("button", { name: "Got it", exact: true }).click();
    await expect(
      page.getByRole("button", { name: "Install raas paisa", exact: true }),
    ).toBeFocused();
  }
});
test("native prompt acceptance is not falsely reported as completed installation", async ({
  page,
}) => {
  await page.goto("/login");
  await expect
    .poll(() =>
      page.evaluate(() => {
        const event = new Event("beforeinstallprompt", { cancelable: true });
        Object.assign(event, {
          prompt: () => Promise.resolve(),
          userChoice: Promise.resolve({ outcome: "accepted" }),
        });
        window.dispatchEvent(event);
        return event.defaultPrevented;
      }),
    )
    .toBe(true);
  await page
    .getByRole("button", { name: "Install raas paisa", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Install raas paisa", exact: true }),
  ).toBeVisible();
  await page.evaluate(() => window.dispatchEvent(new Event("appinstalled")));
  await expect(
    page.getByRole("button", {
      name: "App installation information",
      exact: true,
    }),
  ).toBeVisible();
});
test("dismissed install prompt falls back to instructions on the next attempt", async ({
  page,
}) => {
  await page.goto("/login");
  await expect
    .poll(() =>
      page.evaluate(() => {
        const event = new Event("beforeinstallprompt", { cancelable: true });
        Object.assign(event, {
          prompt: () => Promise.resolve(),
          userChoice: Promise.resolve({ outcome: "dismissed" }),
        });
        window.dispatchEvent(event);
        return event.defaultPrevented;
      }),
    )
    .toBe(true);
  await page
    .getByRole("button", { name: "Install raas paisa", exact: true })
    .click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page
    .getByRole("button", { name: "Install raas paisa", exact: true })
    .click();
  await expect(page.getByRole("dialog")).toContainText("Add to Home Screen");
});
test("iOS standalone fallback reports installed without a native prompt", async ({
  page,
}) => {
  await page.addInitScript(() =>
    Object.defineProperty(navigator, "standalone", {
      configurable: true,
      value: true,
    }),
  );
  await page.goto("/login");
  await expect(
    page.getByRole("button", {
      name: "App installation information",
      exact: true,
    }),
  ).toBeVisible();
});
test("short viewport entry keeps readable inputs, reachable save and no implicit write", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 480 });
  await demo(page);
  const before = await page.evaluate(() =>
    localStorage.getItem("raas_paisa_demo_transactions_v1"),
  );
  await page
    .getByRole("button", { name: "Quick add transaction", exact: true })
    .click();
  const main = page.getByRole("main", { name: "Add transaction", exact: true });
  const amount = main.getByLabel("Amount (INR)", { exact: true });
  expect(await amount.getAttribute("inputmode")).toBe("decimal");
  expect(
    parseFloat(await amount.evaluate((e) => getComputedStyle(e).fontSize)),
  ).toBeGreaterThanOrEqual(16);
  await main
    .getByLabel("Description", { exact: true })
    .fill("Unsaved phone entry");
  await amount.fill("12.34");
  const save = main.getByRole("button", {
    name: "Add transaction",
    exact: true,
  });
  await save.scrollIntoViewIfNeeded();
  await expect(save).toBeInViewport();
  await fits(page);
  await page.keyboard.press("Escape");
  await expect(main).toHaveCount(0);
  // Closing the individual entry screen also removes its history/hash entry.
  // Wait for that navigation to settle before evaluating browser storage.
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(
    page.getByRole("heading", { name: "Recent transactions" }),
  ).toBeVisible();
  expect(
    await page.evaluate(() =>
      localStorage.getItem("raas_paisa_demo_transactions_v1"),
    ),
  ).toBe(before);
});
test("landscape phone remains navigable without locking orientation", async ({
  page,
  request,
}) => {
  await page.setViewportSize({ width: 844, height: 390 });
  await demo(page);
  await fits(page);
  const manifest = await (await request.get("/manifest.webmanifest")).json();
  expect(manifest.orientation).toBeUndefined();
  await expect(page.locator('meta[name="viewport"]')).toHaveAttribute(
    "content",
    /viewport-fit=cover/,
  );
});

test("offline update stays open and explains reconnection without opening install help", async ({
  page,
}) => {
  let navigations = 0;
  page.on("framenavigated", (frame) => {
    if (frame === page.mainFrame()) navigations++;
  });
  await page.addInitScript(() => {
    Object.defineProperty(navigator.serviceWorker, "register", {
      configurable: true,
      value: async () => ({
        waiting: {
          postMessage: () => {
            throw new Error("Must not activate offline");
          },
        },
        addEventListener: () => {},
      }),
    });
  });
  await page.goto("/login");
  const update = page.getByRole("button", { name: "Update app", exact: true });
  await expect(update).toBeVisible();
  const before = navigations;
  await page.evaluate(() => {
    Object.defineProperty(navigator, "onLine", {
      configurable: true,
      value: false,
    });
    window.dispatchEvent(new Event("offline"));
  });
  await update.click();
  await expect(
    page.locator(".pwa-update-banner").getByRole("alert"),
  ).toContainText("Reconnect to update");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(update).toBeEnabled();
  expect(navigations).toBe(before);
});

test("pending update leaves short-phone quick entry reachable and defers during entry", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 480 });
  await page.addInitScript(() =>
    Object.defineProperty(navigator.serviceWorker, "register", {
      configurable: true,
      value: async () => ({
        waiting: { postMessage: () => {} },
        addEventListener: () => {},
      }),
    }),
  );
  await demo(page);
  const banner = page.locator(".pwa-update-banner");
  await expect(banner).toBeVisible();
  const add = page.getByRole("button", {
    name: "Quick add transaction",
    exact: true,
  });
  await expect
    .poll(async () => {
      const a = await add.boundingBox(),
        b = await banner.boundingBox();
      return !!a && !!b && a.y + a.height <= b.y;
    })
    .toBe(true);
  await add.click();
  await expect(
    page.getByRole("main", { name: "Add transaction", exact: true }),
  ).toBeVisible();
  await expect(banner).toBeHidden();
  await page.keyboard.press("Escape");
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(banner).toBeVisible();
});

test("icon-only quick entry keeps its mobile breakpoint and keyboard action", async ({
  page,
}) => {
  await page.setViewportSize({ width: 700, height: 900 });
  await demo(page);
  const quick = page.getByRole("button", {
    name: "Quick add transaction",
    exact: true,
  });
  await expect(quick).toBeVisible();
  await expect(quick).toHaveText("");
  const before = await page.evaluate(() =>
    localStorage.getItem("raas_paisa_demo_transactions_v1"),
  );
  await quick.focus();
  await expect(quick).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(
    page.getByRole("main", { name: "Add transaction", exact: true }),
  ).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(
    page.getByRole("main", { name: "Add transaction", exact: true }),
  ).toHaveCount(0);
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(quick).toBeVisible();
  expect(
    await page.evaluate(() =>
      localStorage.getItem("raas_paisa_demo_transactions_v1"),
    ),
  ).toBe(before);
  for (const width of [701, 1440]) {
    await page.setViewportSize({ width, height: 1000 });
    await expect(quick).toBeHidden();
    await expect(
      page
        .getByRole("button", { name: "Add transaction", exact: true })
        .first(),
    ).toBeVisible();
    await expect(
      page
        .getByRole("button", { name: "Add transaction", exact: true })
        .first(),
    ).toContainText("Add transaction");
  }
});
