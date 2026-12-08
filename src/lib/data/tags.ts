/**
 * Cache tags. Every cached read is tagged here; every write invalidates the
 * narrowest tags it affects (see mutations.ts). TTLs are only a safety net.
 */
export const tags = {
  /** Lists of event ids (afisha pages, organizer lists): depend on dates. */
  eventIds: "events:ids",
  event: (id: number) => `event:${id}`,
  userGoing: (userId: number) => `user:${userId}:going`,
  comments: (eventId: number) => `comments:${eventId}`,
  refs: "refs",
} as const;

/** Safety-net TTLs in seconds. */
export const ttl = {
  eventIds: 10 * 60,
  event: 60 * 60,
  userGoing: 60 * 60,
  comments: 60 * 60,
  refs: 24 * 60 * 60,
} as const;
