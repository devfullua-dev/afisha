import type { Metadata } from "next";
import Link from "next/link";
import { requireOrganizer } from "@/lib/auth/session";
import { getEvents, getOrganizerEventIds, getRefs } from "@/lib/data/queries";
import { formatPrice, formatStartsAt } from "@/lib/format";

export const metadata: Metadata = { title: "Кабинет организатора", robots: { index: false } };

export default async function StudioPage() {
  const user = await requireOrganizer("/studio");
  const [refs, ids] = await Promise.all([getRefs(), getOrganizerEventIds(user.id)]);
  const events = await getEvents(ids);

  return (
    <>
      <h1>Кабинет организатора</h1>
      <p className="muted">
        {user.name} · ваших событий: {events.length}
      </p>
      <table className="studio-table" data-testid="studio-events">
        <thead>
          <tr>
            <th>Событие</th>
            <th>Когда</th>
            <th>Город</th>
            <th>Цена</th>
            <th>Пойдут</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {events.map((e) => (
            <tr key={e.id} data-event-id={e.id}>
              <td>
                <Link href={`/events/${e.id}`}>{e.title}</Link>
              </td>
              <td>{formatStartsAt(e.startsAt)}</td>
              <td>{refs.cities.find((c) => c.id === e.cityId)?.name}</td>
              <td>{formatPrice(e.price)}</td>
              <td>{e.goingCount}</td>
              <td>
                <Link href={`/studio/${e.id}`} className="btn btn-small">
                  Редактировать
                </Link>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}
