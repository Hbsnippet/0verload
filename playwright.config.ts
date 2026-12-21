import { defineConfig } from "@playwright/test";
import { existsSync } from "node:fs";
export default defineConfig({
  testDir: "e2e",
  timeout: 80000,
  expect: { timeout: 7000 },
  fullyParallel: true,
  workers: 3,
  use: {
    baseURL: process.env.PREVIEW_URL || "http://localhost:5173",
    viewport: { width: 1366, height: 768 },
    launchOptions: {
      executablePath: existsSync("/usr/bin/chromium")
        ? "/usr/bin/chromium"
        : undefined,
    },
  },
  webServer: process.env.PREVIEW_URL
    ? undefined
    : {
        command: "npm run dev",
        url: "http://localhost:5173",
        reuseExistingServer: true,
      },
});
