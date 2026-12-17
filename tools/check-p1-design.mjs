// Checks the standalone illustrative artifact, never application financial behavior.
import { chromium } from "@playwright/test";
import fs from "node:fs/promises";
import { createRequire } from "node:module";
import assert from "node:assert/strict";
const require = createRequire(import.meta.url);
const axe = await fs.readFile(require.resolve("axe-core/axe.min.js"), "utf8");
const html = await fs.readFile("P1-UX.html", "utf8");
const report = {
  scope:
    "Illustrative standalone P1 design only; not implemented finance acceptance or user approval",
  cases: [],
};
const browser = await chromium.launch();
await fs.mkdir("reports/p1", { recursive: true });
try {
  for (const width of [320, 390, 768, 1440]) {
    for (const theme of ["light", "dark"]) {
      const context = await browser.newContext({
        viewport: { width, height: 950 },
      });
      const page = await context.newPage();
      const errors = [];
      const network = [];
      page.on("pageerror", (e) => errors.push(e.message));
      page.on("request", (r) => network.push(r.url()));
      await page.setContent(html);
      await page.addScriptTag({ content: axe });
      await page.selectOption("#theme", theme);
      const studies = await page
        .locator("#study option")
        .evaluateAll((options) => options.map((o) => o.value));
      assert.equal(studies.length, 7);
      for (const study of studies) {
        await page.selectOption("#study", study);
        assert.equal(await page.locator("h1").count(), 1);
        assert.equal(await page.locator("main h2").count(), 1);
        assert.equal(
          await page.locator("main button:not([disabled])").count(),
          0,
        );
        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth > innerWidth,
        );
        assert.equal(overflow, false, `${width} ${theme} ${study}: overflow`);
        const accessibility = await page.evaluate(async () =>
          (
            await axe.run(document, {
              runOnly: {
                type: "tag",
                values: ["wcag2a", "wcag2aa", "wcag21aa"],
              },
            })
          ).violations.map((v) => ({
            id: v.id,
            impact: v.impact,
            nodes: v.nodes.map((n) => n.target),
          })),
        );
        assert.deepEqual(
          accessibility,
          [],
          `${width} ${theme} ${study}: accessibility`,
        );
        report.cases.push({
          width,
          theme,
          study,
          horizontalOverflow: false,
          wcagViolations: 0,
        });
        if (
          (width === 390 && study === "budget") ||
          (width === 1440 && study === "wealth")
        )
          await page.screenshot({
            path: `reports/p1/${study}-${width}-${theme}.png`,
            fullPage: true,
          });
      }
      // Functional artifact controls must remain keyboard reachable.
      await page.locator("#study").focus();
      await page.keyboard.press("Tab");
      assert.equal(
        await page
          .locator("#theme")
          .evaluate((e) => e === document.activeElement),
        true,
      );
      assert.deepEqual(errors, []);
      assert.deepEqual(network, []);
      await context.close();
    }
  }
  report.result = "passed";
  report.count = report.cases.length;
  await fs.writeFile(
    "reports/p1-ux-checks.json",
    JSON.stringify(report, null, 2) + "\n",
  );
  console.log(
    `P1 illustrative UX: ${report.count} width/theme/study combinations passed; no network requests, page errors or WCAG A/AA violations.`,
  );
} finally {
  await browser.close();
}
