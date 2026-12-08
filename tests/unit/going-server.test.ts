import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanupDatabase, useTempDatabase } from "./helpers";

const revalidated: string[] = [];
vi.mock("next/cache", () => ({
  unstable_cache: <T extends (...args: never[]) => unknown>(fn: T) => fn,
  revalidateTag: (tag: string) => revalidated.push(tag),
}));

const { getDb } = await import("@/lib/db/connection");
const { setGoing } = await import("@/lib/data/mutations");
const { StorageWriteError } = await import("@/lib/storage");

let dir = "";
beforeAll(() => {
  dir = useTempDatabase().dir;
});
afterAll(() => cleanupDatabase(dir));
beforeEach(() => {
  revalidated.length = 0;
  process.env.FAIL_RATE = "0";
});

function dbState(userId: number, eventId: number) {
  const db = getDb();
  const row = db.prepare("SELECT going_count AS c FROM events WHERE id = ?").get(eventId) as { c: number };
  const rows = db.prepare("SELECT COUNT(*) AS n FROM attendances WHERE event_id = ?").get(eventId) as { n: number };
  const mine = db.prepare("SELECT 1 FROM attendances WHERE user_id = ? AND event_id = ?").get(userId, eventId);
  return { count: row.c, actualRows: rows.n, going: Boolean(mine) };
}

describe("setGoing — server side of repeated clicks", () => {
  it("is idempotent: the same request twice counts once", async () => {
    const before = dbState(5, 10);
    await setGoing(5, 10, !before.going);
    await setGoing(5, 10, !before.going);
    const after = dbState(5, 10);
    expect(after.going).toBe(!before.going);
    expect(after.count).toBe(before.count + (before.going ? -1 : 1));
    expect(after.count).toBe(after.actualRows);
  });

  it("7 concurrent alternating requests → counter matches rows, never negative or doubled", async () => {
    const eventId = 11;
    const initial = dbState(6, eventId);
    const wishes = [true, false, true, false, true, false, true];
    const results = await Promise.all(wishes.map((g) => setGoing(6, eventId, g)));
    const final = dbState(6, eventId);
    expect(final.count).toBe(final.actualRows);
    expect(final.count).toBeGreaterThanOrEqual(0);
    expect(Math.abs(final.count - initial.count)).toBeLessThanOrEqual(1);
    // the last completed write wins and the API reported consistent numbers
    for (const r of results) expect(r.count).toBeGreaterThanOrEqual(0);
  });

  it("unmarking when not marked does not go below zero", async () => {
    const db = getDb();
    db.prepare("DELETE FROM attendances WHERE event_id = 12").run();
    db.prepare("UPDATE events SET going_count = 0 WHERE id = 12").run();
    const r = await setGoing(7, 12, false);
    expect(r.count).toBe(0);
    expect(dbState(7, 12).count).toBe(0);
  });

  it("invalidates only this event and this user's list, and only when something changed", async () => {
    const start = dbState(8, 13).going;
    await setGoing(8, 13, !start);
    expect(revalidated.sort()).toEqual(["event:13", "user:8:going"]);
    revalidated.length = 0;
    await setGoing(8, 13, !start); // no-op
    expect(revalidated).toEqual([]);
  });
});

describe("setGoing — failure (FAIL_RATE) rolls nothing forward", () => {
  it("throws StorageWriteError and leaves DB and caches untouched", async () => {
    process.env.FAIL_RATE = "1";
    const before = dbState(9, 14);
    await expect(setGoing(9, 14, !before.going)).rejects.toBeInstanceOf(StorageWriteError);
    expect(dbState(9, 14)).toEqual(before);
    expect(revalidated).toEqual([]);
  });
});
