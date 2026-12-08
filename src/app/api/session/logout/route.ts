import { cookies } from "next/headers";
import { SESSION_COOKIE } from "@/lib/auth/token";
import { redirectTo } from "@/lib/http";

export async function POST(request: Request) {
  const jar = await cookies();
  jar.delete(SESSION_COOKIE);
  return redirectTo(request, "/");
}
