import { chromium } from "@playwright/test";
import fs from "node:fs/promises";
const browser = await chromium.launch();
const runs = [];
for (let run = 0; run < 3; run++) {
  const context = await browser.newContext({
    serviceWorkers: "block",
    viewport: { width: 390, height: 844 },
  });
  const page = await context.newPage();
  await page.addInitScript(() => {
    sessionStorage.setItem(
      "raas_paisa_demo_session",
      JSON.stringify({ name: "Demo User", email: "demo@example.test" }),
    );
    localStorage.setItem(
      "raas_paisa_demo_transactions_v1",
      JSON.stringify(
        Array.from({ length: 1000 }, (_, i) => ({
          id: `test-${String(i).padStart(4, "0")}`,
          title: `Sample entry ${i}`,
          type: "expense",
          amount: 12050,
          category: "Shopping",
          date: "2026-12-07",
          method: "UPI",
          note: "",
        })),
      ),
    );
  });
  await page.goto("http://localhost:3000/dashboard");
  await page.getByRole("heading", { name: "Recent transactions" }).waitFor();
  const start = performance.now();
  await page
    .getByRole("button", { name: "Mobile transactions", exact: true })
    .click();
  await page.getByRole("heading", { name: "All transactions" }).waitFor();
  await page.evaluate(
    () =>
      new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))),
  );
  const clickToPaint = performance.now() - start;
  const metrics = await page.evaluate(() => ({
    nodes: document.querySelectorAll("*").length,
    rows: document.querySelectorAll("tbody tr").length,
    cards: document.querySelectorAll(".mobile-transaction-list article").length,
  }));
  runs.push({ run: run + 1, clickToPaint, ...metrics });
  await context.close();
}
await browser.close();
console.log(runs);
await fs.mkdir("reports", { recursive: true });
await fs.writeFile(
  `reports/${process.argv[2] || "current"}-list.json`,
  JSON.stringify(runs, null, 2),
);
