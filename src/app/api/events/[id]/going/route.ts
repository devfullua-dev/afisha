import { getSessionUser } from "@/lib/auth/session";
import { safeRedirectPath } from "@/lib/auth/policy";
import { getEvent } from "@/lib/data/queries";
import { setGoing } from "@/lib/data/mutations";
import { parseEventId } from "@/lib/format";
import { json, redirectTo, wantsJson } from "@/lib/http";
import { StorageWriteError } from "@/lib/storage";
import { goingSchema } from "@/lib/validation";

/**
 * Set (not toggle) the current user's mark. JSON for the optimistic UI; plain
 * form posts (JS disabled) get a 303 back to the page they came from.
 */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const asJson = wantsJson(request);
  const eventId = parseEventId((await params).id);
  const user = await getSessionUser();

  let going: boolean | null = null;
  let returnTo = "/";
  if (asJson) {
    const parsed = goingSchema.safeParse(await request.json().catch(() => null));
    if (parsed.success) going = parsed.data.going;
  } else {
    const form = await request.formData();
    going = form.get("going") === "true" ? true : form.get("going") === "false" ? false : null;
    returnTo = safeRedirectPath(form.get("returnTo"));
  }

  if (!user) {
    return asJson
      ? json({ error: "Войдите, чтобы отмечать события." }, 401)
      : redirectTo(request, `/login?next=${encodeURIComponent(returnTo)}`);
  }
  if (eventId === null || going === null) return json({ error: "Некорректный запрос." }, 400);
  const event = await getEvent(eventId);
  if (!event) return json({ error: "Событие не найдено." }, 404);

  try {
    const state = await setGoing(user.id, eventId, going);
    return asJson ? json(state) : redirectTo(request, returnTo);
  } catch (err) {
    if (!(err instanceof StorageWriteError)) throw err;
    return asJson
      ? json({ error: "Не удалось сохранить отметку: ошибка записи на сервере. Отметка возвращена, попробуйте ещё раз." }, 503)
      : redirectTo(request, returnTo);
  }
}
