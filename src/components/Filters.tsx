import Form from "next/form";
import Link from "next/link";
import type { Category, City, EventFilters } from "@/lib/types";

/**
 * Plain GET form: works without JS (full page load with the query string);
 * with JS, next/form turns it into a client-side navigation. Either way the
 * URL is the single source of truth → shareable links, back/forward work.
 */
export function Filters({ filters, cities, categories }: { filters: EventFilters; cities: City[]; categories: Category[] }) {
  return (
    <Form action="/" className="filters" aria-label="Фильтры" key={JSON.stringify(filters)}>
      <label>
        Город
        <select name="city" defaultValue={filters.city ?? ""}>
          <option value="">Все города</option>
          {cities.map((c) => (
            <option key={c.slug} value={c.slug}>
              {c.name}
            </option>
          ))}
        </select>
      </label>
      <label>
        Категория
        <select name="category" defaultValue={filters.category ?? ""}>
          <option value="">Все категории</option>
          {categories.map((c) => (
            <option key={c.slug} value={c.slug}>
              {c.name}
            </option>
          ))}
        </select>
      </label>
      <label>
        С
        <input type="date" name="from" defaultValue={filters.from ?? ""} />
      </label>
      <label>
        По
        <input type="date" name="to" defaultValue={filters.to ?? ""} />
      </label>
      <label>
        Сортировка
        <select name="sort" defaultValue={filters.sort}>
          <option value="asc">Сначала ближайшие</option>
          <option value="desc">Сначала поздние</option>
        </select>
      </label>
      <div className="filters-actions">
        <button type="submit" className="btn">
          Показать
        </button>
        <Link href="/" className="btn btn-outline">
          Сбросить
        </Link>
      </div>
    </Form>
  );
}
