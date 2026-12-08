import { z } from "zod";
import { ALL_COVERS } from "@/lib/db/seed-data";

/**
 * `YYYY-MM-DDTHH:mm` that names a real calendar moment. JS Date silently rolls
 * over impossible values (2025-02-30 → 2025-03-02, 24:00 → next day), so the
 * parsed value must format back to exactly the same string.
 */
export function isRealDateTime(value: string): boolean {
  const d = new Date(`${value}:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 16) === value;
}

/** Shared by the studio form (client) and the server action (server). */
export const eventEditSchema = z.object({
  title: z
    .string()
    .trim()
    .min(3, "Назва: мінімум 3 символи")
    .max(120, "Назва: максимум 120 символів"),
  description: z
    .string()
    .trim()
    .min(20, "Опис: мінімум 20 символів")
    .max(5000, "Опис: максимум 5000 символів"),
  // Required and digits only: z.coerce.number("") would be 0 ("Безкоштовно"),
  // and coercion would also let through "1e3", " 0x10" and the like.
  price: z
    .string()
    .trim()
    .min(1, "Вкажіть ціну (0 — безкоштовно)")
    .regex(/^\d+$/, "Ціна — ціле число гривень, лише цифри")
    .transform(Number)
    .pipe(z.number().max(100_000, "Ціна: не більше 100 000 ₴")),
  startsAt: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/, "Вкажіть дату і час")
    .refine(isRealDateTime, "Такої дати або часу не існує"),
  cover: z.string().refine((v) => ALL_COVERS.includes(v), "Оберіть обкладинку зі списку"),
});

export type EventEditInput = z.input<typeof eventEditSchema>;
export type EventEditValues = z.output<typeof eventEditSchema>;
export type EventEditField = keyof EventEditValues;
export type FieldErrors = Partial<Record<EventEditField, string>>;

export function fieldErrorsFrom(error: z.ZodError): FieldErrors {
  const out: FieldErrors = {};
  for (const issue of error.issues) {
    const field = issue.path[0];
    if (typeof field === "string" && field in eventEditSchema.shape && !(field in out)) {
      out[field as EventEditField] = issue.message;
    }
  }
  return out;
}

export const commentSchema = z.object({
  text: z.string().trim().min(1, "Коментар порожній").max(1000, "Не більше 1000 символів"),
  clientId: z.string().regex(/^[A-Za-z0-9-]{8,64}$/, "bad clientId"),
});

export const goingSchema = z.object({ going: z.boolean() });
