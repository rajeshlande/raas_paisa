import { chromium } from "@playwright/test";
import fs from "node:fs/promises";
import { gzipSync } from "node:zlib";
const browser = await chromium.launch();
const measurements = [];
try {
  for (const route of ["/login", "/dashboard"]) {
    const context = await browser.newContext({
      viewport: { width: 390, height: 844 },
      serviceWorkers: "block",
    });
    const page = await context.newPage();
    const jobs = [];
    const bytes = new Map();
    page.on("response", (response) => {
      const url = new URL(response.url());
      if (/\.(js|css)$/.test(url.pathname))
        jobs.push(
          response
            .body()
            .then((body) => bytes.set(url.pathname, gzipSync(body).length)),
        );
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
      })
      .waitFor();
    await Promise.all(jobs);
    let js = 0,
      css = 0;
    for (const [path, size] of bytes) {
      if (path.endsWith(".js")) js += size;
      else css += size;
    }
    const limits = {
      js: route === "/login" ? 240 * 1024 : 280 * 1024,
      css: 24 * 1024,
    };
    measurements.push({ route, jsGzipBytes: js, cssGzipBytes: css, limits });
    if (js > limits.js || css > limits.css)
      throw new Error(
        `Payload budget exceeded on ${route}: ${JSON.stringify(measurements.at(-1))}`,
      );
    await context.close();
  }
  const lh = JSON.parse(
    await fs.readFile("reports/current-lighthouse.json", "utf8"),
  );
  const median = (key) =>
    lh.runs.map((run) => run[key]).sort((a, b) => a - b)[
      Math.floor(lh.runs.length / 2)
    ];
  const lab = {
    LCP: median("LCP"),
    CLS: median("CLS"),
    TBT: median("TBT"),
    performance: median("performance"),
  };
  if (lab.LCP > 2500 || lab.CLS > 0.1 || lab.TBT > 200 || lab.performance < 0.9)
    throw new Error(`Mobile lab budget exceeded: ${JSON.stringify(lab)}`);
  await fs.writeFile(
    "reports/performance-budgets.json",
    JSON.stringify(
      {
        measurements,
        lab,
        note: "Synthetic localhost results, not field INP or real-device verification.",
      },
      null,
      2,
    ),
  );
  console.log("Performance budgets pass.", measurements, lab);
} finally {
  await browser.close();
}
