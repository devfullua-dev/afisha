import "server-only";
import { NextResponse } from "next/server";
import type { CommentRecord } from "@/lib/types";
import type { PublicComment } from "@/lib/comments/state";

export const PRIVATE_NO_STORE = "private, no-store, max-age=0";

export function json(body: unknown, status = 200): NextResponse {
  return NextResponse.json(body, { status, headers: { "Cache-Control": PRIVATE_NO_STORE } });
}

/** 303 See Other to a same-origin path (used by no-JS form posts). */
export function redirectTo(request: Request, path: string): NextResponse {
  const res = NextResponse.redirect(new URL(path, request.url), 303);
  res.headers.set("Cache-Control", PRIVATE_NO_STORE);
  return res;
}

export function wantsJson(request: Request): boolean {
  const type = request.headers.get("content-type") ?? "";
  return type.includes("application/json");
}

/** Comments as seen by `viewerId`: the idempotency key is only shown to its author. */
export function toPublicComment(c: CommentRecord, viewerId: number | null): PublicComment {
  return {
    id: c.id,
    userId: c.userId,
    authorName: c.authorName,
    text: c.text,
    createdAt: c.createdAt,
    clientId: viewerId !== null && c.userId === viewerId ? c.clientId : null,
  };
}
