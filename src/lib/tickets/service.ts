import "server-only";
import { config } from "@/lib/config";
import { elapsed, log, sleep } from "@/lib/log";

/**
 * Stub of the external "ticket service". It owns the number of free seats —
 * the app never stores it. Behaviour per the spec:
 *  - every call takes ~2 s (TICKETS_DELAY_MS);
 *  - a background timer changes the numbers of random events every few seconds;
 *  - every call and its duration is logged.
 *
 * The state lives on globalThis so there is exactly one inventory and one timer
 * per server process (dev-mode HMR re-evaluates modules).
 */

interface Inventory {
  seats: Map<number, { available: number; capacity: number }>;
  timer: ReturnType<typeof setInterval> | null;
}

const globalForTickets = globalThis as typeof globalThis & { __afishaTickets?: Inventory };

function inventory(): Inventory {
  let inv = globalForTickets.__afishaTickets;
  if (!inv) {
    inv = { seats: new Map(), timer: null };
    globalForTickets.__afishaTickets = inv;
  }
  if (!inv.timer && config.ticketsTickMs > 0) {
    const state = inv;
    state.timer = setInterval(() => churn(state), config.ticketsTickMs);
    state.timer.unref();
  }
  return inv;
}

/** Initial stock is a stable pseudo-random share of capacity. */
function initialAvailable(eventId: number, capacity: number): number {
  const share = ((eventId * 2654435761) % 1000) / 1000; // 0..1, deterministic per event
  return Math.round(capacity * (0.1 + share * 0.85));
}

function churn(inv: Inventory): void {
  if (inv.seats.size === 0) return;
  const ids = [...inv.seats.keys()];
  const changes = Math.min(ids.length, 1 + Math.floor(Math.random() * 5));
  const touched: string[] = [];
  for (let i = 0; i < changes; i += 1) {
    const id = ids[Math.floor(Math.random() * ids.length)];
    if (id === undefined) continue;
    const entry = inv.seats.get(id);
    if (!entry) continue;
    const delta = Math.floor(Math.random() * 7) - 4; // mostly sales, sometimes refunds
    entry.available = Math.max(0, Math.min(entry.capacity, entry.available + delta));
    touched.push(`${id}:${entry.available}`);
  }
  if (process.env.LOG_TICKETS_CHURN === "1") log("tickets", `churn ${touched.join(" ")}`);
}

export interface SeatsInfo {
  eventId: number;
  available: number;
  capacity: number;
  checkedAt: string;
}

/**
 * "Remote call" to the ticket service. Capacity is passed along as the catalogue
 * data the ticket service would know about the event.
 */
export async function getAvailableSeats(eventId: number, capacity: number): Promise<SeatsInfo> {
  const startedAt = performance.now();
  const inv = inventory();
  await sleep(config.ticketsDelayMs);
  let entry = inv.seats.get(eventId);
  if (!entry) {
    entry = { available: initialAvailable(eventId, capacity), capacity };
    inv.seats.set(eventId, entry);
  }
  log("tickets", `GET seats event=${eventId} → ${entry.available}/${entry.capacity} (${elapsed(startedAt)})`);
  return { eventId, available: entry.available, capacity: entry.capacity, checkedAt: new Date().toISOString() };
}

/** Make sure the churn timer runs from server start, not only after the first request. */
export function startTicketService(): void {
  inventory();
}
