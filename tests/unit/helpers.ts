import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { closeDb, getDb } from "@/lib/db/connection";

/** Fresh, auto-seeded SQLite file for one test file. */
export function useTempDatabase(): { dir: string } {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "afisha-test-"));
  process.env.DATABASE_PATH = path.join(dir, "test.db");
  closeDb();
  getDb();
  return { dir };
}

export function cleanupDatabase(dir: string): void {
  closeDb();
  fs.rmSync(dir, { recursive: true, force: true });
}

/** Cookie jar stub for `next/headers` (one "browser" at a time per call). */
export const cookieJar = {
  value: undefined as string | undefined,
};
