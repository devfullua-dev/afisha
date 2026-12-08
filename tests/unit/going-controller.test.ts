import { describe, expect, it } from "vitest";
import { GoingController, GoingSendError, type SendGoing } from "@/lib/going/controller";
import type { GoingState } from "@/lib/types";

/**
 * Fake server with the same semantics as the real endpoint: idempotent
 * "set to X", count derived from whether the row exists, random latency,
 * optional failure injection (nothing is written on failure).
 */
function fakeServer(
  opts: { going?: boolean; others?: number; latencyMs?: number; failWhen?: (call: number) => boolean } = {},
) {
  let going = opts.going ?? false;
  const others = opts.others ?? 3;
  let calls = 0;
  let clock = 1000;
  const sent: boolean[] = [];
  const send: SendGoing = async (target) => {
    const call = ++calls;
    sent.push(target);
    await new Promise((r) => setTimeout(r, opts.latencyMs ?? 5 + Math.random() * 15));
    if (opts.failWhen?.(call)) throw new GoingSendError("Збій запису");
    going = target;
    clock += 1;
    return { going, count: others + (going ? 1 : 0), asOf: clock };
  };
  return {
    send,
    sent,
    get state(): GoingState {
      return { going, count: others + (going ? 1 : 0), asOf: clock };
    },
  };
}

async function clickTimes(c: GoingController, n: number, gapMs = 0) {
  for (let i = 0; i < n; i += 1) {
    c.toggle();
    if (gapMs > 0) await new Promise((r) => setTimeout(r, gapMs));
  }
}

describe("GoingController — repeated clicks", () => {
  it("reacts instantly: the first click flips the view before the server answers", () => {
    const server = fakeServer();
    const c = new GoingController(server.state, server.send);
    c.toggle();
    expect(c.getView()).toMatchObject({ going: true, count: 4, pending: true });
  });

  it("7 clicks within a second → final screen state equals server state, no double count", async () => {
    // Real writes take ~500 ms; clicks must outpace the server. (On Windows a 3 ms
    // timer really fires every ~15 ms, so 7 clicks span ~100 ms.)
    const server = fakeServer({ going: false, others: 3, latencyMs: 250 });
    const c = new GoingController(server.state, server.send);
    await clickTimes(c, 7, 3); // ~7 clicks while requests are in flight
    await c.whenIdle();

    const view = c.getView();
    expect(view.pending).toBe(false);
    expect(view.going).toBe(true); // odd number of clicks
    expect(view.going).toBe(server.state.going);
    expect(view.count).toBe(server.state.count);
    expect(view.count).toBe(4); // 3 others + me, never 5+
    // queue collapses clicks: one request in flight at a time, far fewer than 7
    expect(server.sent.length).toBeLessThanOrEqual(4);
  });

  it("even number of clicks ends where it started, counter never drops below the others", async () => {
    const server = fakeServer({ going: true, others: 0 });
    const c = new GoingController(server.state, server.send);
    const seen: number[] = [];
    c.subscribe(() => seen.push(c.getView().count));
    await clickTimes(c, 8);
    await c.whenIdle();
    expect(c.getView()).toMatchObject({ going: true, count: 1, pending: false });
    expect(server.state).toMatchObject({ going: true, count: 1 });
    expect(Math.min(...seen)).toBeGreaterThanOrEqual(0);
  });

  it("only one request is ever in flight", async () => {
    let inFlight = 0;
    let maxInFlight = 0;
    const inner = fakeServer();
    const send: SendGoing = async (g) => {
      inFlight += 1;
      maxInFlight = Math.max(maxInFlight, inFlight);
      try {
        return await inner.send(g);
      } finally {
        inFlight -= 1;
      }
    };
    const c = new GoingController(inner.state, send);
    await clickTimes(c, 7, 2);
    await c.whenIdle();
    expect(maxInFlight).toBe(1);
  });

  it("with random failures (FAIL_RATE≈0.5) the screen always ends equal to the server", async () => {
    for (let run = 0; run < 30; run += 1) {
      const server = fakeServer({ going: run % 2 === 0, others: 2, failWhen: () => Math.random() < 0.5 });
      const c = new GoingController(server.state, server.send);
      await clickTimes(c, 1 + (run % 7), 2);
      await c.whenIdle();
      const view = c.getView();
      expect(view.going).toBe(server.state.going);
      expect(view.count).toBe(server.state.count);
      expect(view.count).toBeGreaterThanOrEqual(2);
      expect(view.count).toBeLessThanOrEqual(3);
    }
  });
});

describe("GoingController — rollback on error", () => {
  it("returns to the previous state and explains what happened", async () => {
    const server = fakeServer({ going: false, others: 5, failWhen: () => true });
    const c = new GoingController(server.state, server.send);
    c.toggle();
    expect(c.getView()).toMatchObject({ going: true, count: 6 });
    await c.whenIdle();
    expect(c.getView()).toEqual({ going: false, count: 5, pending: false, error: "Збій запису" });
    expect(server.state.going).toBe(false);
  });

  it("if the second (catch-up) request fails, rolls back to the last confirmed state", async () => {
    const server = fakeServer({ going: false, others: 1, failWhen: (call) => call === 2 });
    const c = new GoingController(server.state, server.send);
    c.toggle(); // → true (request 1, succeeds)
    await new Promise((r) => setTimeout(r, 1));
    c.toggle(); // → false (queued, request 2 fails)
    await c.whenIdle();
    expect(c.getView()).toMatchObject({ going: true, count: 2, pending: false });
    expect(c.getView().error).not.toBeNull();
    expect(server.state.going).toBe(true);
  });

  it("a new click clears the error and tries again", async () => {
    let fail = true;
    const server = fakeServer({ failWhen: () => fail });
    const c = new GoingController(server.state, server.send);
    c.toggle();
    await c.whenIdle();
    expect(c.getView().error).not.toBeNull();
    fail = false;
    c.toggle();
    expect(c.getView().error).toBeNull();
    await c.whenIdle();
    expect(c.getView()).toMatchObject({ going: true, error: null });
  });

  it("unauthorized response triggers the login callback", async () => {
    let redirected = false;
    const c = new GoingController(
      { going: false, count: 0, asOf: 1 },
      async () => {
        throw new GoingSendError("Войдите", "unauthorized");
      },
      () => {
        redirected = true;
      },
    );
    c.toggle();
    await c.whenIdle();
    expect(redirected).toBe(true);
    expect(c.getView().going).toBe(false);
  });
});

describe("GoingController — server sync", () => {
  it("ignores older snapshots (router-cache copies) and adopts newer ones", () => {
    const c = new GoingController({ going: true, count: 10, asOf: 100 }, async (g) => ({ going: g, count: 0, asOf: 0 }));
    c.syncFromServer({ going: false, count: 9, asOf: 50 });
    expect(c.getView()).toMatchObject({ going: true, count: 10 });
    c.syncFromServer({ going: true, count: 12, asOf: 200 });
    expect(c.getView()).toMatchObject({ going: true, count: 12 });
  });

  it("does not overwrite the user's unsent intent", () => {
    const c = new GoingController({ going: false, count: 1, asOf: 1 }, () => new Promise(() => {}));
    c.toggle();
    c.syncFromServer({ going: false, count: 7, asOf: 999 });
    expect(c.getView()).toMatchObject({ going: true, count: 2, pending: true });
  });
});
