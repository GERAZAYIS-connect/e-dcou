import { defineConfig } from "@playwright/test"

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
    reuseExistingServer: true,
    timeout: 180_000,
    env: {
      DCOU_DATA_DIR: process.env.DCOU_TEST_DATA_DIR ?? ".tmp-playwright",
      DCOU_SEED_DEMO: "1",
      DCOU_DEMO_PASSWORD: "dcou2025",
      PAYMENT_WEBHOOK_SECRET: "test-secret",
    },
  },
})
