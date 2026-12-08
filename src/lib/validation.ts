import { z } from "zod";
import { ALL_COVERS } from "@/lib/db/seed-data";

/** Shared by the studio form (client) and the server action (server). */
export const eventEditSchema = z.object({
  title: z
    .string()
    .trim()
    .min(3, "Название: минимум 3 символа")
    .max(120, "Название: максимум 120 символов"),
  description: z
    .string()
    .trim()
    .min(20, "Описание: минимум 20 символов")
    .max(5000, "Описание: максимум 5000 символов"),
  price: z.coerce
    .number({ error: "Цена должна быть числом" })
    .int("Цена — целое число гривен")
    .min(0, "Цена не может быть отрицательной")
    .max(100_000, "Цена: не больше 100 000 ₴"),
  startsAt: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/, "Укажите дату и время")
    .refine((v) => !Number.isNaN(new Date(`${v}:00Z`).getTime()), "Некорректная дата"),
  cover: z.string().refine((v) => ALL_COVERS.includes(v), "Выберите обложку из списка"),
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
  text: z.string().trim().min(1, "Комментарий пуст").max(1000, "Не больше 1000 символов"),
  clientId: z.string().regex(/^[A-Za-z0-9-]{8,64}$/, "bad clientId"),
});

export const goingSchema = z.object({ going: z.boolean() });
