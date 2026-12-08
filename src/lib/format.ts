const dateTimeFmt = new Intl.DateTimeFormat("ru-RU", {
  timeZone: "UTC",
  weekday: "short",
  day: "numeric",
  month: "long",
  hour: "2-digit",
  minute: "2-digit",
});

/** `YYYY-MM-DDTHH:mm` (Kyiv wall time) → "пт, 12 декабря, 19:30". Same output on server and client. */
export function formatStartsAt(startsAt: string): string {
  const d = new Date(`${startsAt}:00Z`);
  return Number.isNaN(d.getTime()) ? startsAt : dateTimeFmt.format(d);
}

const instantFmt = new Intl.DateTimeFormat("ru-RU", {
  timeZone: "Europe/Kyiv",
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
});

/** ISO instant → Kyiv time, deterministic across server/client. */
export function formatInstant(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? iso : instantFmt.format(d);
}

export function formatPrice(price: number): string {
  return price === 0 ? "Бесплатно" : `${price.toLocaleString("ru-RU")} ₴`;
}

export function parseEventId(raw: string): number | null {
  if (!/^[1-9]\d{0,8}$/.test(raw)) return null;
  return Number(raw);
}
