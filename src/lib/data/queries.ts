import "server-only";
import { unstable_cache } from "next/cache";
import {
  selectComments,
  selectEventIds,
  selectEventIdsByOrganizer,
  selectEventsByIds,
  selectGoingEventIds,
  selectRefs,
  type EventIdPage,
  type Refs,
} from "@/lib/db/repo";
import { storageRead } from "@/lib/storage";
import type { CommentRecord, EventFilters, EventRecord, User } from "@/lib/types";
import { singleFlight } from "./single-flight";
import { tags, ttl } from "./tags";

/**
 * Cached reads. Lists cache only ids; entities are cached one per key/tag, so
 * an edit drops exactly one entry. Storage is touched only on a cache miss,
 * and concurrent misses of the same key share one read (single-flight).
 */

// ---------------------------------------------------------------- refs

export function getRefs(): Promise<Refs> {
  return unstable_cache(
    () => singleFlight("refs", [tags.refs], () => storageRead("refs (cities, categories, users)", (db) => selectRefs(db))),
    ["refs"],
    { tags: [tags.refs], revalidate: ttl.refs },
  )();
}

export async function getUserById(id: number): Promise<User | null> {
  const { users } = await getRefs();
  return users.find((u) => u.id === id) ?? null;
}

// ---------------------------------------------------------------- id lists

/** One afisha page of ids; `filters` must already be normalized (parseFilters). */
export function getEventIdPage(filters: EventFilters): Promise<EventIdPage> {
  const key = JSON.stringify(filters);
  return unstable_cache(
    () =>
      singleFlight(`events:ids ${key}`, [tags.eventIds], () =>
        storageRead(
          `events.ids ${key}`,
          (db) => selectEventIds(db, filters),
          (r) => `${r.ids.length}/${r.total}`,
        ),
      ),
    ["events:ids", key],
    { tags: [tags.eventIds], revalidate: ttl.eventIds },
  )();
}

export function getOrganizerEventIds(organizerId: number): Promise<number[]> {
  return unstable_cache(
    () =>
      singleFlight(`events:ids:organizer ${organizerId}`, [tags.eventIds], () =>
        storageRead(
          `events.idsByOrganizer id=${organizerId}`,
          (db) => selectEventIdsByOrganizer(db, organizerId),
          (r) => `${r.length} ids`,
        ),
      ),
    ["events:ids:organizer", String(organizerId)],
    { tags: [tags.eventIds], revalidate: ttl.eventIds },
  )();
}

export interface UserGoing {
  ids: number[];
  /** Epoch ms when the list was read from storage. */
  fetchedAt: number;
}

/** Personal data: the key and tag contain the verified session user's id. */
export function getUserGoing(userId: number): Promise<UserGoing> {
  return unstable_cache(
    () =>
      singleFlight(`user-going ${userId}`, [tags.userGoing(userId)], async () => {
        const ids = await storageRead(
          `attendance.going user=${userId}`,
          (db) => selectGoingEventIds(db, userId),
          (r) => `${r.length} ids`,
        );
        return { ids, fetchedAt: Date.now() };
      }),
    ["user-going", String(userId)],
    { tags: [tags.userGoing(userId)], revalidate: ttl.userGoing },
  )();
}

// ---------------------------------------------------------------- entities

/**
 * Batcher: entity cache misses that happen within the same tick are collected
 * and loaded with a single `WHERE id IN (…)` read. On top of it, single-flight
 * per id: an event that is already being read in an earlier batch is not put
 * into a new one — the caller waits for that read instead.
 */
type Pending = Map<number, Array<{ resolve: (e: EventRecord | null) => void; reject: (err: unknown) => void }>>;
let pending: Pending | null = null;

function flush(batch: Pending): void {
  const ids = [...batch.keys()];
  const preview = ids.length > 3 ? `${ids.slice(0, 3).join(",")},…` : ids.join(",");
  storageRead(
    `events.byIds [${preview}]`,
    (db) => selectEventsByIds(db, ids),
    (r) => `${r.length} rows`,
  ).then(
    (rows) => {
      const byId = new Map(rows.map((r) => [r.id, r]));
      for (const [id, waiters] of batch) for (const w of waiters) w.resolve(byId.get(id) ?? null);
    },
    (err: unknown) => {
      for (const waiters of batch.values()) for (const w of waiters) w.reject(err);
    },
  );
}

function loadEvent(id: number): Promise<EventRecord | null> {
  return singleFlight(`event ${id}`, [tags.event(id)], () => enqueueEvent(id));
}

function enqueueEvent(id: number): Promise<EventRecord | null> {
  return new Promise((resolve, reject) => {
    if (!pending) {
      const batch: Pending = new Map();
      pending = batch;
      setTimeout(() => {
        pending = null;
        flush(batch);
      }, 0);
    }
    const waiters = pending.get(id) ?? [];
    waiters.push({ resolve, reject });
    pending.set(id, waiters);
  });
}

/** One event or null. Absence is cached too (same tag), so bogus ids do not hit storage. */
export function getEvent(id: number): Promise<EventRecord | null> {
  return unstable_cache(() => loadEvent(id), ["event", String(id)], {
    tags: [tags.event(id)],
    revalidate: ttl.event,
  })();
}

/** Events in the order of `ids`; missing ones are skipped. */
export async function getEvents(ids: readonly number[]): Promise<EventRecord[]> {
  const events = await Promise.all(ids.map((id) => getEvent(id)));
  return events.filter((e): e is EventRecord => e !== null);
}

// ---------------------------------------------------------------- comments

export function getComments(eventId: number): Promise<CommentRecord[]> {
  return unstable_cache(
    () =>
      singleFlight(`comments ${eventId}`, [tags.comments(eventId)], () =>
        storageRead(
          `comments event=${eventId}`,
          (db) => selectComments(db, eventId),
          (r) => `${r.length} rows`,
        ),
      ),
    ["comments", String(eventId)],
    { tags: [tags.comments(eventId)], revalidate: ttl.comments },
  )();
}
