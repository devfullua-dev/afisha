import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Comments } from "@/components/Comments";
import { GoingButton } from "@/components/GoingButton";
import { Seats, SeatsFallback } from "@/components/Seats";
import { getSessionUser } from "@/lib/auth/session";
import { getComments, getEvent, getRefs, getUserGoing } from "@/lib/data/queries";
import { formatPrice, formatStartsAt, parseEventId } from "@/lib/format";
import type { SearchParams } from "@/lib/filters";
import { goingErrorEventId } from "@/lib/going/messages";
import { toPublicComment } from "@/lib/http";

type Props = { params: Promise<{ id: string }>; searchParams: Promise<SearchParams> };

async function loadEvent(rawId: string) {
  const id = parseEventId(rawId);
  return id === null ? null : getEvent(id);
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const event = await loadEvent((await params).id);
  if (!event) return { title: "Подію не знайдено" };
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
export default async function EventPage({ params, searchParams }: Props) {
  const id = parseEventId((await params).id);
  if (id === null) notFound(); // not even a number: nothing to read

  // No waterfall: every independent read starts right away. The user's marks
  // depend only on the session, not on the event, so they chain off the session.
  const userPromise = getSessionUser();
  const goingPromise = userPromise.then((u) => (u ? getUserGoing(u.id) : null));
  const [event, comments, refs, user, going, query] = await Promise.all([
    getEvent(id),
    getComments(id),
    getRefs(),
    userPromise,
    goingPromise,
    searchParams,
  ]);
  if (!event) notFound();
  const goingFailed = goingErrorEventId(query) === event.id;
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
        <dt>Коли</dt>
        <dd>
          <time dateTime={event.startsAt}>{formatStartsAt(event.startsAt)}</time>
        </dd>
        <dt>Де</dt>
        <dd>
          {event.venue}, {city?.name}
        </dd>
        <dt>Ціна</dt>
        <dd data-testid="price">{formatPrice(event.price)}</dd>
        <dt>Організатор</dt>
        <dd>{organizer?.name}</dd>
        <dt>Місця</dt>
        <dd>
          <Suspense fallback={<SeatsFallback eventId={event.id} />}>
            <Seats eventId={event.id} capacity={event.capacity} />
          </Suspense>{" "}
          <span className="muted">(місткість {event.capacity})</span>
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
        failed={goingFailed}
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
