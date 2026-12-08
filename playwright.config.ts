import { defineConfig, devices } from "@playwright/test";

const PORT = Number(process.env.E2E_PORT ?? 3100);

/**
 * E2E runs against the PRODUCTION build (`next build` + `next start`) with a
 * throw-away database, real storage delays and the real 2 s ticket service.
 */
export default defineConfig({
  testDir: "tests/e2e",
  timeout: 60_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  workers: 1,
  reporter: [["list"]],
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: "off",
    ...devices["Desktop Chrome"],
  },
  webServer: {
    // Cross-platform cleanup (no `rm` in Windows cmd).
    command: `node -e "for (const s of ['', '-wal', '-shm']) require('fs').rmSync('data/e2e.db' + s, { force: true })" && pnpm build && pnpm start -p ${PORT}`,
    url: `http://localhost:${PORT}/login`,
    timeout: 240_000,
    reuseExistingServer: false,
    stdout: process.env.E2E_SERVER_LOGS === "1" ? "pipe" : "ignore",
    env: {
      DATABASE_PATH: "data/e2e.db",
      FAIL_RATE: "0",
      SESSION_SECRET: "e2e-secret-e2e-secret-e2e-secret",
    },
  },
});
