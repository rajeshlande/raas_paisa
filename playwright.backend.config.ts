import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "./tests",
  testMatch: [
    "backend-http.spec.ts",
    "z-personal-loans-http.spec.ts",
    "z-settings-redesign-http.spec.ts",
    "z-account-taxonomy-http.spec.ts",
    "z-account-budget-http.spec.ts",
    "z-account-wealth-http.spec.ts",
    "zz-account-wealth-ui.spec.ts",
    "zz-configuration-hub-http.spec.ts",
  ],
  use: {
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    baseURL: "http://localhost:3002",
    browserName: "chromium",
    serviceWorkers: "block",
  },
  workers: 1,
  reporter: "list",
  timeout: 30000,
});
