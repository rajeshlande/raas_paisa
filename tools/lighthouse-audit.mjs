import lighthouse from "lighthouse";
import { launch } from "chrome-launcher";
import { chromium } from "@playwright/test";
import fs from "node:fs/promises";
const reports = [];
const label = process.argv[2] || "current";
for (let run = 0; run < 3; run++) {
  const chrome = await launch({
    chromePath: chromium.executablePath(),
    chromeFlags: ["--headless", "--no-sandbox", "--disable-dev-shm-usage"],
  });
  try {
    const { lhr } = await lighthouse("http://localhost:3000/login", {
      port: chrome.port,
      output: "json",
      onlyCategories: ["performance", "accessibility", "best-practices"],
      logLevel: "error",
      formFactor: "mobile",
      screenEmulation: {
        mobile: true,
        width: 390,
        height: 844,
        deviceScaleFactor: 1,
        disabled: false,
      },
    });
    reports.push({
      run: run + 1,
      performance: lhr.categories.performance.score,
      accessibility: lhr.categories.accessibility.score,
      bestPractices: lhr.categories["best-practices"].score,
      LCP: lhr.audits["largest-contentful-paint"].numericValue,
      CLS: lhr.audits["cumulative-layout-shift"].numericValue,
      TBT: lhr.audits["total-blocking-time"].numericValue,
      FCP: lhr.audits["first-contentful-paint"].numericValue,
      layoutShifts: lhr.audits["layout-shifts"]?.details?.items || [],
    });
  } finally {
    await chrome.kill();
  }
}
await fs.mkdir("reports", { recursive: true });
await fs.writeFile(
  `reports/${label}-lighthouse.json`,
  JSON.stringify(
    {
      note: "Local Lighthouse simulated mobile lab runs. Not field Core Web Vitals or real-device results.",
      runs: reports,
    },
    null,
    2,
  ),
);
console.log(reports);
