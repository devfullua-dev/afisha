import type { EventRecord, User } from "@/lib/types";

/** Pure access rules — used by pages, route handlers and server actions, and unit-tested. */
export type Access = "allow" | "login" | "forbidden" | "not-found";

export function accessMe(user: User | null): Access {
  return user ? "allow" : "login";
}

export function accessStudio(user: User | null): Access {
  if (!user) return "login";
  return user.role === "organizer" ? "allow" : "forbidden";
}

/** Someone else's event is reported as "not found" so ids of foreign events are not confirmed. */
export function accessStudioEvent(user: User | null, event: EventRecord | null): Access {
  const base = accessStudio(user);
  if (base !== "allow") return base;
  if (!event || !user || event.organizerId !== user.id) return "not-found";
  return "allow";
}

/** Only same-origin relative paths are accepted as post-login redirect targets. */
export function safeRedirectPath(value: unknown, fallback = "/"): string {
  if (typeof value !== "string") return fallback;
  if (!value.startsWith("/") || value.startsWith("//") || value.startsWith("/\\")) return fallback;
  return value.length > 500 ? fallback : value;
}
