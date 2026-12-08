import { getEvent } from "@/lib/data/queries";
import { formatInstant, parseEventId } from "@/lib/format";
import { PRIVATE_NO_STORE } from "@/lib/http";
import { getAvailableSeats } from "@/lib/tickets/service";

/**
 * Tiny HTML fragment for the <noscript><iframe> on the event page: without
 * JavaScript, streamed Suspense content can't be swapped in, so the iframe
 * loads the fresh number independently, never delaying the main document.
 */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const eventId = parseEventId((await params).id);
  const event = eventId === null ? null : await getEvent(eventId);
  const body = event
    ? await getAvailableSeats(event.id, event.capacity).then(
        (s) =>
          `<strong>${s.available}</strong> из ${s.capacity} <small>(проверено ${formatInstant(s.checkedAt)})</small>`,
      )
    : "—";
  const html = `<!doctype html><html lang="ru"><head><meta charset="utf-8"><meta name="robots" content="noindex">
<style>body{margin:0;font:15px/1.4 system-ui,sans-serif;color:#111}small{color:#666}</style></head>
<body>Свободных мест: ${body}</body></html>`;
  return new Response(html, {
    headers: { "content-type": "text/html; charset=utf-8", "Cache-Control": PRIVATE_NO_STORE },
  });
}
