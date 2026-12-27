// Real Settings components against the local synthetic Auth gateway, not hosted acceptance.
import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
const headers = { Origin: "http://localhost:3002" };
async function openSettings(page: Page) {
  expect(
    (
      await page.request.post("/api/auth/session", {
        headers,
        data: {
          action: "login",
          email: "beta@example.test",
          password: "correct-horse-one",
        },
      })
    ).status(),
  ).toBe(200);
  expect(
    (await page.request.post("/api/finance/workspace", { headers })).status(),
  ).toBe(200);
  await page.goto("/account");
  await page
    .getByRole("navigation", { name: "Account workspace", exact: true })
    .getByRole("button", { name: "Settings", exact: true })
    .click();
  await expect(page.locator(".settings-hub")).toBeVisible();
  await expect(
    page.getByRole("group", { name: "Colour palette", exact: true }),
  ).toBeVisible();
}
const section = (page: Page, name: string) =>
  page
    .getByRole("navigation", { name: "Settings sections", exact: true })
    .getByRole("button", { name, exact: true });
async function audit(page: Page) {
  expect(
    (
      await new AxeBuilder({ page })
        .include(".settings-hub")
        .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
        .analyze()
    ).violations,
  ).toEqual([]);
  const overflow = await page.evaluate(() => ({
    present: document.documentElement.scrollWidth > innerWidth,
    elements: [...document.querySelectorAll("body *")]
      .filter(
        (el) =>
          el.getBoundingClientRect().right > innerWidth ||
          el.scrollWidth > el.clientWidth + 1,
      )
      .slice(0, 12)
      .map((el) => ({
        tag: el.tagName,
        class: el.className,
        text: el.textContent?.slice(0, 100),
        right: el.getBoundingClientRect().right,
        scroll: el.scrollWidth,
        client: el.clientWidth,
      })),
  }));
  expect(overflow.present, JSON.stringify(overflow.elements)).toBe(false);
}
for (const width of [320, 390, 768, 1440])
  for (const mode of ["light", "dark"]) {
    test(`responsive Settings ${width}px ${mode} retains all sections and palettes without finance writes`, async ({
      page,
    }) => {
      test.setTimeout(60000);
      await page.setViewportSize({ width, height: 1000 });
      await openSettings(page);
      const hub = page.locator(".settings-hub");
      await expect(
        hub.getByRole("heading", { name: "Settings", exact: true }),
      ).toBeVisible();
      await expect(hub.locator(".appearance-preview")).toBeVisible();
      await expect(hub.locator(".appearance-preview")).toContainText(
        "Example preview",
      );
      const before = await (
        await page.request.get("/api/finance/configuration")
      ).json();
      const writes: string[] = [];
      page.on("request", (r) => {
        if (r.url().includes("/api/finance/") && r.method() !== "GET")
          writes.push(r.method() + " " + r.url());
      });
      await page
        .getByRole("radio", {
          name: mode === "light" ? "Light" : "Dark",
          exact: true,
        })
        .check();
      for (const colour of ["Green", "Blue", "Purple", "Amber"]) {
        await page.getByRole("radio", { name: colour, exact: true }).check();
        await expect(page.locator("html")).toHaveAttribute(
          "data-colour",
          colour.toLowerCase(),
        );
        await expect(page.locator("html")).toHaveAttribute("data-theme", mode);
        await audit(page);
      }
      for (const name of ["Appearance", "App & data", "About"]) {
        const box = await section(page, name).boundingBox();
        expect(box!.height).toBeGreaterThanOrEqual(44);
        expect(box!.width).toBeGreaterThanOrEqual(44);
      }
      await section(page, "App & data").click();
      await expect(hub).toContainText("beta@example.test");
      await expect(hub).toContainText("Asia/Kolkata (IST)");
      await expect(hub.locator(".pwa-settings")).toContainText(
        "Account data stays online",
      );
      await expect(
        hub.getByRole("button", {
          name: /Install raas paisa|Installation information/,
        }),
      ).toBeVisible();
      await expect(
        hub.getByRole("button", { name: /Reset|recovery copy/i }),
      ).toHaveCount(0);
      await audit(page);
      await section(page, "About").click();
      await expect(
        hub.getByRole("heading", { name: "About raas paisa", exact: true }),
      ).toBeVisible();
      await hub.locator(".release-notes summary").click();
      await expect(hub.locator(".release-list article")).not.toHaveCount(0);
      await audit(page);
      expect(writes).toEqual([]);
      expect(
        await (await page.request.get("/api/finance/configuration")).json(),
      ).toEqual(before);
      if ((width === 390 || width === 1440) && mode === "light") {
        await section(page, "Appearance").click();
        await page.getByRole("radio", { name: "Green", exact: true }).check();
        await hub.evaluate(async () => {
          // Wait for real palette transitions before taking a visual record.
          await new Promise(requestAnimationFrame);
          await Promise.all(
            document
              .getAnimations()
              .filter(
                (animation) =>
                  animation.effect?.getComputedTiming().iterations !== Infinity,
              )
              .map((animation) => animation.finished.catch(() => {})),
          );
        });
        if (width === 390) {
          // Capture the actual phone viewport, including its unchanged bottom navigation.
          await hub.evaluate((element) => {
            if (document.activeElement instanceof HTMLElement)
              document.activeElement.blur();
            window.scrollTo(
              0,
              scrollY + element.getBoundingClientRect().top - 16,
            );
          });
          await page.screenshot({
            path: `screenshots/settings-redesign/${width}-light.png`,
          });
        } else {
          await hub.screenshot({
            path: `screenshots/settings-redesign/${width}-light.png`,
          });
        }
      }
    });
  }
test("Settings keyboard, radio arrows, System mode and deep links survive reload/Back", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 900 });
  await openSettings(page);
  const writes: string[] = [];
  page.on("request", (r) => {
    if (r.url().includes("/api/finance/") && r.method() !== "GET")
      writes.push(r.method());
  });
  await section(page, "App & data").focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/#account\/settings\/data$/);
  await section(page, "About").click();
  await expect(page).toHaveURL(/#account\/settings\/about$/);
  await page.goBack();
  await expect(section(page, "App & data")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  expect(writes).toEqual([]);
  await page.reload();
  await expect(section(page, "App & data")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await section(page, "Appearance").click();
  await page.getByRole("radio", { name: "Light", exact: true }).focus();
  await page.keyboard.press("ArrowRight");
  await expect(
    page.getByRole("radio", { name: "Dark", exact: true }),
  ).toBeChecked();
  await page.getByRole("radio", { name: "System", exact: true }).check();
  await page.emulateMedia({ colorScheme: "dark" });
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.emulateMedia({ colorScheme: "light" });
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await page
    .getByRole("button", { name: "Open app configuration", exact: true })
    .click();
  await expect(
    page.getByRole("region", { name: "App configuration", exact: true }),
  ).toBeVisible();
});
