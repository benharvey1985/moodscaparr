import { defineConfig, devices } from "@playwright/test"
import { loadEnvConfig } from "@next/env"

// Playwright workers do not run through Next, so load .env/.env.local here.
loadEnvConfig(process.cwd())

const databaseUrl = process.env.TEST_DATABASE_URL ?? process.env.DATABASE_URL
if (!databaseUrl) {
  throw new Error(
    "E2E requires DATABASE_URL or TEST_DATABASE_URL in .env.local (run loadEnvConfig)."
  )
}

const baseURL = process.env.E2E_BASE_URL ?? "http://127.0.0.1:3100"
const isExternalServer = Boolean(process.env.E2E_BASE_URL)

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false,
  workers: 1, // specs share one database
  timeout: 60_000,
  retries: 0,
  use: {
    baseURL,
    trace: "retain-on-failure",
  },
  projects: [{ name: "chromium", use: { ...devices["Pixel 5"] } }],
  // `output: "standalone"` does not copy public/ or .next/static, so stage them
  // beside the standalone server instead of disabling standalone output.
  webServer: isExternalServer
    ? undefined
    : {
        command:
          "npm run build && rm -rf .next/standalone/public .next/standalone/.next/static && cp -R public .next/standalone/public && mkdir -p .next/standalone/.next && cp -R .next/static .next/standalone/.next/static && PORT=3100 HOSTNAME=127.0.0.1 node .next/standalone/server.js",
        url: "http://127.0.0.1:3100",
        reuseExistingServer: !process.env.CI,
        timeout: 600_000, // production build is slow on this machine
        env: {
          DATABASE_URL: databaseUrl,
          BETTER_AUTH_SECRET: process.env.BETTER_AUTH_SECRET ?? "",
          BETTER_AUTH_URL: "http://127.0.0.1:3100",
          BETTER_AUTH_TRUSTED_ORIGINS: "http://127.0.0.1:3100",
          // E2E must never send reminder email.
          RESEND_API_KEY: "",
          EMAIL_FROM: "",
          REMINDER_SCHEDULER: "off",
        },
      },
})
