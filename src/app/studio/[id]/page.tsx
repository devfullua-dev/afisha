import type { Metadata } from "next";
import Link from "next/link";
import { EventEditForm } from "@/components/EventEditForm";
import { enforceStudioEvent, requireOrganizer } from "@/lib/auth/session";
import { getEvent } from "@/lib/data/queries";
import { ALL_COVERS } from "@/lib/db/seed-data";
import { parseEventId } from "@/lib/format";
import { formValuesFromEvent } from "@/lib/studio";
import { saveEventAction } from "../actions";

export const metadata: Metadata = { title: "Редактирование события", robots: { index: false } };

export default async function StudioEventPage({ params }: { params: Promise<{ id: string }> }) {
  const rawId = (await params).id;
  const user = await requireOrganizer(`/studio/${rawId}`);
  const id = parseEventId(rawId);
  const event = enforceStudioEvent(user, id === null ? null : await getEvent(id), `/studio/${rawId}`);

  return (
    <>
      <p>
        <Link href="/studio">← Мои события</Link>
      </p>
      <h1>Редактирование</h1>
      <EventEditForm
        eventId={event.id}
        initial={formValuesFromEvent(event)}
        covers={ALL_COVERS}
        action={saveEventAction.bind(null, event.id)}
      />
    </>
  );
}
