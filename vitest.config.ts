import path from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "src"),
      "server-only": path.resolve(__dirname, "tests/stubs/server-only.ts"),
    },
  },
  test: {
    include: ["tests/unit/**/*.test.ts"],
    environment: "node",
    // Each file gets its own temp SQLite DB; files run in separate workers.
    pool: "forks",
    silent: "passed-only",
    env: {
      STORAGE_READ_MS: "5",
      STORAGE_WRITE_MS: "20",
      TICKETS_DELAY_MS: "0",
      TICKETS_TICK_MS: "0",
      __NEXT_EXPERIMENTAL_AUTH_INTERRUPTS: "true",
    },
  },
});
