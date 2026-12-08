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
    <Form action="/" className="filters" aria-label="Фільтри" key={JSON.stringify(filters)}>
      <label>
        Місто
        <select name="city" defaultValue={filters.city ?? ""}>
          <option value="">Усі міста</option>
          {cities.map((c) => (
            <option key={c.slug} value={c.slug}>
              {c.name}
            </option>
          ))}
        </select>
      </label>
      <label>
        Категорія
        <select name="category" defaultValue={filters.category ?? ""}>
          <option value="">Усі категорії</option>
          {categories.map((c) => (
            <option key={c.slug} value={c.slug}>
              {c.name}
            </option>
          ))}
        </select>
      </label>
      <label>
        З
        <input type="date" name="from" defaultValue={filters.from ?? ""} />
      </label>
      <label>
        До
        <input type="date" name="to" defaultValue={filters.to ?? ""} />
      </label>
      <label>
        Сортування
        <select name="sort" defaultValue={filters.sort}>
          <option value="asc">Спочатку найближчі</option>
          <option value="desc">Спочатку пізніші</option>
        </select>
      </label>
      <div className="filters-actions">
        <button type="submit" className="btn">
          Показати
        </button>
        <Link href="/" className="btn btn-outline">
          Скинути
        </Link>
      </div>
    </Form>
  );
}
