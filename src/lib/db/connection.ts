import fs from "node:fs";
import path from "node:path";
import Database from "better-sqlite3";
import { config } from "@/lib/config";
import { log } from "@/lib/log";
import { applySchema } from "./schema";
import { isSeeded, seedDatabase } from "./seed";

type DbHolder = { db: Database.Database; path: string };
const globalForDb = globalThis as typeof globalThis & { __afishaDb?: DbHolder };

export function openDatabase(file: string): Database.Database {
  if (file !== ":memory:") fs.mkdirSync(path.dirname(file), { recursive: true });
  const db = new Database(file);
  db.pragma("journal_mode = WAL");
  db.pragma("foreign_keys = ON");
  db.pragma("busy_timeout = 5000");
  applySchema(db);
  if (!isSeeded(db)) {
    const stats = seedDatabase(db);
    log("db", `empty database at ${file} → seeded automatically (${stats})`);
  }
  return db;
}

/**
 * Process-wide connection (stored on globalThis so dev-mode HMR does not open
 * a new handle on every reload). Schema + seed are applied on first access,
 * so `pnpm dev` / `pnpm start` work out of the box on an empty checkout.
 */
export function getDb(): Database.Database {
  const file = config.dbPath;
  const holder = globalForDb.__afishaDb;
  if (holder && holder.path === file) return holder.db;
  holder?.db.close();
  const db = openDatabase(file);
  globalForDb.__afishaDb = { db, path: file };
  return db;
}

/** Test helper: drop the cached connection. */
export function closeDb(): void {
  globalForDb.__afishaDb?.db.close();
  globalForDb.__afishaDb = undefined;
}
