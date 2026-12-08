import { describe, expect, it } from "vitest";
import { goingErrorEventId, withQueryParam, withoutQueryParam } from "@/lib/going/messages";
import { eventEditSchema, fieldErrorsFrom, isRealDateTime } from "@/lib/validation";

const valid = {
  title: "Джазовий вечір",
  description: "Опис події достатньої довжини для валідації.",
  price: "250",
  startsAt: "2026-03-14T19:30",
  cover: "/covers/concerts-1.svg",
};
const errorsFor = (patch: Partial<typeof valid>) => {
  const r = eventEditSchema.safeParse({ ...valid, ...patch });
  return r.success ? {} : fieldErrorsFrom(r.error);
};

describe("eventEditSchema — price", () => {
  it("an empty (or blank) price is an error, not «Безкоштовно»", () => {
    expect(errorsFor({ price: "" }).price).toMatch(/Вкажіть ціну/);
    expect(errorsFor({ price: "   " }).price).toMatch(/Вкажіть ціну/);
  });

  it("0 is a valid explicit free price; surrounding spaces are trimmed", () => {
    expect(eventEditSchema.parse({ ...valid, price: "0" }).price).toBe(0);
    expect(eventEditSchema.parse({ ...valid, price: " 300 " }).price).toBe(300);
    expect(eventEditSchema.parse({ ...valid, price: "100000" }).price).toBe(100_000);
  });

  it("only digits are accepted — nothing that Number() would quietly coerce", () => {
    for (const price of ["abc", "12.5", "-1", "1e3", "0x10", "+5", "1 000"]) {
      expect(errorsFor({ price }).price, price).toMatch(/лише цифри/);
    }
  });

  it("is capped at 100 000", () => {
    expect(errorsFor({ price: "100001" }).price).toMatch(/100 000/);
    expect(errorsFor({ price: "99999999999999999999" }).price).toMatch(/100 000/);
  });
});

describe("eventEditSchema — date", () => {
  it("rejects dates and times that JS Date would silently roll over", () => {
    expect(isRealDateTime("2025-02-30T10:00")).toBe(false);
    expect(isRealDateTime("2025-04-31T10:00")).toBe(false);
    expect(isRealDateTime("2025-02-28T24:00")).toBe(false);
    expect(isRealDateTime("2025-02-28T10:60")).toBe(false);
    expect(errorsFor({ startsAt: "2025-02-30T10:00" }).startsAt).toMatch(/не існує/);
  });

  it("accepts real dates, including 29 February of a leap year", () => {
    expect(isRealDateTime("2028-02-29T23:59")).toBe(true);
    expect(isRealDateTime("2026-12-31T00:00")).toBe(true);
    expect(errorsFor({ startsAt: "2028-02-29T10:00" }).startsAt).toBeUndefined();
  });
});

describe("no-JS «Піду» error parameter", () => {
  it("is added to the return path without losing filters", () => {
    expect(withQueryParam("/?city=lviv&page=2", "goingError", "7")).toBe("/?city=lviv&page=2&goingError=7");
    expect(withQueryParam("/events/7", "goingError", "7")).toBe("/events/7?goingError=7");
    expect(withQueryParam("/me?goingError=3", "goingError", "7")).toBe("/me?goingError=7");
  });

  it("is removed from a return path, keeping filters and pagination", () => {
    expect(withoutQueryParam("/?city=lviv&goingError=7&page=2", "goingError")).toBe("/?city=lviv&page=2");
    expect(withoutQueryParam("/events/7?goingError=7", "goingError")).toBe("/events/7");
  });

  it("only a plain numeric id is accepted", () => {
    expect(goingErrorEventId({ goingError: "12" })).toBe(12);
    expect(goingErrorEventId({ goingError: ["5", "6"] })).toBe(5);
    expect(goingErrorEventId({ goingError: "x" })).toBeNull();
    expect(goingErrorEventId({})).toBeNull();
  });
});
