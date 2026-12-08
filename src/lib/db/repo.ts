/**
 * Plain synchronous SQL. No delays, no caching, no logging — the slow-storage
 * wrappers (lib/storage.ts) and the cache layer (lib/data/*) sit on top.
 */
import type Database from "better-sqlite3";
import type {
  Category,
  City,
  CommentRecord,
  EventEditable,
  EventFilters,
  EventRecord,
  User,
} from "@/lib/types";
import { PAGE_SIZE } from "@/lib/config";

type DB = Database.Database;

interface EventRow {
  id: number;
  title: string;
  description: string;
  cover: string;
  city_id: number;
  category_id: number;
  starts_at: string;
  venue: string;
  price: number;
  organizer_id: number;
  capacity: number;
  going_count: number;
  updated_at: string;
}

function toEvent(row: EventRow, fetchedAt: number): EventRecord {
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    cover: row.cover,
    cityId: row.city_id,
    categoryId: row.category_id,
    startsAt: row.starts_at,
    venue: row.venue,
    price: row.price,
    organizerId: row.organizer_id,
    capacity: row.capacity,
    goingCount: row.going_count,
    updatedAt: row.updated_at,
    fetchedAt,
  };
}

export interface Refs {
  cities: City[];
  categories: Category[];
  users: User[];
}

export function selectRefs(db: DB): Refs {
  return {
    cities: db.prepare("SELECT id, slug, name FROM cities ORDER BY id").all() as City[],
    categories: db.prepare("SELECT id, slug, name FROM categories ORDER BY id").all() as Category[],
    users: db.prepare("SELECT id, name, role FROM users ORDER BY id").all() as User[],
  };
}

export interface EventIdPage {
  ids: number[];
  total: number;
}

/** One page of event ids for the given (already normalized) filters. */
export function selectEventIds(db: DB, filters: EventFilters): EventIdPage {
  const where: string[] = [];
  const params: Record<string, string | number> = {};
  if (filters.city) {
    where.push("city_id = (SELECT id FROM cities WHERE slug = @city)");
    params.city = filters.city;
  }
  if (filters.category) {
    where.push("category_id = (SELECT id FROM categories WHERE slug = @category)");
    params.category = filters.category;
  }
  if (filters.from) {
    where.push("starts_at >= @from");
    params.from = filters.from; // 'YYYY-MM-DD' sorts before 'YYYY-MM-DDTHH:mm'
  }
  if (filters.to) {
    where.push("starts_at < @toExclusive");
    params.toExclusive = `${filters.to}T99`; // whole "to" day inclusive
  }
  const whereSql = where.length > 0 ? `WHERE ${where.join(" AND ")}` : "";
  const order = filters.sort === "desc" ? "DESC" : "ASC";
  const total = (db.prepare(`SELECT COUNT(*) AS n FROM events ${whereSql}`).get(params) as { n: number }).n;
  const rows = db
    .prepare(`SELECT id FROM events ${whereSql} ORDER BY starts_at ${order}, id ${order} LIMIT @limit OFFSET @offset`)
    .all({ ...params, limit: PAGE_SIZE, offset: (filters.page - 1) * PAGE_SIZE }) as { id: number }[];
  return { ids: rows.map((r) => r.id), total };
}

export function selectEventsByIds(db: DB, ids: readonly number[]): EventRecord[] {
  if (ids.length === 0) return [];
  const fetchedAt = Date.now();
  const rows = db
    .prepare(`SELECT * FROM events WHERE id IN (${ids.map(() => "?").join(",")})`)
    .all(...ids) as EventRow[];
  return rows.map((row) => toEvent(row, fetchedAt));
}

export function selectEventIdsByOrganizer(db: DB, organizerId: number): number[] {
  const rows = db
    .prepare("SELECT id FROM events WHERE organizer_id = ? ORDER BY starts_at ASC, id ASC")
    .all(organizerId) as { id: number }[];
  return rows.map((r) => r.id);
}

export function selectGoingEventIds(db: DB, userId: number): number[] {
  const rows = db
    .prepare(
      `SELECT a.event_id AS id FROM attendances a JOIN events e ON e.id = a.event_id
       WHERE a.user_id = ? ORDER BY e.starts_at ASC, e.id ASC`,
    )
    .all(userId) as { id: number }[];
  return rows.map((r) => r.id);
}

export interface SetGoingResult {
  going: boolean;
  count: number;
  changed: boolean;
}

/**
 * Idempotent "set" (not "toggle"): the client sends the state it wants.
 * Repeating the same request never double-counts, and the counter is derived
 * from the number of affected rows, so it can never go below zero.
 * Must be called inside a transaction (storageWrite does that).
 */
export function upsertGoing(db: DB, userId: number, eventId: number, going: boolean, now: string): SetGoingResult {
  let changed = false;
  if (going) {
    const res = db
      .prepare("INSERT OR IGNORE INTO attendances (user_id, event_id, created_at) VALUES (?, ?, ?)")
      .run(userId, eventId, now);
    if (res.changes > 0) {
      db.prepare("UPDATE events SET going_count = going_count + 1 WHERE id = ?").run(eventId);
      changed = true;
    }
  } else {
    const res = db.prepare("DELETE FROM attendances WHERE user_id = ? AND event_id = ?").run(userId, eventId);
    if (res.changes > 0) {
      db.prepare("UPDATE events SET going_count = MAX(going_count - 1, 0) WHERE id = ?").run(eventId);
      changed = true;
    }
  }
  const row = db.prepare("SELECT going_count AS count FROM events WHERE id = ?").get(eventId) as
    | { count: number }
    | undefined;
  return { going, count: row?.count ?? 0, changed };
}

interface CommentRow {
  id: number;
  event_id: number;
  user_id: number;
  author_name: string;
  text: string;
  client_id: string;
  created_at: string;
}

function toComment(row: CommentRow): CommentRecord {
  return {
    id: row.id,
    eventId: row.event_id,
    userId: row.user_id,
    authorName: row.author_name,
    text: row.text,
    clientId: row.client_id,
    createdAt: row.created_at,
  };
}

const COMMENT_SELECT = `
  SELECT c.id, c.event_id, c.user_id, u.name AS author_name, c.text, c.client_id, c.created_at
  FROM comments c JOIN users u ON u.id = c.user_id`;

export function selectComments(db: DB, eventId: number): CommentRecord[] {
  const rows = db.prepare(`${COMMENT_SELECT} WHERE c.event_id = ? ORDER BY c.id ASC`).all(eventId) as CommentRow[];
  return rows.map(toComment);
}

/** Idempotent by clientId: a retried request returns the already stored comment. */
export function insertComment(
  db: DB,
  input: { eventId: number; userId: number; text: string; clientId: string; now: string },
): CommentRecord {
  db.prepare(
    `INSERT INTO comments (event_id, user_id, text, client_id, created_at) VALUES (?, ?, ?, ?, ?)
     ON CONFLICT (user_id, client_id) DO NOTHING`,
  ).run(input.eventId, input.userId, input.text, input.clientId, input.now);
  const row = db
    .prepare(`${COMMENT_SELECT} WHERE c.user_id = ? AND c.client_id = ?`)
    .get(input.userId, input.clientId) as CommentRow;
  return toComment(row);
}

export type UpdateEventResult = "updated" | "not-owner" | "duplicate-title";

/**
 * Ownership and title-uniqueness are checked inside the same write transaction
 * (no separate read of other events), then the row is updated.
 */
export function updateEventFields(
  db: DB,
  eventId: number,
  organizerId: number,
  patch: EventEditable,
  now: string,
): UpdateEventResult {
  const duplicate = db
    .prepare("SELECT 1 FROM events WHERE organizer_id = ? AND id <> ? AND title = ? COLLATE NOCASE LIMIT 1")
    .get(organizerId, eventId, patch.title);
  if (duplicate) return "duplicate-title";
  const res = db
    .prepare(
      `UPDATE events SET title = @title, description = @description, price = @price,
         starts_at = @startsAt, cover = @cover, updated_at = @now
       WHERE id = @id AND organizer_id = @organizerId`,
    )
    .run({ ...patch, now, id: eventId, organizerId });
  return res.changes > 0 ? "updated" : "not-owner";
}
