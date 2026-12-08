import { describe, expect, it } from "vitest";
import { commentsReducer, fromServer, type PublicComment } from "@/lib/comments/state";

const c = (id: number, clientId: string | null = null): PublicComment => ({
  id,
  userId: clientId ? 1 : 2,
  authorName: "A",
  text: `t${id}`,
  createdAt: "2026-01-01T00:00:00Z",
  clientId,
});

describe("comments state", () => {
  it("optimistic add → failed keeps text → retry → sent", () => {
    let s = [fromServer(c(1))];
    s = commentsReducer(s, { type: "add", clientId: "abc12345", text: "hello", authorName: "Me", userId: 1, createdAt: "x" });
    expect(s.at(-1)).toMatchObject({ status: "sending", text: "hello" });
    s = commentsReducer(s, { type: "failed", clientId: "abc12345", error: "boom" });
    expect(s.at(-1)).toMatchObject({ status: "failed", text: "hello", error: "boom" });
    s = commentsReducer(s, { type: "server", comments: [c(1), c(2)] }); // poll must not drop it
    expect(s.map((i) => i.status)).toEqual(["sent", "sent", "failed"]);
    s = commentsReducer(s, { type: "retry", clientId: "abc12345" });
    s = commentsReducer(s, { type: "sent", clientId: "abc12345", comment: { ...c(3, "abc12345"), text: "hello" } });
    expect(s.at(-1)).toMatchObject({ status: "sent", id: 3, text: "hello" });
  });

  it("poll that already contains my comment dedupes it; an older poll doesn't hide it", () => {
    let s = commentsReducer([], { type: "add", clientId: "abc12345", text: "hi", authorName: "Me", userId: 1, createdAt: "x" });
    s = commentsReducer(s, { type: "sent", clientId: "abc12345", comment: c(5, "abc12345") });
    s = commentsReducer(s, { type: "server", comments: [c(4)] }); // stale poll
    expect(s.map((i) => i.id)).toEqual([4, 5]);
    s = commentsReducer(s, { type: "server", comments: [c(4), c(5, "abc12345")] });
    expect(s.map((i) => i.id)).toEqual([4, 5]);
  });
});
