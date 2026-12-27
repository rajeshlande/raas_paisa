import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "./tests",
  testIgnore: [
    "**/backend-http.spec.ts",
    "**/z-personal-loans-http.spec.ts",
    "**/z-settings-redesign-http.spec.ts",
    "**/z-account-taxonomy-http.spec.ts",
    "**/z-account-budget-http.spec.ts",
    "**/z-account-wealth-http.spec.ts",
    "**/zz-account-wealth-ui.spec.ts",
    "**/zz-configuration-hub-http.spec.ts",
  ],
  webServer:
    process.env.RAAS_SKIP_LEGACY_FIXTURE === "1"
      ? undefined
      : {
          command: "node tools/serve-legacy-demo-tests.mjs",
          url: "http://127.0.0.1:3001/login",
          reuseExistingServer: !process.env.CI,
          timeout: 240000,
        },
  projects: [
    {
      name: "account-entry",
      testMatch: ["real-entry.spec.ts", "backend-disabled.spec.ts"],
      use: { baseURL: "http://localhost:3000" },
    },
    {
      name: "retained-demo-components",
      testIgnore: ["**/real-entry.spec.ts", "**/backend-disabled.spec.ts"],
      use: { baseURL: "http://127.0.0.1:3001" },
    },
  ],
  use: {
    baseURL: "http://localhost:3000",
    browserName: "chromium",
    viewport: { width: 1440, height: 1000 },
  },
  workers: 1,
  reporter: "list",
});
