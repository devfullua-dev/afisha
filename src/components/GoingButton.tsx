"use client";

import { useEffect, useMemo, useSyncExternalStore } from "react";
import type { GoingState } from "@/lib/types";
import type { GoingView } from "@/lib/going/controller";
import { getGoingController } from "@/lib/going/client";
import { GOING_ERROR_PARAM, GOING_NOJS_FAILED } from "@/lib/going/messages";

interface Props {
  eventId: number;
  /** null → anonymous visitor (button leads to login). */
  userId: number | null;
  initial: GoingState;
  /** Where a no-JS form post returns to. */
  returnTo: string;
  size?: "sm" | "lg";
  /** A no-JS form post for this event just failed (page got `?goingError=<id>`). */
  failed?: boolean;
}

const noopSubscribe = () => () => {};

export function GoingButton({ eventId, userId, initial, returnTo, size = "sm", failed = false }: Props) {
  // The shared registry is browser-only; on the server we render straight from props.
  const controller =
    typeof window !== "undefined" && userId !== null ? getGoingController(userId, eventId, initial) : null;

  const serverView = useMemo<GoingView>(
    () => ({ going: initial.going, count: initial.count, pending: false, error: failed ? GOING_NOJS_FAILED : null }),
    [initial.going, initial.count, failed],
  );
  const view = useSyncExternalStore(
    controller?.subscribe ?? noopSubscribe,
    controller?.getView ?? (() => serverView),
    () => serverView,
  );

  // `?goingError` is a one-shot marker from a failed no-JS post: with JS, drop it
  // from the address bar so a reload or a copied link doesn't show it again.
  useEffect(() => {
    if (!failed) return;
    const url = new URL(window.location.href);
    if (!url.searchParams.has(GOING_ERROR_PARAM)) return;
    url.searchParams.delete(GOING_ERROR_PARAM);
    window.history.replaceState(null, "", url);
  }, [failed]);

  // A newer server render (e.g. after someone else marked the event) refreshes the controller.
  const { asOf, going, count } = initial;
  useEffect(() => {
    controller?.syncFromServer({ asOf, going, count });
  }, [controller, asOf, going, count]);

  const counter = (
    <span className="going-count" data-testid="going-count" aria-live="polite">
      Підуть: {view.count}
    </span>
  );

  if (userId === null) {
    return (
      <div className={`going going-${size}`}>
        <a className="btn btn-outline" href={`/login?next=${encodeURIComponent(returnTo)}`}>
          Піду
        </a>
        {counter}
      </div>
    );
  }

  return (
    <form
      className={`going going-${size}`}
      method="post"
      action={`/api/events/${eventId}/going`}
      onSubmit={(e) => {
        e.preventDefault();
        controller?.toggle();
      }}
    >
      <input type="hidden" name="going" value={String(!view.going)} />
      <input type="hidden" name="returnTo" value={returnTo} />
      <button
        type="submit"
        className={view.going ? "btn btn-going" : "btn btn-outline"}
        aria-pressed={view.going}
        aria-busy={view.pending}
        data-testid="going-button"
      >
        {view.going ? "✓ Іду" : "Піду"}
        {view.pending ? <span className="dot" aria-hidden /> : null}
      </button>
      {counter}
      {view.error ? (
        <p className="going-error" role="alert">
          {view.error}{" "}
          <button type="button" className="link" onClick={() => controller?.dismissError()}>
            Сховати
          </button>
        </p>
      ) : null}
    </form>
  );
}
