import "server-only";
import { cookies } from "next/headers";
import { forbidden, notFound, redirect } from "next/navigation";
import { getUserById } from "@/lib/data/queries";
import type { EventRecord, User } from "@/lib/types";
import { accessMe, accessStudio, accessStudioEvent, type Access } from "./policy";
import { SESSION_COOKIE, verifySessionToken } from "./token";

/**
 * Current user from the signed cookie of THIS request. No module-level state:
 * two users hitting the server at the same time never share anything.
 */
export async function getSessionUser(): Promise<User | null> {
  const jar = await cookies();
  const userId = verifySessionToken(jar.get(SESSION_COOKIE)?.value);
  return userId === null ? null : getUserById(userId);
}

function enforce(access: Exclude<Access, "allow">, nextPath: string): never {
  if (access === "login") redirect(`/login?next=${encodeURIComponent(nextPath)}`);
  if (access === "forbidden") forbidden();
  notFound();
}

export async function requireUser(nextPath: string): Promise<User> {
  const user = await getSessionUser();
  const access = accessMe(user);
  if (access !== "allow" || !user) return enforce(access === "allow" ? "login" : access, nextPath);
  return user;
}

export async function requireOrganizer(nextPath: string): Promise<User> {
  const user = await getSessionUser();
  const access = accessStudio(user);
  if (access !== "allow" || !user) return enforce(access === "allow" ? "login" : access, nextPath);
  return user;
}

export function enforceStudioEvent(user: User, event: EventRecord | null, nextPath: string): EventRecord {
  const access = accessStudioEvent(user, event);
  if (access !== "allow" || !event) return enforce(access === "allow" ? "not-found" : access, nextPath);
  return event;
}
