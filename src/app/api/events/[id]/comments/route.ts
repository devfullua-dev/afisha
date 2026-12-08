import { getSessionUser } from "@/lib/auth/session";
import { getComments, getEvent } from "@/lib/data/queries";
import { addComment } from "@/lib/data/mutations";
import { parseEventId } from "@/lib/format";
import { json, toPublicComment } from "@/lib/http";
import { StorageWriteError } from "@/lib/storage";
import { commentSchema } from "@/lib/validation";

type Ctx = { params: Promise<{ id: string }> };

/** Polled by the client every few seconds. Served from cache until a new comment invalidates it. */
export async function GET(_request: Request, { params }: Ctx) {
  const eventId = parseEventId((await params).id);
  if (eventId === null) return json({ error: "Not found" }, 404);
  const [user, comments] = await Promise.all([getSessionUser(), getComments(eventId)]);
  return json({ comments: comments.map((c) => toPublicComment(c, user?.id ?? null)) });
}

export async function POST(request: Request, { params }: Ctx) {
  const eventId = parseEventId((await params).id);
  const user = await getSessionUser();
  if (!user) return json({ error: "Войдите, чтобы комментировать." }, 401);
  if (eventId === null || !(await getEvent(eventId))) return json({ error: "Событие не найдено." }, 404);

  const parsed = commentSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return json({ error: parsed.error.issues[0]?.message ?? "Некорректный комментарий." }, 400);

  try {
    const comment = await addComment({ eventId, userId: user.id, ...parsed.data });
    return json({ comment: toPublicComment(comment, user.id) }, 201);
  } catch (err) {
    if (!(err instanceof StorageWriteError)) throw err;
    return json({ error: "Не отправлено: сбой сервера. Текст сохранён — попробуйте ещё раз." }, 503);
  }
}
