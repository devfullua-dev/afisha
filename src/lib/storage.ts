import "server-only";
import type Database from "better-sqlite3";
import { config } from "@/lib/config";
import { getDb } from "@/lib/db/connection";
import { elapsed, log, sleep } from "@/lib/log";

/** Raised when a write fails (simulated with FAIL_RATE). Nothing is persisted. */
export class StorageWriteError extends Error {
  constructor(label: string) {
    super(`Storage write failed: ${label}`);
    this.name = "StorageWriteError";
  }
}

/**
 * Every read from the "slow storage" goes through here: +300 ms and a log line
 * with what was requested and how long it took.
 */
export async function storageRead<T>(
  label: string,
  query: (db: Database.Database) => T,
  summarize?: (result: T) => string,
): Promise<T> {
  const startedAt = performance.now();
  await sleep(config.readDelayMs);
  const result = query(getDb());
  const extra = summarize ? ` → ${summarize(result)}` : "";
  log("storage", `READ  ${label}${extra} (${elapsed(startedAt)})`);
  return result;
}

/**
 * Every write: +500 ms, fails with probability FAIL_RATE (before anything is
 * written), otherwise runs inside a single SQLite transaction.
 */
export async function storageWrite<T>(
  label: string,
  mutation: (db: Database.Database) => T,
): Promise<T> {
  const startedAt = performance.now();
  await sleep(config.writeDelayMs);
  if (Math.random() < config.failRate) {
    log("storage", `WRITE ${label} ✗ FAILED (simulated, FAIL_RATE=${config.failRate}) (${elapsed(startedAt)})`);
    throw new StorageWriteError(label);
  }
  const db = getDb();
  const result = db.transaction(() => mutation(db))();
  log("storage", `WRITE ${label} ✓ (${elapsed(startedAt)})`);
  return result;
}
