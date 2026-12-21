import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "./tests",
  testIgnore: [
    "**/backend-http.spec.ts",
    "**/z-account-taxonomy-http.spec.ts",
    "**/z-account-budget-http.spec.ts",
    "**/z-account-wealth-http.spec.ts",
    "**/zz-account-wealth-ui.spec.ts",
    "**/zz-configuration-hub-http.spec.ts",
  ],
  use: {
    baseURL: "http://localhost:3000",
    browserName: "chromium",
    viewport: { width: 1440, height: 1000 },
  },
  workers: 1,
  reporter: "list",
});
