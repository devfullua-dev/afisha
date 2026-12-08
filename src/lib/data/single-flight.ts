import "server-only";

/**
 * Single-flight for cache misses. `unstable_cache` does not deduplicate: N
 * concurrent requests that miss the same key would each run the loader and
 * each pay the slow storage read. Here identical loads in flight share one
 * Promise; the key is dropped as soon as it settles (success or error), so the
 * next miss reads again and an error is never cached.
 *
 * Each flight carries its cache tags. A write calls `forgetInFlight(tags)`
 * before invalidating them, so requests that arrive after the write never join
 * a read that started before it.
 */
interface Flight {
  promise: Promise<unknown>;
  tags: readonly string[];
}

const flights = new Map<string, Flight>();

export function singleFlight<T>(key: string, tags: readonly string[], load: () => Promise<T>): Promise<T> {
  const existing = flights.get(key);
  if (existing) return existing.promise as Promise<T>;

  const promise = load();
  const flight: Flight = { promise, tags };
  flights.set(key, flight);
  const release = () => {
    // Only our own entry: after forgetInFlight a newer flight may own the key.
    if (flights.get(key) === flight) flights.delete(key);
  };
  promise.then(release, release);
  return promise;
}

/** Detach in-flight loads tagged with any of `tags` (their current waiters still get the result). */
export function forgetInFlight(tags: readonly string[]): void {
  for (const [key, flight] of flights) {
    if (flight.tags.some((t) => tags.includes(t))) flights.delete(key);
  }
}

/** Number of loads currently in flight (tests). */
export function inFlightCount(): number {
  return flights.size;
}
