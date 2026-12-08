import { getEvent } from "@/lib/data/queries";
import { parseEventId } from "@/lib/format";
import { json } from "@/lib/http";
import { getAvailableSeats } from "@/lib/tickets/service";

/** Always asks the ticket service — free seats are never cached. */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const eventId = parseEventId((await params).id);
  const event = eventId === null ? null : await getEvent(eventId);
  if (!event) return json({ error: "Not found" }, 404);
  return json(await getAvailableSeats(event.id, event.capacity));
}
