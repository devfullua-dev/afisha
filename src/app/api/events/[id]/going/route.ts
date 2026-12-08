import { getSessionUser } from "@/lib/auth/session";
import { safeRedirectPath } from "@/lib/auth/policy";
import { GOING_ERROR_PARAM, GOING_WRITE_FAILED, withQueryParam, withoutQueryParam } from "@/lib/going/messages";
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
    // A previous failure's marker must not stick to the next navigation.
    returnTo = withoutQueryParam(safeRedirectPath(form.get("returnTo")), GOING_ERROR_PARAM);
  }

  /**
   * No-JS failure: back to the page with ?goingError=<id>, which renders the
   * message next to that event's button. Without a usable id there is no button
   * to point at, so the page is simply shown again.
   */
  const failBack = () =>
    redirectTo(request, eventId === null ? returnTo : withQueryParam(returnTo, GOING_ERROR_PARAM, String(eventId)));

  if (!user) {
    return asJson
      ? json({ error: "Увійдіть, щоб відмічати події." }, 401)
      : redirectTo(request, `/login?next=${encodeURIComponent(returnTo)}`);
  }
  if (eventId === null || going === null) return asJson ? json({ error: "Некоректний запит." }, 400) : failBack();
  const event = await getEvent(eventId);
  if (!event) return asJson ? json({ error: "Подію не знайдено." }, 404) : failBack();

  try {
    const state = await setGoing(user.id, eventId, going);
    return asJson ? json(state) : redirectTo(request, returnTo);
  } catch (err) {
    if (!(err instanceof StorageWriteError)) throw err;
    return asJson ? json({ error: GOING_WRITE_FAILED }, 503) : failBack();
  }
}
