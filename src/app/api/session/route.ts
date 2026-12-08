import { cookies } from "next/headers";
import { getUserById } from "@/lib/data/queries";
import { safeRedirectPath } from "@/lib/auth/policy";
import { SESSION_COOKIE, SESSION_MAX_AGE_S, createSessionToken } from "@/lib/auth/token";
import { log } from "@/lib/log";
import { redirectTo } from "@/lib/http";

/** Login without registration: POST a form with the chosen seed user. */
export async function POST(request: Request) {
  const form = await request.formData();
  const userId = Number(form.get("userId"));
  const next = safeRedirectPath(form.get("next"));
  const user = Number.isInteger(userId) ? await getUserById(userId) : null;
  if (!user) return redirectTo(request, `/login?error=1&next=${encodeURIComponent(next)}`);

  const jar = await cookies();
  jar.set(SESSION_COOKIE, createSessionToken(user.id), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.COOKIE_SECURE === "1",
    path: "/",
    maxAge: SESSION_MAX_AGE_S,
  });
  log("auth", `login user=${user.id} (${user.role})`);
  // A full document navigation (303 → GET) also resets all client-side state of the previous user.
  return redirectTo(request, next);
}
