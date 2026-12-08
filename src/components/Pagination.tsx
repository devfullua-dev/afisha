import Link from "next/link";
import type { EventFilters } from "@/lib/types";
import { filtersToQuery } from "@/lib/filters";

export function Pagination({ filters, totalPages }: { filters: EventFilters; totalPages: number }) {
  if (totalPages <= 1) return null;
  const { page } = filters;
  const pages = Array.from({ length: totalPages }, (_, i) => i + 1).filter(
    (p) => p === 1 || p === totalPages || Math.abs(p - page) <= 2,
  );
  return (
    <nav className="pagination" aria-label="Страницы">
      {page > 1 ? (
        <Link href={`/${filtersToQuery(filters, { page: page - 1 })}`} rel="prev">
          ← Назад
        </Link>
      ) : null}
      {pages.map((p, i) => (
        <span key={p}>
          {i > 0 && p - (pages[i - 1] ?? p) > 1 ? <span className="muted">…</span> : null}
          {p === page ? (
            <span className="page current" aria-current="page">
              {p}
            </span>
          ) : (
            <Link className="page" href={`/${filtersToQuery(filters, { page: p })}`}>
              {p}
            </Link>
          )}
        </span>
      ))}
      {page < totalPages ? (
        <Link href={`/${filtersToQuery(filters, { page: page + 1 })}`} rel="next">
          Вперёд →
        </Link>
      ) : null}
    </nav>
  );
}
