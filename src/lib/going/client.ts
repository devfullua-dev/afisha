"use client";

import type { GoingState } from "@/lib/types";
import { DEFAULT_ERROR, GoingController, GoingSendError } from "./controller";

/** POST /api/events/:id/going with the desired state. */
export async function sendGoing(eventId: number, going: boolean): Promise<GoingState> {
  let res: Response;
  try {
    res = await fetch(`/api/events/${eventId}/going`, {
      method: "POST",
      headers: { "content-type": "application/json", accept: "application/json" },
      body: JSON.stringify({ going }),
      cache: "no-store",
    });
  } catch {
    throw new GoingSendError("Немає зв'язку з сервером. Позначку не збережено.");
  }
  if (res.status === 401) throw new GoingSendError("Увійдіть, щоб відмічати події.", "unauthorized");
  const body: unknown = await res.json().catch(() => null);
  if (!res.ok || !isGoingState(body)) {
    const message =
      body && typeof body === "object" && "error" in body && typeof body.error === "string" ? body.error : DEFAULT_ERROR;
    throw new GoingSendError(message);
  }
  return body;
}

function isGoingState(v: unknown): v is GoingState {
  return (
    typeof v === "object" &&
    v !== null &&
    "going" in v &&
    typeof v.going === "boolean" &&
    "count" in v &&
    typeof v.count === "number" &&
    "asOf" in v &&
    typeof v.asOf === "number"
  );
}

/**
 * One controller per event for the whole browser tab, shared by the afisha
 * card and the event page — a mark made on one page is immediately visible on
 * the other (including back/forward from the router cache), and both use the
 * same request queue. Scoped to the user: switching users drops everything.
 */
const registry: { userId: number | null; controllers: Map<number, GoingController> } = {
  userId: null,
  controllers: new Map(),
};

export function getGoingController(userId: number, eventId: number, initial: GoingState): GoingController {
  if (registry.userId !== userId) {
    registry.userId = userId;
    registry.controllers = new Map();
  }
  let controller = registry.controllers.get(eventId);
  if (!controller) {
    controller = new GoingController(
      initial,
      (going) => sendGoing(eventId, going),
      () => window.location.assign(`/login?next=${encodeURIComponent(window.location.pathname)}`),
    );
    registry.controllers.set(eventId, controller);
  }
  return controller;
}
