import "server-only";
import { revalidateTag } from "next/cache";
import { insertComment, updateEventFields, upsertGoing, type UpdateEventResult } from "@/lib/db/repo";
import { storageWrite } from "@/lib/storage";
import type { CommentRecord, EventEditable, EventRecord, GoingState } from "@/lib/types";
import { forgetInFlight } from "./single-flight";
import { tags } from "./tags";

/** Invalidate tags; reads already in flight for them are detached first (see single-flight.ts). */
function invalidate(...tagList: string[]): void {
  forgetInFlight(tagList);
  for (const tag of tagList) revalidateTag(tag);
}

/**
 * Writes + pinpoint invalidation. A failed write (StorageWriteError) throws
 * before any tag is touched, so caches stay consistent with the DB.
 */

/** Idempotent "set" of the user's mark. Invalidates only when something changed. */
export async function setGoing(userId: number, eventId: number, going: boolean): Promise<GoingState> {
  const now = new Date().toISOString();
  const result = await storageWrite(`attendance user=${userId} event=${eventId} going=${going}`, (db) =>
    upsertGoing(db, userId, eventId, going, now),
  );
  if (result.changed) {
    invalidate(tags.event(eventId), tags.userGoing(userId));
  }
  return { going: result.going, count: result.count, asOf: Date.now() };
}

/** Idempotent by (userId, clientId). */
export async function addComment(input: {
  eventId: number;
  userId: number;
  text: string;
  clientId: string;
}): Promise<CommentRecord> {
  const now = new Date().toISOString();
  const comment = await storageWrite(`comment event=${input.eventId} user=${input.userId}`, (db) =>
    insertComment(db, { ...input, now }),
  );
  invalidate(tags.comments(input.eventId));
  return comment;
}

/**
 * Organizer edit. Drops only `event:{id}`; id lists only when the date changed
 * (it affects sorting and date filters).
 */
export async function updateEvent(
  event: EventRecord,
  organizerId: number,
  patch: EventEditable,
): Promise<UpdateEventResult> {
  const now = new Date().toISOString();
  const result = await storageWrite(`event.update id=${event.id}`, (db) =>
    updateEventFields(db, event.id, organizerId, patch, now),
  );
  if (result === "updated") {
    if (patch.startsAt !== event.startsAt) invalidate(tags.event(event.id), tags.eventIds);
    else invalidate(tags.event(event.id));
  }
  return result;
}
