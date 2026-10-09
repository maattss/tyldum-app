import { existsSync } from "node:fs";
import { defineConfig, devices } from "@playwright/test";

// Clerk keys from `vercel env pull` (.env.local), and E2E_USER_EMAIL from .env.e2e, kept
// apart because `vercel env pull` rewrites .env.local. Both are gitignored.
for (const file of [".env.local", ".env.e2e"]) {
  if (existsSync(file)) {
    process.loadEnvFile(file);
  }
}

const baseURL = process.env.E2E_BASE_URL ?? "http://localhost:5199";

export default defineConfig({
  testDir: "e2e",
  globalSetup: "./e2e/global-setup.ts",
  fullyParallel: false,
  retries: 0,
  reporter: "list",
  use: { baseURL, trace: "retain-on-failure" },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  // Local runs start `vercel dev` (SPA and API together) unless one is already running.
  webServer: process.env.E2E_BASE_URL
    ? undefined
    : {
        command: "vercel dev --listen 5199 --yes",
        url: baseURL,
        reuseExistingServer: true,
        timeout: 120_000,
      },
});
