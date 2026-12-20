import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./tests",
  testMatch: "**/*.spec.ts",
  timeout: 60_000,
  workers: 1,

  expect: {
    timeout: 10_000
  },

  use: {
    baseURL: "http://127.0.0.1:3000",
    browserName: "chromium",
    viewport: {
      width: 1440,
      height: 1000
    },
    trace: "retain-on-failure",
    screenshot: "only-on-failure"
  },

  webServer: {
    command: "npm run dev",
    url: "http://127.0.0.1:3000",
    timeout: 120_000,
    reuseExistingServer: !process.env.CI
  }
});
