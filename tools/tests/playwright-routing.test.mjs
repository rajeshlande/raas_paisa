// Discover real Playwright projects without starting browsers or fixture servers.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
const accountFiles = [
  "backend-http.spec.ts",
  "z-personal-loans-http.spec.ts",
  "z-settings-redesign-http.spec.ts",
  "z-account-taxonomy-http.spec.ts",
  "z-account-budget-http.spec.ts",
  "z-account-wealth-http.spec.ts",
  "zz-account-wealth-ui.spec.ts",
  "zz-configuration-hub-http.spec.ts",
];
function discover(config) {
  const result = spawnSync(
    process.execPath,
    [
      "node_modules/@playwright/test/cli.js",
      "test",
      "--config",
      config,
      "--list",
      "--reporter=json",
    ],
    {
      encoding: "utf8",
      timeout: 60000,
      maxBuffer: 16 * 1024 * 1024,
      env: { ...process.env, RAAS_SKIP_LEGACY_FIXTURE: "1" },
    },
  );
  assert.equal(
    result.status,
    0,
    result.stderr || result.error?.message || result.stdout,
  );
  const report = JSON.parse(result.stdout);
  assert.deepEqual(report.errors, []);
  const rows = [];
  function visit(suites) {
    for (const suite of suites) {
      for (const spec of suite.specs ?? [])
        for (const entry of spec.tests)
          rows.push({
            file: spec.file,
            title: spec.title,
            project: entry.projectName,
          });
      visit(suite.suites ?? []);
    }
  }
  visit(report.suites);
  assert.ok(rows.length > 0, `No tests discovered in ${config}`);
  return rows;
}
const chromium = discover("playwright.config.ts");
const backend = discover("playwright.backend.config.ts");
const mobile = discover("playwright.mobile.config.ts");
test("default Chromium does not route gateway/account specs to the demo fixture", () => {
  assert.deepEqual(
    chromium.filter((row) => accountFiles.includes(row.file)),
    [],
  );
  assert.ok(chromium.some((row) => row.file === "appearance.spec.ts"));
  assert.ok(chromium.some((row) => row.file === "audit-improvements.spec.ts"));
});
test("dedicated backend suite still discovers every excluded account/API spec", () => {
  assert.deepEqual(
    [...new Set(backend.map((row) => row.file))].sort(),
    [...accountFiles].sort(),
  );
  for (const file of accountFiles)
    assert.ok(
      backend.some((row) => row.file === file),
      `Missing coverage: ${file}`,
    );
  assert.match(
    readFileSync("playwright.backend.config.ts", "utf8"),
    /baseURL: "http:\/\/localhost:3002"/,
  );
  const workflow = readFileSync(".github/workflows/quality.yml", "utf8");
  assert.match(workflow, /npm run test:e2e\s+npm run test:backend:http/);
  assert.match(
    readFileSync("tools/test-backend-http.mjs", "utf8"),
    /playwright\.backend\.config\.ts/,
  );
});
test("public entry tests remain isolated from retained demo tests in both browsers", () => {
  for (const [rows, entry, retained] of [
    [chromium, "account-entry", "retained-demo-components"],
    [mobile, "account-entry-webkit", "retained-demo-webkit"],
  ]) {
    const entryRows = rows.filter((row) => row.project === entry);
    assert.deepEqual([...new Set(entryRows.map((row) => row.file))].sort(), [
      "backend-disabled.spec.ts",
      "real-entry.spec.ts",
    ]);
    assert.ok(rows.some((row) => row.project === retained));
    assert.deepEqual(
      rows.filter(
        (row) =>
          row.project === retained &&
          ["backend-disabled.spec.ts", "real-entry.spec.ts"].includes(row.file),
      ),
      [],
    );
  }
  assert.deepEqual(
    mobile.filter((row) => accountFiles.includes(row.file)),
    [],
  );
});
