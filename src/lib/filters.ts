import type { EventFilters, SortOrder } from "@/lib/types";

export type SearchParams = Record<string, string | string[] | undefined>;

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const SLUG_RE = /^[a-z0-9-]{1,40}$/;

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

function validDate(value: string | undefined): string | null {
  if (!value || !DATE_RE.test(value)) return null;
  const d = new Date(`${value}T00:00:00Z`);
  return Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== value ? null : value;
}

/**
 * URL search params → normalized filters. Unknown / malformed values fall back
 * to defaults, so any URL renders something sensible and identical URLs map to
 * identical cache keys.
 */
export function parseFilters(params: SearchParams): EventFilters {
  const city = first(params.city);
  const category = first(params.category);
  let from = validDate(first(params.from));
  let to = validDate(first(params.to));
  if (from && to && from > to) [from, to] = [to, from];
  const sort: SortOrder = first(params.sort) === "desc" ? "desc" : "asc";
  const pageNum = Number.parseInt(first(params.page) ?? "1", 10);
  return {
    city: city && SLUG_RE.test(city) ? city : null,
    category: category && SLUG_RE.test(category) ? category : null,
    from,
    to,
    sort,
    page: Number.isFinite(pageNum) && pageNum >= 1 && pageNum <= 10_000 ? pageNum : 1,
  };
}

/** Filters → query string (defaults omitted), e.g. for pagination links. */
export function filtersToQuery(filters: EventFilters, overrides: Partial<EventFilters> = {}): string {
  const merged = { ...filters, ...overrides };
  const qs = new URLSearchParams();
  if (merged.city) qs.set("city", merged.city);
  if (merged.category) qs.set("category", merged.category);
  if (merged.from) qs.set("from", merged.from);
  if (merged.to) qs.set("to", merged.to);
  if (merged.sort !== "asc") qs.set("sort", merged.sort);
  if (merged.page > 1) qs.set("page", String(merged.page));
  const s = qs.toString();
  return s ? `?${s}` : "";
}
