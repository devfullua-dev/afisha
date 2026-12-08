"use server";

import { getSessionUser } from "@/lib/auth/session";
import { accessStudioEvent } from "@/lib/auth/policy";
import { getEvent } from "@/lib/data/queries";
import { updateEvent } from "@/lib/data/mutations";
import { StorageWriteError } from "@/lib/storage";
import { formValuesFromFormData, type EditState } from "@/lib/studio";
import { eventEditSchema, fieldErrorsFrom } from "@/lib/validation";

/**
 * Server-side half of the studio form. Validation is repeated here (the client
 * can be bypassed), and some rules exist only here (unique title per organizer,
 * ownership) — their errors come back attached to the right field.
 */
export async function saveEventAction(eventId: number, _prev: EditState, formData: FormData): Promise<EditState> {
  const values = formValuesFromFormData(formData);
  const fail = (patch: Partial<EditState>): EditState => ({
    status: "error",
    values,
    fieldErrors: {},
    formError: null,
    savedAt: null,
    ...patch,
  });

  const user = await getSessionUser();
  const event = await getEvent(eventId);
  if (accessStudioEvent(user, event) !== "allow" || !user || !event) {
    return fail({ formError: "Нет доступа к этому событию. Войдите как его организатор." });
  }

  const parsed = eventEditSchema.safeParse(values);
  if (!parsed.success) {
    return fail({ fieldErrors: fieldErrorsFrom(parsed.error), formError: "Исправьте ошибки в форме." });
  }

  try {
    const result = await updateEvent(event, user.id, parsed.data);
    if (result === "duplicate-title") {
      return fail({ fieldErrors: { title: "У вас уже есть событие с таким названием" }, formError: "Исправьте ошибки в форме." });
    }
    if (result === "not-owner") return fail({ formError: "Нет доступа к этому событию." });
  } catch (err) {
    if (!(err instanceof StorageWriteError)) throw err;
    return fail({ formError: "Не удалось сохранить: сбой хранилища. Данные формы сохранены — попробуйте ещё раз." });
  }

  return { status: "saved", values, fieldErrors: {}, formError: null, savedAt: Date.now() };
}
