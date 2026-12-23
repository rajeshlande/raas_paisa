import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "./tests",
  testMatch: [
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
  timeout: 45000,
  use: {
    baseURL: "http://localhost:3000",
    browserName: "webkit",
    hasTouch: true,
  },
  workers: 1,
  reporter: "list",
});
