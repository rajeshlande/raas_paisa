import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import {
  COLOUR_OPTIONS,
  COLOUR_STORAGE_KEY,
  MODE_STORAGE_KEY,
  colourTokens,
} from "../lib/colour-themes";
async function demo(page: Page) {
  await page.goto("/login");
  await page
    .getByRole("button", { name: "Explore the demo", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: /^Recent transactions/ }),
  ).toBeVisible();
}
async function appearance(page: Page, width: number) {
  await page
    .getByRole("button", {
      name: width <= 700 ? "Mobile settings" : "Settings",
      exact: true,
    })
    .click();
  await expect(
    page.getByRole("group", { name: "Colour palette", exact: true }),
  ).toBeVisible();
}
const ledger = (page: Page) =>
  page.evaluate(() =>
    JSON.stringify(
      Object.keys(localStorage)
        .filter((k) => k.includes("demo"))
        .sort()
        .map((k) => [k, localStorage.getItem(k)]),
    ),
  );
async function audit(page: Page, label: string) {
  const axe = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
    .analyze();
  expect(axe.violations, label).toEqual([]);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth > innerWidth,
    ),
    label + " overflow",
  ).toBe(false);
}
for (const width of [390, 1440])
  for (const mode of ["light", "dark"] as const)
    for (const option of COLOUR_OPTIONS) {
      test(`${option.label} coordinated ${mode} palette at ${width}px preserves ledger and mode`, async ({
        page,
      }) => {
        test.setTimeout(60000);
        await page.setViewportSize({ width, height: 1000 });
        await page.emulateMedia({ colorScheme: mode });
        await demo(page);
        await appearance(page, width);
        const before = await ledger(page);
        await page
          .getByRole("radio", {
            name: mode === "light" ? "Light" : "Dark",
            exact: true,
          })
          .check();
        const statusBefore = await page.evaluate(() => {
          const s = getComputedStyle(document.documentElement);
          return [
            s.getPropertyValue("--danger-text"),
            s.getPropertyValue("--warning-text"),
          ];
        });
        if (option.value === "green") {
          await page.getByRole("radio", { name: "Blue", exact: true }).check();
        }
        await page
          .getByRole("radio", { name: option.label, exact: true })
          .check();
        await expect(page.locator("html")).toHaveAttribute(
          "data-colour",
          option.value,
        );
        await expect(page.locator("html")).toHaveAttribute("data-theme", mode);
        await expect(
          page.getByRole("radio", { name: option.label, exact: true }),
        ).toBeChecked();
        expect(
          await page.evaluate(
            (key) => localStorage.getItem(key),
            COLOUR_STORAGE_KEY,
          ),
        ).toBe(option.value);
        expect(await ledger(page)).toBe(before);
        expect(
          await page.evaluate(() => {
            const s = getComputedStyle(document.documentElement);
            return [
              s.getPropertyValue("--danger-text"),
              s.getPropertyValue("--warning-text"),
            ];
          }),
        ).toEqual(statusBefore);
        const expected = colourTokens(option.value, mode === "dark");
        expect(
          await page
            .locator("html")
            .evaluate((el) => el.style.getPropertyValue("--background")),
        ).toBe(expected["--background"]);
        expect(
          await page
            .locator('meta[name="theme-color"]')
            .first()
            .getAttribute("content"),
        ).toBe(expected["--background"]);
        await audit(page, "appearance");
        await page.screenshot({
          path: `screenshots/colour-themes/${option.value}-${mode}-${width}-settings.png`,
          fullPage: true,
        });
        await page
          .getByRole("button", {
            name: width <= 700 ? "Mobile overview" : "Overview",
            exact: true,
          })
          .click();
        await audit(page, "overview");
        await expect(
          page.locator(".cashflow-card, .spending-card"),
        ).toHaveCount(0);
        await page
          .getByRole("button", {
            name: width <= 700 ? "Mobile insights" : "Insights",
            exact: true,
          })
          .click();
        await expect(page.locator(".ledger-stats")).toHaveCount(0);
        await expect(page.locator(".cashflow-card")).toBeVisible();
        await audit(page, "insights");
        await page
          .getByRole("button", {
            name: width <= 700 ? "Mobile overview" : "Overview",
            exact: true,
          })
          .click();
        await page.reload();
        await expect(page.locator("html")).toHaveAttribute(
          "data-colour",
          option.value,
        );
        await expect(page.locator("html")).toHaveAttribute("data-theme", mode);
        expect(await ledger(page)).toBe(before);
      });
    }
test("all palette controls fit 320px and native keyboard selection is labelled", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await demo(page);
  await appearance(page, 320);
  const group = page.getByRole("group", { name: "Colour palette" });
  await expect(group.getByRole("radio")).toHaveCount(4);
  for (const { label } of COLOUR_OPTIONS) {
    const radio = group.getByRole("radio", { name: label, exact: true });
    await radio.check();
    const box = await radio.boundingBox();
    expect(box!.height).toBeGreaterThanOrEqual(44);
    expect(box!.width).toBeGreaterThanOrEqual(44);
  }
  const green = group.getByRole("radio", { name: "Green", exact: true });
  await green.focus();
  await green.check();
  await page.keyboard.press("ArrowRight");
  await expect(
    group.getByRole("radio", { name: "Blue", exact: true }),
  ).toBeChecked();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth > innerWidth,
    ),
  ).toBe(false);
});
test("colour synchronizes between tabs and public account screens without changing appearance mode", async ({
  page,
  context,
}) => {
  await demo(page);
  await appearance(page, 1440);
  await page.getByRole("radio", { name: "Dark", exact: true }).check();
  const other = await context.newPage();
  await other.goto("/account/login");
  await page.getByRole("radio", { name: "Blue", exact: true }).check();
  await expect(other.locator("html")).toHaveAttribute("data-colour", "blue");
  await expect(other.locator("html")).toHaveAttribute("data-theme", "dark");
  await other.evaluate(
    (key) => localStorage.setItem(key, "purple"),
    COLOUR_STORAGE_KEY,
  );
  await expect(page.locator("html")).toHaveAttribute("data-colour", "purple");
  await other.evaluate(
    (key) => localStorage.removeItem(key),
    COLOUR_STORAGE_KEY,
  );
  await expect(page.locator("html")).toHaveAttribute("data-colour", "green");
  await other.evaluate(
    (key) => localStorage.setItem(key, "__proto__"),
    COLOUR_STORAGE_KEY,
  );
  await expect(page.locator("html")).toHaveAttribute("data-colour", "green");
  await page.getByRole("radio", { name: "Amber", exact: true }).check();
  await other.evaluate(() => localStorage.clear());
  await expect(page.locator("html")).toHaveAttribute("data-colour", "green");
});
test("palette remains independent when System mode follows OS changes", async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: "light" });
  await demo(page);
  await appearance(page, 1440);
  await page.getByRole("radio", { name: "Purple", exact: true }).check();
  await page.getByRole("radio", { name: "System", exact: true }).check();
  await page.emulateMedia({ colorScheme: "dark" });
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect(page.locator("html")).toHaveAttribute("data-colour", "purple");
  await expect
    .poll(() =>
      page
        .locator("html")
        .evaluate((el) => el.style.getPropertyValue("--background")),
    )
    .toBe(colourTokens("purple", true)["--background"]);
  await page.emulateMedia({ colorScheme: "light" });
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await expect(
    page.getByRole("radio", { name: "Purple", exact: true }),
  ).toBeChecked();
});
test("denied colour writes apply in memory with an honest save message", async ({
  page,
}) => {
  await page.addInitScript((key) => {
    const original = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) {
      if (k === key) throw new DOMException("denied", "SecurityError");
      return original.call(this, k, v);
    };
  }, COLOUR_STORAGE_KEY);
  await demo(page);
  await appearance(page, 1440);
  const before = await ledger(page);
  await page.getByRole("radio", { name: "Blue", exact: true }).check();
  await expect(page.locator("html")).toHaveAttribute("data-colour", "blue");
  await expect(
    page
      .getByRole("region", { name: "Appearance settings", exact: true })
      .getByRole("status"),
  ).toContainText("blocked saving");
  expect(await ledger(page)).toBe(before);
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-colour", "green");
});
test("saved palette bootstrap applies without hydration scripts", async ({
  page,
}) => {
  await page.addInitScript(
    ({ colour, mode }) => {
      localStorage.setItem(colour, "blue");
      localStorage.setItem(mode, "dark");
    },
    { colour: COLOUR_STORAGE_KEY, mode: MODE_STORAGE_KEY },
  );
  await page.route("**/_next/static/**/*.js", (route) => route.abort());
  await page.goto("/login");
  await expect(page.locator("html")).toHaveAttribute("data-colour", "blue");
  expect(
    await page
      .locator("html")
      .evaluate((el) => el.style.getPropertyValue("--background")),
  ).toBe(colourTokens("blue", true)["--background"]);
});
test("colour preference survives cached demo offline reload without ledger changes", async ({
  page,
  context,
}) => {
  await demo(page);
  await appearance(page, 1440);
  await page.getByRole("radio", { name: "Amber", exact: true }).check();
  const before = await ledger(page);
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.reload();
  await expect
    .poll(() => page.evaluate(() => !!navigator.serviceWorker.controller))
    .toBe(true);
  await context.setOffline(true);
  try {
    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("data-colour", "amber");
    await expect(
      page.getByRole("radio", { name: "Amber", exact: true }),
    ).toBeChecked();
    expect(await ledger(page)).toBe(before);
  } finally {
    await context.setOffline(false);
  }
});

test("invalid saved colour and denied reads keep the default usable", async ({
  page,
}) => {
  await page.addInitScript(
    (key) => localStorage.setItem(key, "constructor"),
    COLOUR_STORAGE_KEY,
  );
  await demo(page);
  await expect(page.locator("html")).toHaveAttribute("data-colour", "green");
  await appearance(page, 1440);
  await page.getByRole("radio", { name: "Purple", exact: true }).check();
  await page.addInitScript((key) => {
    const get = Storage.prototype.getItem;
    Storage.prototype.getItem = function (k) {
      if (k === key) throw new DOMException("denied", "SecurityError");
      return get.call(this, k);
    };
  }, COLOUR_STORAGE_KEY);
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-colour", "green");
  await page.getByRole("radio", { name: "Blue", exact: true }).check();
  await expect(page.locator("html")).toHaveAttribute("data-colour", "blue");
});

test("a tab changed during delayed hydration reconciles the latest saved palette", async ({
  page,
  context,
}) => {
  await demo(page);
  await appearance(page, 1440);
  const other = await context.newPage();
  let release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  await other.route("**/_next/static/**/*.js", async (route) => {
    await gate;
    await route.continue();
  });
  await other.goto("/account/login", { waitUntil: "commit" });
  await expect(other.locator("html")).toHaveAttribute("data-colour", "green");
  await page.getByRole("radio", { name: "Blue", exact: true }).check();
  expect(
    await other.evaluate(
      (key) => localStorage.getItem(key),
      COLOUR_STORAGE_KEY,
    ),
  ).toBe("blue");
  release();
  await expect(other.locator("html")).toHaveAttribute("data-colour", "blue");
  await other
    .getByRole("combobox", { name: "Color theme" })
    .selectOption("light");
  await expect(other.locator("html")).toHaveAttribute("data-colour", "blue");
});
