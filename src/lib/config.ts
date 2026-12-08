import path from "node:path";

function numberFromEnv(name: string, fallback: number): number {
  const raw = process.env[name];
  if (raw === undefined || raw.trim() === "") return fallback;
  const value = Number(raw);
  return Number.isFinite(value) && value >= 0 ? value : fallback;
}

/**
 * Runtime configuration. Values are read lazily (getters) so tests can tweak
 * process.env between cases and `FAIL_RATE` can be changed without rebuilds.
 */
export const config = {
  get dbPath(): string {
    return process.env.DATABASE_PATH ?? path.join(process.cwd(), "data", "afisha.db");
  },
  get readDelayMs(): number {
    return numberFromEnv("STORAGE_READ_MS", 300);
  },
  get writeDelayMs(): number {
    return numberFromEnv("STORAGE_WRITE_MS", 500);
  },
  get ticketsDelayMs(): number {
    return numberFromEnv("TICKETS_DELAY_MS", 2000);
  },
  get ticketsTickMs(): number {
    return numberFromEnv("TICKETS_TICK_MS", 3000);
  },
  get failRate(): number {
    return Math.min(1, numberFromEnv("FAIL_RATE", 0));
  },
};

export const PAGE_SIZE = 20;
