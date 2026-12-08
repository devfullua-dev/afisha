import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Comments } from "@/components/Comments";
import { GoingButton } from "@/components/GoingButton";
import { Seats, SeatsFallback } from "@/components/Seats";
import { getSessionUser } from "@/lib/auth/session";
import { getComments, getEvent, getRefs, getUserGoing } from "@/lib/data/queries";
import { formatPrice, formatStartsAt, parseEventId } from "@/lib/format";
import { toPublicComment } from "@/lib/http";

type Props = { params: Promise<{ id: string }> };

async function loadEvent(rawId: string) {
  const id = parseEventId(rawId);
  return id === null ? null : getEvent(id);
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const event = await loadEvent((await params).id);
  if (!event) return { title: "Событие не найдено" };
  return {
    title: event.title,
    description: event.description.slice(0, 160),
    openGraph: { title: event.title, description: event.description.slice(0, 160), images: [event.cover] },
  };
}

/**
 * Everything except free seats comes from the data cache (invalidated by tag
 * on edits / marks / comments) and is in the first HTML flush. Seats come
 * from the 2-second ticket service inside <Suspense> and stream in later.
 */
export default async function EventPage({ params }: Props) {
  const event = await loadEvent((await params).id);
  if (!event) notFound();

  const [refs, user, comments] = await Promise.all([getRefs(), getSessionUser(), getComments(event.id)]);
  const going = user ? await getUserGoing(user.id) : null;
  const city = refs.cities.find((c) => c.id === event.cityId);
  const category = refs.categories.find((c) => c.id === event.categoryId);
  const organizer = refs.users.find((u) => u.id === event.organizerId);
  const path = `/events/${event.id}`;

  return (
    <article className="event" data-testid="event-page">
      <img className="event-cover" src={event.cover} alt="" width={800} height={450} />
      <p className="card-meta">
        {category?.name} · {city?.name}
      </p>
      <h1>{event.title}</h1>
      <dl className="event-facts">
        <dt>Когда</dt>
        <dd>
          <time dateTime={event.startsAt}>{formatStartsAt(event.startsAt)}</time>
        </dd>
        <dt>Где</dt>
        <dd>
          {event.venue}, {city?.name}
        </dd>
        <dt>Цена</dt>
        <dd data-testid="price">{formatPrice(event.price)}</dd>
        <dt>Организатор</dt>
        <dd>{organizer?.name}</dd>
        <dt>Места</dt>
        <dd>
          <Suspense fallback={<SeatsFallback eventId={event.id} />}>
            <Seats eventId={event.id} capacity={event.capacity} />
          </Suspense>{" "}
          <span className="muted">(вместимость {event.capacity})</span>
        </dd>
      </dl>
      <GoingButton
        eventId={event.id}
        userId={user?.id ?? null}
        initial={{
          going: going?.ids.includes(event.id) ?? false,
          count: event.goingCount,
          asOf: Math.min(event.fetchedAt, going?.fetchedAt ?? event.fetchedAt),
        }}
        returnTo={path}
        size="lg"
      />
      <div className="event-description" data-testid="description">
        {event.description.split("\n").map((p, i) => (
          <p key={i}>{p}</p>
        ))}
      </div>
      <Comments
        eventId={event.id}
        initial={comments.map((c) => toPublicComment(c, user?.id ?? null))}
        viewer={user ? { id: user.id, name: user.name } : null}
        loginHref={`/login?next=${encodeURIComponent(path)}`}
      />
    </article>
  );
}
