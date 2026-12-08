import type { Metadata } from "next";
import { EventCard } from "@/components/EventCard";
import { Filters } from "@/components/Filters";
import { Pagination } from "@/components/Pagination";
import { getSessionUser } from "@/lib/auth/session";
import { PAGE_SIZE } from "@/lib/config";
import { getEventIdPage, getEvents, getRefs, getUserGoing } from "@/lib/data/queries";
import { filtersToQuery, parseFilters, type SearchParams } from "@/lib/filters";
import { goingErrorEventId } from "@/lib/going/messages";

type Props = { searchParams: Promise<SearchParams> };

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const filters = parseFilters(await searchParams);
  const { cities, categories } = await getRefs();
  const parts = [
    categories.find((c) => c.slug === filters.category)?.name,
    cities.find((c) => c.slug === filters.city)?.name,
  ].filter(Boolean);
  return { title: parts.length > 0 ? `Події: ${parts.join(", ")}` : "Події міста" };
}

/**
 * Server-rendered list (SEO, no spinners, works without JS). Data comes from
 * the tagged data cache: a repeat visit doesn't touch the slow storage.
 */
export default async function HomePage({ searchParams }: Props) {
  const params = await searchParams;
  const filters = parseFilters(params);
  const failedGoingId = goingErrorEventId(params);
  const [refs, idPage, user] = await Promise.all([getRefs(), getEventIdPage(filters), getSessionUser()]);
  const [events, going] = await Promise.all([getEvents(idPage.ids), user ? getUserGoing(user.id) : null]);
  const goingIds = new Set(going?.ids ?? []);
  const totalPages = Math.max(1, Math.ceil(idPage.total / PAGE_SIZE));
  const returnTo = `/${filtersToQuery(filters)}`;

  return (
    <>
      <h1>Події</h1>
      <Filters filters={filters} cities={refs.cities} categories={refs.categories} />
      <p className="muted" data-testid="total">
        Знайдено: {idPage.total}
        {totalPages > 1 ? ` · сторінка ${filters.page} з ${totalPages}` : null}
      </p>
      {events.length === 0 ? (
        <p className="empty">За цими фільтрами нічого не знайшлося.</p>
      ) : (
        <div className="grid" data-testid="event-list">
          {events.map((event) => (
            <EventCard
              key={event.id}
              event={event}
              city={refs.cities.find((c) => c.id === event.cityId)}
              category={refs.categories.find((c) => c.id === event.categoryId)}
              user={user}
              going={goingIds.has(event.id)}
              goingAsOf={going?.fetchedAt ?? event.fetchedAt}
              returnTo={returnTo}
              goingFailed={event.id === failedGoingId}
            />
          ))}
        </div>
      )}
      <Pagination filters={filters} totalPages={totalPages} />
    </>
  );
}
