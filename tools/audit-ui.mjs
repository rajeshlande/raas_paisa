import { chromium } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import fs from "node:fs/promises";
import { gzipSync } from "node:zlib";
const browser = await chromium.launch({ headless: true });
const report = { label: process.argv[2] || "current", routes: [] };
for (const width of [390, 1440]) {
  const context = await browser.newContext({
    viewport: { width, height: 900 },
    serviceWorkers: "block",
  });
  const page = await context.newPage();
  for (const route of ["/login", "/dashboard"]) {
    const scripts = new Map();
    page.on("response", async (r) => {
      if (new URL(r.url()).pathname.endsWith(".js")) {
        try {
          scripts.set(r.url(), gzipSync(await r.body()).length);
        } catch {}
      }
    });
    if (route === "/dashboard")
      await page.addInitScript(() =>
        sessionStorage.setItem(
          "raas_paisa_demo_session",
          JSON.stringify({ name: "Demo User", email: "demo@example.test" }),
        ),
      );
    await page.goto("http://localhost:3000" + route);
    await page
      .getByRole("heading", {
        name: route === "/login" ? "Welcome back." : "Recent transactions",
        exact: route === "/login",
      })
      .waitFor();
    const accessibility = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
      .analyze();
    const metrics = await page.evaluate(() => ({
      nodes: document.querySelectorAll("*").length,
      navigationMs: performance.getEntriesByType("navigation")[0].duration,
      overflow: document.documentElement.scrollWidth > innerWidth,
    }));
    report.routes.push({
      route,
      width,
      ...metrics,
      jsGzipBytes: [...scripts.values()].reduce((a, b) => a + b, 0),
      violations: accessibility.violations.map((v) => ({
        id: v.id,
        impact: v.impact,
        count: v.nodes.length,
        nodes: v.nodes
          .slice(0, 8)
          .map((n) => ({ target: n.target, summary: n.failureSummary })),
      })),
    });
    await page.screenshot({
      path: `screenshots/${report.label}-${route.slice(1)}-${width}.png`,
      fullPage: true,
    });
  }
  await context.close();
}
await browser.close();
await fs.mkdir("reports", { recursive: true });
await fs.writeFile(
  `reports/${report.label}-audit.json`,
  JSON.stringify(report, null, 2),
);
console.log(JSON.stringify(report, null, 2));
