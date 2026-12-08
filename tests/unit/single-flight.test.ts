import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanupDatabase, useTempDatabase } from "./helpers";

// unstable_cache as a pass-through: every call is a cache miss, which is
// exactly the situation single-flight exists for (cold cache, parallel requests).
vi.mock("next/cache", () => ({
  unstable_cache: <T extends (...args: never[]) => unknown>(fn: T) => fn,
  revalidateTag: () => {},
}));

const { singleFlight, forgetInFlight, inFlightCount } = await import("@/lib/data/single-flight");
const { getComments, getEvent, getEventIdPage, getEvents, getRefs, getUserGoing } = await import("@/lib/data/queries");
const { parseFilters } = await import("@/lib/filters");
const { tags } = await import("@/lib/data/tags");

const deferred = <T,>() => {
  let resolve!: (v: T) => void;
  let reject!: (e: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
};

describe("singleFlight (mechanism)", () => {
  it("parallel calls with the same key share one load; the key is released after success", async () => {
    const d = deferred<number>();
    const load = vi.fn(() => d.promise);
    const calls = Array.from({ length: 10 }, () => singleFlight("k", ["t"], load));
    expect(load).toHaveBeenCalledTimes(1);
    expect(inFlightCount()).toBe(1);
    d.resolve(42);
    expect(await Promise.all(calls)).toEqual(Array(10).fill(42));
    expect(inFlightCount()).toBe(0);
    await singleFlight("k", ["t"], async () => 1);
    expect(load).toHaveBeenCalledTimes(1); // the next miss loads again (with the new loader)
  });

  it("an error reaches every waiter, the key is released, and the next call retries", async () => {
    const d = deferred<number>();
    const calls = Array.from({ length: 3 }, () => singleFlight("err", ["t"], () => d.promise));
    d.reject(new Error("boom"));
    for (const c of calls) await expect(c).rejects.toThrow("boom");
    expect(inFlightCount()).toBe(0);
    await expect(singleFlight("err", ["t"], async () => "ok")).resolves.toBe("ok");
  });

  it("different keys do not share", async () => {
    const load = vi.fn(async () => 1);
    await Promise.all([singleFlight("a", [], load), singleFlight("b", [], load)]);
    expect(load).toHaveBeenCalledTimes(2);
  });

  it("forgetInFlight: callers after a write don't join a read that started before it", async () => {
    const before = deferred<string>();
    const first = singleFlight("x", ["event:1"], () => before.promise);
    forgetInFlight(["event:1"]);
    const second = singleFlight("x", ["event:1"], async () => "after write");
    before.resolve("before write");
    expect(await first).toBe("before write");
    expect(await second).toBe("after write");
    // The old flight settling must not evict the newer one (already settled here too).
    expect(inFlightCount()).toBe(0);
  });
});

describe("cached queries: parallel cold misses → one storage read", () => {
  let dir = "";
  let logSpy: ReturnType<typeof vi.spyOn>;
  const reads = (what: string) =>
    logSpy.mock.calls.filter(([line]) => typeof line === "string" && line.includes(`[storage]`) && line.includes(`READ  ${what}`)).length;

  beforeAll(() => {
    dir = useTempDatabase().dir;
  });
  afterAll(() => cleanupDatabase(dir));
  beforeEach(() => {
    process.env.STORAGE_READ_MS = "50";
    logSpy = vi.spyOn(console, "log").mockImplementation(() => {});
  });
  afterEach(() => {
    logSpy.mockRestore();
    delete process.env.STORAGE_READ_MS;
  });

  it("10 parallel cold afisha requests → 1 READ of the id list and 1 READ of events", async () => {
    const filters = parseFilters({ city: "lviv" });
    const afisha = async () => getEvents((await getEventIdPage(filters)).ids);
    const pages = await Promise.all(Array.from({ length: 10 }, afisha));
    expect(pages[0]?.length).toBeGreaterThan(0);
    expect(pages.every((p) => JSON.stringify(p) === JSON.stringify(pages[0]))).toBe(true);
    expect(reads("events.ids")).toBe(1);
    expect(reads("events.byIds")).toBe(1);
    expect(inFlightCount()).toBe(0);
  });

  it("refs, comments and user-going: 10 parallel misses → 1 read each", async () => {
    await Promise.all(
      Array.from({ length: 10 }, () => Promise.all([getRefs(), getComments(3), getUserGoing(5)])),
    );
    expect(reads("refs")).toBe(1);
    expect(reads("comments event=3")).toBe(1);
    expect(reads("attendance.going user=5")).toBe(1);
  });

  it("an event already being read in an earlier batch is not read again", async () => {
    const first = getEvent(11);
    await new Promise((r) => setTimeout(r, 5)); // first batch has flushed and is in flight
    const second = getEvent(11);
    const [a, b] = await Promise.all([first, second]);
    expect(a?.id).toBe(11);
    expect(b).toEqual(a);
    expect(reads("events.byIds")).toBe(1);
  });

  it("after a write's forgetInFlight, a new request reads again", async () => {
    const first = getEvent(12);
    await new Promise((r) => setTimeout(r, 5));
    forgetInFlight([tags.event(12)]);
    await Promise.all([first, getEvent(12)]);
    expect(reads("events.byIds")).toBe(2);
  });
});
