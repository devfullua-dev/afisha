import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { accessMe, accessStudio, accessStudioEvent, safeRedirectPath } from "@/lib/auth/policy";
import { createSessionToken, verifySessionToken } from "@/lib/auth/token";
import type { EventRecord, User } from "@/lib/types";
import { cleanupDatabase, cookieJar, useTempDatabase } from "./helpers";

const revalidated: string[] = [];
vi.mock("next/cache", () => ({
  unstable_cache: <T extends (...args: never[]) => unknown>(fn: T) => fn,
  revalidateTag: (tag: string) => revalidated.push(tag),
}));
vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) => (name === "afisha_session" && cookieJar.value ? { name, value: cookieJar.value } : undefined),
  }),
}));

const { getDb } = await import("@/lib/db/connection");
const { requireOrganizer, requireUser } = await import("@/lib/auth/session");
const { getUserGoing } = await import("@/lib/data/queries");
const { saveEventAction } = await import("@/app/studio/actions");
const goingRoute = await import("@/app/api/events/[id]/going/route");

const organizer: User = { id: 1, name: "Org", role: "organizer" };
const regular: User = { id: 4, name: "Аня", role: "user" };
const event = (organizerId: number) => ({ id: 1, organizerId }) as Pick<EventRecord, "id" | "organizerId"> as EventRecord;

function loginAs(userId: number | null) {
  cookieJar.value = userId === null ? undefined : createSessionToken(userId);
}

/** next/navigation's redirect()/forbidden()/notFound() throw errors tagged with a digest. */
async function interruptOf(promise: Promise<unknown>): Promise<string> {
  try {
    await promise;
    return "none";
  } catch (err) {
    const digest = (err as { digest?: string }).digest ?? "";
    if (digest.startsWith("NEXT_REDIRECT")) return `redirect:${digest.split(";")[2]}`;
    if (digest.includes(";403")) return "forbidden";
    if (digest.includes(";404")) return "not-found";
    throw err;
  }
}

let dir = "";
beforeAll(() => {
  dir = useTempDatabase().dir;
});
afterAll(() => cleanupDatabase(dir));
beforeEach(() => {
  process.env.FAIL_RATE = "0";
  revalidated.length = 0;
  loginAs(null);
});

describe("access policy (pure)", () => {
  it("/me: only signed-in users", () => {
    expect(accessMe(null)).toBe("login");
    expect(accessMe(regular)).toBe("allow");
    expect(accessMe(organizer)).toBe("allow");
  });

  it("/studio: only organizers", () => {
    expect(accessStudio(null)).toBe("login");
    expect(accessStudio(regular)).toBe("forbidden");
    expect(accessStudio(organizer)).toBe("allow");
  });

  it("/studio/[id]: only the event's own organizer; foreign events look like 404", () => {
    expect(accessStudioEvent(organizer, event(1))).toBe("allow");
    expect(accessStudioEvent(organizer, event(2))).toBe("not-found");
    expect(accessStudioEvent(organizer, null)).toBe("not-found");
    expect(accessStudioEvent(regular, event(4))).toBe("forbidden");
    expect(accessStudioEvent(null, event(1))).toBe("login");
  });

  it("post-login redirect accepts only local paths", () => {
    expect(safeRedirectPath("/me")).toBe("/me");
    expect(safeRedirectPath("//evil.com")).toBe("/");
    expect(safeRedirectPath("https://evil.com")).toBe("/");
    expect(safeRedirectPath(null)).toBe("/");
  });
});

describe("session token", () => {
  it("round-trips and rejects tampering / expiry", () => {
    const token = createSessionToken(7);
    expect(verifySessionToken(token)).toBe(7);
    const [, issued, mac] = token.split(".");
    expect(verifySessionToken(`8.${issued}.${mac}`)).toBeNull(); // user id swapped
    expect(verifySessionToken(`${token}x`)).toBeNull();
    expect(verifySessionToken("7")).toBeNull();
    expect(verifySessionToken(createSessionToken(7, Date.now() - 31 * 24 * 3600 * 1000))).toBeNull();
  });
});

describe("guards used by /me and /studio pages", () => {
  it("anonymous → redirect to login with return path", async () => {
    expect(await interruptOf(requireUser("/me"))).toBe("redirect:/login?next=%2Fme");
    expect(await interruptOf(requireOrganizer("/studio"))).toBe("redirect:/login?next=%2Fstudio");
  });

  it("regular user: /me allowed, /studio → 403", async () => {
    loginAs(4);
    await expect(requireUser("/me")).resolves.toMatchObject({ id: 4 });
    expect(await interruptOf(requireOrganizer("/studio"))).toBe("forbidden");
  });

  it("forged cookie is treated as anonymous", async () => {
    cookieJar.value = "1.1700000000.forged";
    expect(await interruptOf(requireOrganizer("/studio"))).toBe("redirect:/login?next=%2Fstudio");
  });

  it("organizer passes", async () => {
    loginAs(1);
    await expect(requireOrganizer("/studio")).resolves.toMatchObject({ id: 1, role: "organizer" });
  });
});

describe("user isolation", () => {
  const post = (eventId: number, going: boolean) =>
    goingRoute.POST(
      new Request(`http://test/api/events/${eventId}/going`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ going }),
      }),
      { params: Promise.resolve({ id: String(eventId) }) },
    );

  it("marks are written for the cookie's user only; A's list never contains B's marks", async () => {
    getDb().prepare("DELETE FROM attendances WHERE user_id IN (5, 6)").run();
    loginAs(5);
    expect((await post(20, true)).status).toBe(200);
    loginAs(6);
    expect((await post(21, true)).status).toBe(200);

    expect((await getUserGoing(5)).ids).toEqual([20]);
    expect((await getUserGoing(6)).ids).toEqual([21]);
    expect(revalidated).toEqual(expect.arrayContaining(["user:5:going", "user:6:going"]));
  });

  describe("no-JS form posts", () => {
    const postForm = async (id: string, fields: Record<string, string>) => {
      const fd = new FormData();
      for (const [k, v] of Object.entries(fields)) fd.set(k, v);
      const res = await goingRoute.POST(new Request(`http://test/api/events/${id}/going`, { method: "POST", body: fd }), {
        params: Promise.resolve({ id }),
      });
      const location = new URL(res.headers.get("location") ?? "http://test/none");
      return { status: res.status, path: location.pathname, query: location.searchParams };
    };
    const marks = (userId: number, eventId: number) =>
      getDb().prepare("SELECT going_count AS c, (SELECT COUNT(*) FROM attendances WHERE user_id = ? AND event_id = ?) AS mine FROM events WHERE id = ?").get(userId, eventId, eventId);

    it("FAIL_RATE=1: 303 back with ?goingError=<id>, filters and page kept, DB unchanged", async () => {
      loginAs(5);
      process.env.FAIL_RATE = "1";
      const before = marks(5, 23);
      const res = await postForm("23", { going: "true", returnTo: "/?city=lviv&page=2" });
      expect(res.status).toBe(303);
      expect(res.path).toBe("/");
      expect(res.query.get("city")).toBe("lviv");
      expect(res.query.get("page")).toBe("2");
      expect(res.query.get("goingError")).toBe("23");
      expect(marks(5, 23)).toEqual(before);
    });

    it("malformed request (no `going` value) → 303 back with ?goingError=<id>", async () => {
      loginAs(5);
      const res = await postForm("24", { returnTo: "/events/24" });
      expect(res.status).toBe(303);
      expect(res.path).toBe("/events/24");
      expect(res.query.get("goingError")).toBe("24");
    });

    it("the marker does not stick: a later successful post drops it from returnTo", async () => {
      loginAs(5);
      getDb().prepare("DELETE FROM attendances WHERE user_id = 5 AND event_id = 25").run();
      const res = await postForm("25", { going: "true", returnTo: "/?city=lviv&goingError=25" });
      expect(res.status).toBe(303);
      expect(res.query.get("city")).toBe("lviv");
      expect(res.query.has("goingError")).toBe(false);
      expect(marks(5, 25)).toMatchObject({ mine: 1 });
    });
  });

  it("anonymous request is rejected with 401 and writes nothing", async () => {
    const before = getDb().prepare("SELECT COUNT(*) AS n FROM attendances").get();
    const res = await post(22, true);
    expect(res.status).toBe(401);
    expect(res.headers.get("cache-control")).toContain("no-store");
    expect(getDb().prepare("SELECT COUNT(*) AS n FROM attendances").get()).toEqual(before);
  });
});

describe("studio server action", () => {
  const ownEventId = () =>
    (getDb().prepare("SELECT id FROM events WHERE organizer_id = 1 ORDER BY id LIMIT 1").get() as { id: number }).id;
  const foreignEventId = () =>
    (getDb().prepare("SELECT id FROM events WHERE organizer_id = 2 ORDER BY id LIMIT 1").get() as { id: number }).id;
  const idle = {
    status: "idle" as const,
    values: { title: "", description: "", price: "", startsAt: "", cover: "" },
    fieldErrors: {},
    formError: null,
    savedAt: null,
  };
  const form = (id: number, patch: Record<string, string> = {}) => {
    const row = getDb().prepare("SELECT * FROM events WHERE id = ?").get(id) as Record<string, string | number>;
    const fd = new FormData();
    const values = {
      title: String(row.title),
      description: String(row.description),
      price: String(row.price),
      startsAt: String(row.starts_at),
      cover: String(row.cover),
      ...patch,
    };
    for (const [k, v] of Object.entries(values)) fd.set(k, v);
    return fd;
  };

  it("regular user cannot save", async () => {
    loginAs(4);
    const id = ownEventId();
    const res = await saveEventAction(id, idle, form(id, { price: "1" }));
    expect(res.status).toBe("error");
    expect(res.formError).toMatch(/доступ/i);
  });

  it("organizer cannot save someone else's event", async () => {
    loginAs(1);
    const id = foreignEventId();
    const res = await saveEventAction(id, idle, form(id, { price: "1" }));
    expect(res.formError).toMatch(/доступ/i);
  });

  it("server validation errors come back per field", async () => {
    loginAs(1);
    const id = ownEventId();
    const res = await saveEventAction(id, idle, form(id, { title: "x", price: "-5" }));
    expect(res.fieldErrors.title).toBeTruthy();
    expect(res.fieldErrors.price).toBeTruthy();
    expect(res.values.title).toBe("x"); // typed text is preserved
  });

  it("empty price and an impossible date are rejected on the server, nothing is written", async () => {
    loginAs(1);
    const id = ownEventId();
    const before = getDb().prepare("SELECT price, starts_at FROM events WHERE id = ?").get(id);
    const res = await saveEventAction(id, idle, form(id, { price: "", startsAt: "2025-02-30T19:00" }));
    expect(res.status).toBe("error");
    expect(res.fieldErrors.price).toMatch(/Вкажіть ціну/);
    expect(res.fieldErrors.startsAt).toMatch(/не існує/);
    expect(res.values.price).toBe(""); // what was typed is kept
    expect(getDb().prepare("SELECT price, starts_at FROM events WHERE id = ?").get(id)).toEqual(before);
  });

  it("duplicate title (server-only rule) is reported on the title field", async () => {
    loginAs(1);
    const [a, b] = getDb().prepare("SELECT id, title FROM events WHERE organizer_id = 1 ORDER BY id LIMIT 2").all() as {
      id: number;
      title: string;
    }[];
    if (!a || !b) throw new Error("seed has too few events");
    const res = await saveEventAction(a.id, idle, form(a.id, { title: b.title }));
    expect(res.fieldErrors.title).toMatch(/вже є/);
  });

  it("saving invalidates only that event (id lists only when the date changes)", async () => {
    loginAs(1);
    const id = ownEventId();
    const res = await saveEventAction(id, idle, form(id, { price: "777" }));
    expect(res.status).toBe("saved");
    expect(revalidated).toEqual([`event:${id}`]);

    revalidated.length = 0;
    await saveEventAction(id, idle, form(id, { startsAt: "2030-01-01T19:00" }));
    expect(revalidated).toEqual([`event:${id}`, "events:ids"]);
  });

  it("FAIL_RATE failure keeps the data unchanged and reports a form error", async () => {
    loginAs(1);
    process.env.FAIL_RATE = "1";
    const id = ownEventId();
    const before = getDb().prepare("SELECT price FROM events WHERE id = ?").get(id);
    const res = await saveEventAction(id, idle, form(id, { price: "999" }));
    expect(res.status).toBe("error");
    expect(res.formError).toMatch(/збій/i);
    expect(getDb().prepare("SELECT price FROM events WHERE id = ?").get(id)).toEqual(before);
    expect(revalidated).toEqual([]);
  });
});
