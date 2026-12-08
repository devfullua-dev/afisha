/** Pure state machine for the comment list (optimistic add, failure, retry, polling merge). */

export interface PublicComment {
  id: number;
  userId: number;
  authorName: string;
  text: string;
  createdAt: string;
  /** Present only on the viewer's own comments. */
  clientId: string | null;
}

export type CommentStatus = "sent" | "sending" | "failed";

export interface CommentItem extends Omit<PublicComment, "id"> {
  key: string;
  id: number | null;
  status: CommentStatus;
  error: string | null;
}

export type CommentsAction =
  | { type: "server"; comments: PublicComment[] }
  | { type: "add"; clientId: string; text: string; authorName: string; userId: number; createdAt: string }
  | { type: "sent"; clientId: string; comment: PublicComment }
  | { type: "failed"; clientId: string; error: string }
  | { type: "retry"; clientId: string };

function keyOf(c: { id: number | null; clientId: string | null }): string {
  return c.clientId ? `c:${c.clientId}` : `id:${String(c.id)}`;
}

export function fromServer(c: PublicComment): CommentItem {
  return { ...c, key: keyOf(c), status: "sent", error: null };
}

export function commentsReducer(state: CommentItem[], action: CommentsAction): CommentItem[] {
  switch (action.type) {
    case "server": {
      const server = action.comments.map(fromServer);
      const serverKeys = new Set(server.map((c) => c.key));
      const maxServerId = server.reduce((m, c) => Math.max(m, c.id ?? 0), 0);
      // Keep local items the server list doesn't know yet: unsent/failed ones, and
      // freshly confirmed ones newer than this (possibly older) poll response.
      const local = state.filter(
        (c) => !serverKeys.has(c.key) && (c.status !== "sent" || (c.id !== null && c.id > maxServerId)),
      );
      return [...server, ...local];
    }
    case "add":
      return [
        ...state,
        {
          key: `c:${action.clientId}`,
          id: null,
          clientId: action.clientId,
          userId: action.userId,
          authorName: action.authorName,
          text: action.text,
          createdAt: action.createdAt,
          status: "sending",
          error: null,
        },
      ];
    case "sent":
      return state.map((c) =>
        c.key === `c:${action.clientId}` ? { ...fromServer(action.comment), key: c.key } : c,
      );
    case "failed":
      return state.map((c) =>
        c.key === `c:${action.clientId}` ? { ...c, status: "failed", error: action.error } : c,
      );
    case "retry":
      return state.map((c) =>
        c.key === `c:${action.clientId}` ? { ...c, status: "sending", error: null } : c,
      );
  }
}
