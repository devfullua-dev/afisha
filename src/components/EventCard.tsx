import Link from "next/link";
import type { Category, City, EventRecord, User } from "@/lib/types";
import { formatPrice, formatStartsAt } from "@/lib/format";
import { GoingButton } from "./GoingButton";

interface Props {
  event: EventRecord;
  city: City | undefined;
  category: Category | undefined;
  user: User | null;
  going: boolean;
  goingAsOf: number;
  returnTo: string;
  /** The no-JS "Піду" post for this card just failed. */
  goingFailed?: boolean;
}

export function EventCard({ event, city, category, user, going, goingAsOf, returnTo, goingFailed = false }: Props) {
  return (
    <article className="card" data-testid="event-card" data-event-id={event.id}>
      <Link href={`/events/${event.id}`} className="card-cover">
        <img src={event.cover} alt="" width={400} height={225} loading="lazy" />
      </Link>
      <div className="card-body">
        <p className="card-meta">
          {category?.name} · {city?.name}
        </p>
        <h2 className="card-title">
          <Link href={`/events/${event.id}`}>{event.title}</Link>
        </h2>
        <p className="card-when">
          <time dateTime={event.startsAt}>{formatStartsAt(event.startsAt)}</time>
        </p>
        <p className="card-venue">{event.venue}</p>
        <div className="card-footer">
          <span className="price">{formatPrice(event.price)}</span>
          <GoingButton
            eventId={event.id}
            userId={user?.id ?? null}
            initial={{ going, count: event.goingCount, asOf: Math.min(event.fetchedAt, goingAsOf) }}
            returnTo={returnTo}
            failed={goingFailed}
          />
        </div>
      </div>
    </article>
  );
}
