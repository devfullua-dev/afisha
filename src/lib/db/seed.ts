import type Database from "better-sqlite3";
import {
  CATEGORIES,
  CITIES,
  COMMENT_SAMPLES,
  COVER_VARIANTS,
  DESCRIPTION_PARTS,
  TITLES,
  USERS,
  VENUES,
  coverPath,
} from "./seed-data";

export const SEED_EVENTS = 200;

/** Deterministic PRNG (mulberry32) so every seed produces the same catalogue. */
function createRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pick<T>(random: () => number, items: readonly T[]): T {
  const item = items[Math.floor(random() * items.length)];
  if (item === undefined) throw new Error("pick() from empty list");
  return item;
}

/** Today's date in Kyiv as YYYY-MM-DD. */
export function todayInKyiv(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Kyiv",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

function addDays(isoDate: string, days: number): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  const date = new Date(Date.UTC(y ?? 1970, (m ?? 1) - 1, (d ?? 1) + days));
  return date.toISOString().slice(0, 10);
}

export function isSeeded(db: Database.Database): boolean {
  const row = db.prepare("SELECT COUNT(*) AS n FROM events").get() as { n: number };
  return row.n > 0;
}

/**
 * Fills an empty database. Runs synchronously and WITHOUT the artificial
 * storage delays — this is provisioning, not application traffic.
 */
export function seedDatabase(db: Database.Database, now: Date = new Date()): string {
  const random = createRandom(20261207);
  const today = todayInKyiv(now);
  const nowIso = now.toISOString();

  const insertCity = db.prepare("INSERT INTO cities (id, slug, name) VALUES (?, ?, ?)");
  const insertCategory = db.prepare("INSERT INTO categories (id, slug, name) VALUES (?, ?, ?)");
  const insertUser = db.prepare("INSERT INTO users (id, name, role) VALUES (?, ?, ?)");
  const insertEvent = db.prepare(`
    INSERT INTO events (id, title, description, cover, city_id, category_id, starts_at, venue,
                        price, organizer_id, capacity, going_count, updated_at)
    VALUES (@id, @title, @description, @cover, @cityId, @categoryId, @startsAt, @venue,
            @price, @organizerId, @capacity, 0, @updatedAt)`);
  const insertAttendance = db.prepare(
    "INSERT OR IGNORE INTO attendances (user_id, event_id, created_at) VALUES (?, ?, ?)",
  );
  const insertComment = db.prepare(
    "INSERT INTO comments (event_id, user_id, text, client_id, created_at) VALUES (?, ?, ?, ?, ?)",
  );

  let attendances = 0;
  let comments = 0;

  db.transaction(() => {
    for (const c of CITIES) insertCity.run(c.id, c.slug, c.name);
    for (const c of CATEGORIES) insertCategory.run(c.id, c.slug, c.name);
    for (const u of USERS) insertUser.run(u.id, u.name, u.role);

    const organizers = USERS.filter((u) => u.role === "organizer");
    const regulars = USERS.filter((u) => u.role === "user");

    for (let id = 1; id <= SEED_EVENTS; id += 1) {
      const city = pick(random, CITIES);
      const category = pick(random, CATEGORIES);
      const baseTitle = pick(random, TITLES[category.slug]);
      const venue = pick(random, VENUES[city.slug]);
      const day = addDays(today, Math.floor(random() * 127) - 7); // a week ago … ~4 months ahead
      const hour = 10 + Math.floor(random() * 12);
      const minute = random() < 0.5 ? "00" : "30";
      const description = [
        `«${baseTitle}» — ${category.name.toLowerCase()} в городе ${city.name}, площадка «${venue.replace(/[«»]/g, "")}».`,
        pick(random, DESCRIPTION_PARTS),
        pick(random, DESCRIPTION_PARTS),
        pick(random, DESCRIPTION_PARTS),
      ].join(" ");
      const priceRoll = random();
      const price = priceRoll < 0.15 ? 0 : Math.round((150 + random() * 1350) / 50) * 50;

      insertEvent.run({
        id,
        title: `${baseTitle} #${id}`,
        description,
        cover: coverPath(category.slug, 1 + Math.floor(random() * COVER_VARIANTS)),
        cityId: city.id,
        categoryId: category.id,
        startsAt: `${day}T${String(hour).padStart(2, "0")}:${minute}`,
        venue,
        price,
        organizerId: pick(random, organizers).id,
        capacity: 30 + Math.floor(random() * 47) * 10,
        updatedAt: nowIso,
      });

      for (const user of regulars) {
        if (random() < 0.08) {
          attendances += insertAttendance.run(user.id, id, nowIso).changes;
        }
      }
      if (random() < 0.3) {
        const n = 1 + Math.floor(random() * 3);
        for (let k = 0; k < n; k += 1) {
          insertComment.run(id, pick(random, regulars).id, pick(random, COMMENT_SAMPLES), `seed-${id}-${k}`, nowIso);
          comments += 1;
        }
      }
    }

    db.exec(
      "UPDATE events SET going_count = (SELECT COUNT(*) FROM attendances a WHERE a.event_id = events.id)",
    );
  })();

  return `${CITIES.length} cities, ${CATEGORIES.length} categories, ${USERS.length} users, ${SEED_EVENTS} events, ${attendances} attendances, ${comments} comments`;
}

/** Wipes all data (used by `pnpm seed`). */
export function resetDatabase(db: Database.Database): void {
  db.exec(`
    DELETE FROM comments; DELETE FROM attendances; DELETE FROM events;
    DELETE FROM users; DELETE FROM categories; DELETE FROM cities;`);
}
