import { NextResponse, type NextRequest } from "next/server";

/**
 * Every HTML page here can contain per-user data (header, "Пойду" marks), and
 * /me, /studio and /api are private by definition: forbid any shared/browser
 * caching and make caches key on the cookie. Access control itself is done in
 * the pages/handlers (with the signed cookie), not here.
 */
export function middleware(_request: NextRequest) {
  const res = NextResponse.next();
  res.headers.set("Cache-Control", "private, no-store, max-age=0");
  res.headers.set("Vary", "Cookie");
  return res;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|covers/|favicon.ico).*)"],
};
