/**
 * `pnpm seed` — recreate the SQLite database with fresh seed data.
 * The app also seeds automatically on first access when the DB is empty.
 */
import fs from "node:fs";
import path from "node:path";
import { config } from "@/lib/config";
import { openDatabase } from "@/lib/db/connection";
import { resetDatabase, seedDatabase } from "@/lib/db/seed";

const file = config.dbPath;
const db = openDatabase(file);
resetDatabase(db);
const stats = seedDatabase(db);
db.close();
console.log(`Seeded ${file}: ${stats}`);

// The default Next.js cache handler is replaced by an in-memory one, but drop a
// possible on-disk fetch cache from older builds anyway so no stale data survives.
fs.rmSync(path.join(process.cwd(), ".next", "cache", "fetch-cache"), { recursive: true, force: true });
console.log("Restart the server (pnpm dev / pnpm start) to clear its in-memory cache and ticket stub.");
