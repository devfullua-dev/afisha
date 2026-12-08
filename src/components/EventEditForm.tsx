"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import type { EditState, EventFormValues } from "@/lib/studio";
import { eventEditSchema, fieldErrorsFrom, type EventEditField, type FieldErrors } from "@/lib/validation";

interface Props {
  eventId: number;
  initial: EventFormValues;
  covers: readonly string[];
  action: (prev: EditState, formData: FormData) => Promise<EditState>;
}

export function EventEditForm({ eventId, initial, covers, action }: Props) {
  const [state, formAction, isPending] = useActionState(action, {
    status: "idle",
    values: initial,
    fieldErrors: {},
    formError: null,
    savedAt: null,
  } satisfies EditState);
  // Controlled inputs: React 19 resets uncontrolled forms after an action, we keep what was typed.
  const [values, setValues] = useState<EventFormValues>(state.values);
  const [clientErrors, setClientErrors] = useState<FieldErrors>({});
  const [lastServerState, setLastServerState] = useState(state);

  // New server response → server errors replace client ones (render-time state sync).
  if (state !== lastServerState) {
    setLastServerState(state);
    setClientErrors({});
  }
  const errors: FieldErrors = { ...state.fieldErrors, ...clientErrors };

  const set = (field: keyof EventFormValues) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    setValues((v) => ({ ...v, [field]: e.target.value }));
    if (clientErrors[field]) setClientErrors((ce) => ({ ...ce, [field]: undefined }));
  };

  const onSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    const parsed = eventEditSchema.safeParse(values);
    if (!parsed.success) {
      e.preventDefault();
      setClientErrors(fieldErrorsFrom(parsed.error));
    }
  };

  const field = (name: EventEditField, label: string, control: React.ReactNode) => (
    <div className={`field${errors[name] ? " field-invalid" : ""}`}>
      <label htmlFor={`f-${name}`}>{label}</label>
      {control}
      {errors[name] ? (
        <p className="field-error" id={`f-${name}-error`} data-testid={`error-${name}`}>
          {errors[name]}
        </p>
      ) : null}
    </div>
  );
  const describedBy = (name: EventEditField) => (errors[name] ? `f-${name}-error` : undefined);

  return (
    <form action={formAction} onSubmit={onSubmit} className="edit-form" noValidate>
      {field(
        "title",
        "Назва",
        <input id="f-title" name="title" value={values.title} onChange={set("title")} aria-invalid={!!errors.title} aria-describedby={describedBy("title")} />,
      )}
      {field(
        "description",
        "Опис",
        <textarea id="f-description" name="description" rows={8} value={values.description} onChange={set("description")} aria-invalid={!!errors.description} aria-describedby={describedBy("description")} />,
      )}
      <div className="field-row">
        {field(
          "price",
          "Ціна, ₴ (0 — безкоштовно)",
          <input id="f-price" name="price" inputMode="numeric" value={values.price} onChange={set("price")} aria-invalid={!!errors.price} aria-describedby={describedBy("price")} />,
        )}
        {field(
          "startsAt",
          "Дата і час (Київ)",
          <input id="f-startsAt" name="startsAt" type="datetime-local" value={values.startsAt} onChange={set("startsAt")} aria-invalid={!!errors.startsAt} aria-describedby={describedBy("startsAt")} />,
        )}
      </div>
      {field(
        "cover",
        "Обкладинка",
        <div className="cover-picker">
          <select id="f-cover" name="cover" value={values.cover} onChange={set("cover")} aria-invalid={!!errors.cover}>
            {covers.map((c) => (
              <option key={c} value={c}>
                {c.replace("/covers/", "").replace(".svg", "")}
              </option>
            ))}
          </select>
          <img src={values.cover} alt="Попередній перегляд обкладинки" width={240} height={135} />
        </div>,
      )}

      {state.formError ? (
        <p className="form-error" role="alert" data-testid="form-error">
          {state.formError}
        </p>
      ) : null}
      {state.status === "saved" && !isPending ? (
        <p className="form-success" role="status" data-testid="form-success">
          Збережено. <Link href={`/events/${eventId}`}>Відкрити сторінку події</Link>
        </p>
      ) : null}
      <button type="submit" className="btn" disabled={isPending}>
        {isPending ? "Зберігаємо…" : "Зберегти"}
      </button>
    </form>
  );
}
