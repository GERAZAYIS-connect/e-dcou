import { defineConfig } from "@playwright/test"

const testSuperadmin = Boolean(process.env.DCOU_TEST_SUPERADMIN_EMAIL && process.env.DCOU_TEST_SUPERADMIN_PASSWORD && process.env.DCOU_TEST_DATA_DIR)

export default defineConfig({
  testDir: "./e2e",
  timeout: 60_000,
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [["list"]],
  use: {
    baseURL: "http://localhost:3003",
    channel: "chrome",
    trace: "retain-on-failure",
  },
  webServer: {
    command: "node node_modules/next/dist/bin/next dev -p 3003",
    url: "http://localhost:3003/connexion",
    reuseExistingServer: !testSuperadmin,
    timeout: 180_000,
    env: {
      DCOU_DATA_DIR: process.env.DCOU_TEST_DATA_DIR ?? ".tmp-playwright",
      DCOU_SEED_DEMO: "1",
      DCOU_DEMO_PASSWORD: "dcou2025",
      ...(testSuperadmin ? {
        DCOU_DATABASE_URL: "",
        DCOU_SUPERADMIN_EMAIL: process.env.DCOU_TEST_SUPERADMIN_EMAIL!,
        DCOU_SUPERADMIN_PASSWORD: process.env.DCOU_TEST_SUPERADMIN_PASSWORD!,
      } : {}),
      PAYMENT_WEBHOOK_SECRET: "test-secret",
    },
  },
})
