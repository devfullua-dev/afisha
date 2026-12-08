"use client";

import { useEffect, useState } from "react";
import { formatInstant } from "@/lib/format";

interface SeatsInfo {
  eventId: number;
  available: number;
  capacity: number;
  checkedAt: string;
}

/** Renders already shown in this tab (a second mount = router-cache restore on back/forward). */
const seenRenders = new Set<string>();
const REFRESH_MS = 15_000;

function isSeats(v: unknown): v is SeatsInfo {
  return typeof v === "object" && v !== null && "available" in v && typeof v.available === "number";
}

/**
 * Shows the server-streamed number and keeps it fresh: re-fetches if the
 * markup came from the client router cache (stale), and every 15 s while visible.
 */
export function SeatsLive({ eventId, initial, renderId }: { eventId: number; initial: SeatsInfo; renderId: string }) {
  const [seats, setSeats] = useState(initial);
  const [refreshing, setRefreshing] = useState(false);
  /** True while the shown number may be outdated — then it is hidden, never displayed. */
  const [stale, setStale] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const refresh = async () => {
      setRefreshing(true);
      try {
        const res = await fetch(`/api/events/${eventId}/seats`, { cache: "no-store" });
        const body: unknown = await res.json();
        if (!cancelled && res.ok && isSeats(body)) {
          setSeats(body);
          setStale(false);
        }
      } catch {
        /* keep the last value; next tick retries */
      } finally {
        if (!cancelled) setRefreshing(false);
      }
    };
    if (seenRenders.has(renderId)) {
      setStale(true);
      void refresh();
    }
    seenRenders.add(renderId);
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") void refresh();
    }, REFRESH_MS);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [eventId, renderId]);

  return (
    <span className="seats" data-testid="seats">
      Свободных мест: <strong>{stale ? "…" : seats.available}</strong> из{" "}
      {seats.capacity}{" "}
      <small className="muted">
        {refreshing ? "обновляем…" : `проверено ${formatInstant(seats.checkedAt)}`}
      </small>
    </span>
  );
}
