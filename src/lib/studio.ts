import type { EventRecord } from "@/lib/types";
import type { FieldErrors } from "@/lib/validation";

/** Raw form values (strings, exactly as typed) so nothing is lost on errors. */
export interface EventFormValues {
  title: string;
  description: string;
  price: string;
  startsAt: string;
  cover: string;
}

export interface EditState {
  status: "idle" | "saved" | "error";
  values: EventFormValues;
  fieldErrors: FieldErrors;
  formError: string | null;
  savedAt: number | null;
}

export function formValuesFromEvent(e: EventRecord): EventFormValues {
  return { title: e.title, description: e.description, price: String(e.price), startsAt: e.startsAt, cover: e.cover };
}

export function formValuesFromFormData(fd: FormData): EventFormValues {
  const s = (k: keyof EventFormValues) => {
    const v = fd.get(k);
    return typeof v === "string" ? v : "";
  };
  return { title: s("title"), description: s("description"), price: s("price"), startsAt: s("startsAt"), cover: s("cover") };
}
