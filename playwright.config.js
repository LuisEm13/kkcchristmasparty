import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "./tests",
  testMatch: "*.spec.js",
  timeout: 60000,
  workers: 1,
  use: {
    actionTimeout: 12000,
    baseURL: "http://127.0.0.1:4173",
    channel: process.env.BROWSER_CHANNEL || "msedge",
    viewport: { width: 1280, height: 800 },
  },
  webServer: {
    command: "npm run preview -- --host 127.0.0.1 --port 4173",
    url: "http://127.0.0.1:4173",
    reuseExistingServer: true,
  },
});
