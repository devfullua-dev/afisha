/**
 * Shared by the "Піду" route handler (server) and the pages that render the
 * button: how a failed no-JS form post is reported back to the page.
 */

/** Query parameter carrying the id of the event whose mark failed to save. */
export const GOING_ERROR_PARAM = "goingError";

/** JSON (optimistic UI) answer when the storage write fails. */
export const GOING_WRITE_FAILED =
  "Не вдалося зберегти позначку: помилка запису на сервері. Позначку повернуто, спробуйте ще раз.";

/** Shown next to the button after a failed no-JS post (write failure or a malformed request). */
export const GOING_NOJS_FAILED = "Не вдалося зберегти позначку — її не змінено. Спробуйте ще раз.";

/** Adds/replaces one query parameter on a same-origin path, keeping the rest of the query. */
export function withQueryParam(path: string, key: string, value: string): string {
  const url = new URL(path, "http://local");
  url.searchParams.set(key, value);
  return `${url.pathname}${url.search}${url.hash}`;
}

/** Removes one query parameter from a same-origin path, keeping the rest of the query. */
export function withoutQueryParam(path: string, key: string): string {
  const url = new URL(path, "http://local");
  url.searchParams.delete(key);
  return `${url.pathname}${url.search}${url.hash}`;
}

/** Event id from `?goingError=…`, or null. */
export function goingErrorEventId(params: Record<string, string | string[] | undefined>): number | null {
  const raw = params[GOING_ERROR_PARAM];
  const value = Array.isArray(raw) ? raw[0] : raw;
  if (!value || !/^\d{1,9}$/.test(value)) return null;
  return Number(value);
}
