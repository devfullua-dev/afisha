import { getAvailableSeats } from "@/lib/tickets/service";
import { SeatsLive } from "./SeatsLive";

/**
 * Async server component rendered inside <Suspense>: the page shell (title,
 * description, comments…) is flushed immediately and this part streams in
 * ~2 s later. Never cached.
 */
export async function Seats({ eventId, capacity }: { eventId: number; capacity: number }) {
  const seats = await getAvailableSeats(eventId, capacity);
  return <SeatsLive eventId={eventId} initial={seats} renderId={`${eventId}-${seats.checkedAt}`} />;
}

export function SeatsFallback({ eventId }: { eventId: number }) {
  return (
    <span className="seats">
      <span className="js-only muted">Свободных мест: уточняем в кассе…</span>
      <noscript>
        <iframe
          src={`/events/${eventId}/seats`}
          title="Свободные места"
          className="seats-frame"
          loading="eager"
        />
      </noscript>
    </span>
  );
}
