import { existsSync } from "node:fs";
import { defineConfig, devices } from "@playwright/test";

// The test account from .env.e2e (E2E_USER_EMAIL, E2E_USER_PASSWORD), kept apart from
// .env.local because `vercel env pull` rewrites that file. Both are gitignored.
for (const file of [".env.local", ".env.e2e"]) {
  if (existsSync(file)) {
    process.loadEnvFile(file);
  }
}

const baseURL = process.env.E2E_BASE_URL ?? "http://localhost:5299";

export default defineConfig({
  testDir: "e2e",
  fullyParallel: false,
  // One at a time: the tests sign in through the real form, and sign-in is rate-limited.
  workers: 1,
  // vercel dev compiles each route and function on first use, which can take a while.
  timeout: 60_000,
  retries: 0,
  reporter: "list",
  use: { baseURL, trace: "retain-on-failure" },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  // Local runs start `vercel dev` (SPA and API together) unless one is already running.
  webServer: process.env.E2E_BASE_URL
    ? undefined
    : {
        command: "vercel dev --listen 5299 --yes",
        url: baseURL,
        reuseExistingServer: true,
        timeout: 120_000,
      },
});
