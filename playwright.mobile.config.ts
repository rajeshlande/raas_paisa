import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "./tests",
  testMatch: [
    "real-entry.spec.ts",
    "backend-disabled.spec.ts",
    "mobile-first.spec.ts",
    "pwa.spec.ts",
    "colour-themes.spec.ts",
    "overview-insights.spec.ts",
    "design-foundation.spec.ts",
    "configuration-hierarchy.spec.ts",
    "indian-catalogue-ui.spec.ts",
    "payment-methods.spec.ts",
    "configuration-hub.spec.ts",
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
      name: "account-entry-webkit",
      testMatch: ["real-entry.spec.ts", "backend-disabled.spec.ts"],
      use: { baseURL: "http://localhost:3000" },
    },
    {
      name: "retained-demo-webkit",
      testIgnore: ["**/real-entry.spec.ts", "**/backend-disabled.spec.ts"],
    },
  ],
  timeout: 45000,
  use: {
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    baseURL: "http://127.0.0.1:3001",
    browserName: "webkit",
    hasTouch: true,
  },
  workers: 1,
  reporter: "list",
});
