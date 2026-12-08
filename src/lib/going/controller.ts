import type { GoingState } from "@/lib/types";

export interface GoingView {
  going: boolean;
  count: number;
  /** A request is in flight or about to be sent. */
  pending: boolean;
  error: string | null;
}

export type SendGoing = (going: boolean) => Promise<GoingState>;

export class GoingSendError extends Error {
  constructor(
    message: string,
    readonly kind: "failed" | "unauthorized" = "failed",
  ) {
    super(message);
    this.name = "GoingSendError";
  }
}

const MAX_ROUNDS = 10;
export const DEFAULT_ERROR = "Не удалось сохранить отметку. Попробуйте ещё раз.";

/**
 * Optimistic "Пойду" button logic, framework-free.
 *
 *  - `confirmed` is the last state the server acknowledged.
 *  - `desired` is what the user wants right now; every click flips it and the
 *    UI shows it immediately.
 *  - At most ONE request is in flight. When it returns and `desired` still
 *    differs from `confirmed`, one more request is sent with the latest wish.
 *    7 clicks in a second → 1–2 requests, never 7, and requests can't race.
 *  - The server operation is an idempotent "set to X" (not "toggle"), so a
 *    repeated or retried request can't double-count.
 *  - On failure the view rolls back to `confirmed` and an error is shown.
 */
export class GoingController {
  private confirmed: GoingState;
  private desired: boolean;
  private inFlight = false;
  private error: string | null = null;
  private view: GoingView;
  private readonly listeners = new Set<() => void>();
  private idlePromise: Promise<void> = Promise.resolve();

  constructor(
    initial: GoingState,
    private readonly send: SendGoing,
    private readonly onUnauthorized: () => void = () => {},
  ) {
    this.confirmed = initial;
    this.desired = initial.going;
    this.view = this.computeView();
  }

  getView = (): GoingView => this.view;

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  /** Resolves when no request is in flight (used by tests). */
  whenIdle(): Promise<void> {
    return this.idlePromise;
  }

  toggle(): void {
    this.desired = !this.desired;
    this.error = null;
    this.emit();
    if (!this.inFlight) this.idlePromise = this.flush();
  }

  dismissError(): void {
    if (this.error === null) return;
    this.error = null;
    this.emit();
  }

  /**
   * Fresh server data (e.g. a newer page render). Ignored while the user has
   * unsent/in-flight changes, and ignored if older than what we already know
   * (router-cache copies on back/forward navigation).
   */
  syncFromServer(state: GoingState): void {
    if (this.inFlight || this.desired !== this.confirmed.going) return;
    if (state.asOf <= this.confirmed.asOf) return;
    this.confirmed = state;
    this.desired = state.going;
    this.emit();
  }

  private async flush(): Promise<void> {
    this.inFlight = true;
    this.emit();
    try {
      for (let round = 0; this.desired !== this.confirmed.going; round += 1) {
        if (round >= MAX_ROUNDS) throw new GoingSendError(DEFAULT_ERROR);
        const target = this.desired;
        const result = await this.send(target);
        this.confirmed = { ...result, asOf: Math.max(result.asOf, this.confirmed.asOf) };
        this.emit();
      }
    } catch (err) {
      this.desired = this.confirmed.going; // rollback to the last acknowledged state
      const unauthorized = err instanceof GoingSendError && err.kind === "unauthorized";
      this.error = err instanceof GoingSendError ? err.message : DEFAULT_ERROR;
      if (unauthorized) this.onUnauthorized();
    } finally {
      this.inFlight = false;
      this.emit();
    }
  }

  private computeView(): GoingView {
    const { going, count } = this.confirmed;
    const delta = this.desired === going ? 0 : this.desired ? 1 : -1;
    return {
      going: this.desired,
      count: Math.max(0, count + delta),
      pending: this.inFlight || this.desired !== going,
      error: this.error,
    };
  }

  private emit(): void {
    this.view = this.computeView();
    for (const l of this.listeners) l();
  }
}
