"use client";

import { useCallback, useEffect, useReducer, useRef, useState } from "react";
import {
  commentsReducer,
  fromServer,
  type PublicComment,
} from "@/lib/comments/state";
import { formatInstant } from "@/lib/format";

interface Props {
  eventId: number;
  initial: PublicComment[];
  viewer: { id: number; name: string } | null;
  loginHref: string;
}

/** Comments of other users appear within this interval (spec: ≤ 15 s). */
export const COMMENTS_POLL_MS = 10000;

function newClientId(): string {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
}

function isPublicComment(v: unknown): v is PublicComment {
  return (
    typeof v === "object" &&
    v !== null &&
    "id" in v &&
    typeof v.id === "number" &&
    "text" in v
  );
}

export function Comments({ eventId, initial, viewer, loginHref }: Props) {
  const [items, dispatch] = useReducer(commentsReducer, initial, (list) =>
    list.map(fromServer),
  );
  const [draft, setDraft] = useState("");
  const [draftError, setDraftError] = useState<string | null>(null);
  const pollSeq = useRef(0);

  const poll = useCallback(async () => {
    const seq = ++pollSeq.current;
    try {
      const res = await fetch(`/api/events/${eventId}/comments`, {
        cache: "no-store",
      });
      if (!res.ok) return;
      const body: unknown = await res.json();
      // Out-of-order responses are dropped: only the latest poll may update the list.
      if (seq !== pollSeq.current) return;
      if (
        body &&
        typeof body === "object" &&
        "comments" in body &&
        Array.isArray(body.comments)
      ) {
        dispatch({
          type: "server",
          comments: body.comments.filter(isPublicComment),
        });
      }
    } catch {
      /* offline — next tick will retry */
    }
  }, [eventId]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") void poll();
    }, COMMENTS_POLL_MS);
    const onVisible = () => {
      if (document.visibilityState === "visible") void poll();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [poll]);

  const send = useCallback(
    async (clientId: string, text: string) => {
      try {
        const res = await fetch(`/api/events/${eventId}/comments`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ text, clientId }),
          cache: "no-store",
        });
        const body: unknown = await res.json().catch(() => null);
        if (
          res.ok &&
          body &&
          typeof body === "object" &&
          "comment" in body &&
          isPublicComment(body.comment)
        ) {
          dispatch({ type: "sent", clientId, comment: body.comment });
          return;
        }
        const error =
          body &&
          typeof body === "object" &&
          "error" in body &&
          typeof body.error === "string"
            ? body.error
            : "Не надіслано. Спробуйте ще раз.";
        dispatch({ type: "failed", clientId, error });
      } catch {
        dispatch({
          type: "failed",
          clientId,
          error: "Немає зв'язку з сервером. Текст збережено.",
        });
      }
    },
    [eventId],
  );

  const submit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!viewer) return;
    const text = draft.trim();
    if (!text) return setDraftError("Напишіть щось");
    if (text.length > 1000) return setDraftError("Не більше 1000 символів");
    const clientId = newClientId();
    dispatch({
      type: "add",
      clientId,
      text,
      authorName: viewer.name,
      userId: viewer.id,
      createdAt: new Date().toISOString(),
    });
    setDraft("");
    setDraftError(null);
    void send(clientId, text);
  };

  const retry = (clientId: string, text: string) => {
    dispatch({ type: "retry", clientId });
    void send(clientId, text);
  };

  return (
    <section className="comments" aria-labelledby="comments-title">
      <h2 id="comments-title">Коментарі ({items.length})</h2>
      {items.length === 0 ? (
        <p className="muted">Поки ніхто не написав.</p>
      ) : null}
      <ul className="comment-list" data-testid="comment-list">
        {items.map((c) => (
          <li
            key={c.key}
            className={`comment comment-${c.status}`}
            data-status={c.status}
          >
            <div className="comment-head">
              <strong>{c.authorName}</strong>
              <span className="muted">
                {c.status === "sending"
                  ? "надсилається…"
                  : c.status === "failed"
                    ? "не надіслано"
                    : formatInstant(c.createdAt)}
              </span>
            </div>
            <p className="comment-text">{c.text}</p>
            {c.status === "failed" && c.clientId ? (
              <p className="comment-error" role="alert">
                {c.error}{" "}
                <button
                  type="button"
                  className="btn btn-small"
                  onClick={() => retry(c.clientId ?? "", c.text)}
                >
                  Надіслати ще раз
                </button>
              </p>
            ) : null}
          </li>
        ))}
      </ul>
      {viewer ? (
        <form className="comment-form" onSubmit={submit}>
          <label htmlFor="comment-text" className="visually-hidden">
            Ваш коментар
          </label>
          <textarea
            id="comment-text"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            rows={3}
            maxLength={1000}
            placeholder="Ваш коментар"
          />
          {draftError ? <p className="field-error">{draftError}</p> : null}
          <button type="submit" className="btn">
            Надіслати
          </button>
          <noscript>
            <p className="muted">
              Для надсилання коментарів потрібен JavaScript.
            </p>
          </noscript>
        </form>
      ) : (
        <p>
          <a href={loginHref}>Увійдіть</a>, щоб залишити коментар.
        </p>
      )}
    </section>
  );
}
