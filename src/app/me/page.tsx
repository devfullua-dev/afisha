import type { Metadata } from "next";
import Link from "next/link";
import { EventCard } from "@/components/EventCard";
import { requireUser } from "@/lib/auth/session";
import { getEvents, getRefs, getUserGoing } from "@/lib/data/queries";
import type { SearchParams } from "@/lib/filters";
import { goingErrorEventId } from "@/lib/going/messages";

export const metadata: Metadata = { title: "Мої події", robots: { index: false } };

/**
 * Private page: the user comes only from this request's signed cookie, data is
 * cached under that user's own tag, and the HTML is sent with
 * `Cache-Control: private, no-store` (middleware) — no shared caching anywhere.
 */
export default async function MePage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const user = await requireUser("/me");
  const failedGoingId = goingErrorEventId(await searchParams);
  const [refs, going] = await Promise.all([getRefs(), getUserGoing(user.id)]);
  const events = await getEvents(going.ids);

  return (
    <>
      <h1>Мої події</h1>
      <p className="muted" data-testid="me-owner">
        {user.name}: ви йдете на {events.length}
      </p>
      {events.length === 0 ? (
        <p className="empty">
          Поки порожньо. <Link href="/">Знайдіть щось на афіші</Link>.
        </p>
      ) : (
        <div className="grid" data-testid="my-events">
          {events.map((event) => (
            <EventCard
              key={event.id}
              event={event}
              city={refs.cities.find((c) => c.id === event.cityId)}
              category={refs.categories.find((c) => c.id === event.categoryId)}
              user={user}
              going
              goingAsOf={going.fetchedAt}
              returnTo="/me"
              goingFailed={event.id === failedGoingId}
            />
          ))}
        </div>
      )}
    </>
  );
}
