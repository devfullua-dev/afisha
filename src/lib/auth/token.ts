import { createHmac, timingSafeEqual } from "node:crypto";

export const SESSION_COOKIE = "afisha_session";
export const SESSION_MAX_AGE_S = 60 * 60 * 24 * 30;

const DEV_FALLBACK_SECRET = "afisha-dev-only-secret-change-me";
let warned = false;

function secret(): string {
  const value = process.env.SESSION_SECRET;
  if (value && value.length >= 16) return value;
  if (!warned && process.env.NODE_ENV === "production") {
    warned = true;
    console.warn("[auth] SESSION_SECRET is not set (or < 16 chars) — using an insecure built-in secret.");
  }
  return DEV_FALLBACK_SECRET;
}

function sign(payload: string): string {
  return createHmac("sha256", secret()).update(payload).digest("base64url");
}

/** Token format: `<userId>.<issuedAtSeconds>.<hmac>`. */
export function createSessionToken(userId: number, nowMs: number = Date.now()): string {
  const payload = `${userId}.${Math.floor(nowMs / 1000)}`;
  return `${payload}.${sign(payload)}`;
}

/** Returns the user id of a valid, unexpired token, otherwise null. */
export function verifySessionToken(token: string | undefined | null, nowMs: number = Date.now()): number | null {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  const [userIdRaw, issuedRaw, mac] = parts as [string, string, string];
  if (!/^\d{1,9}$/.test(userIdRaw) || !/^\d{1,12}$/.test(issuedRaw)) return null;
  const expected = Buffer.from(sign(`${userIdRaw}.${issuedRaw}`));
  const actual = Buffer.from(mac);
  if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) return null;
  const ageS = nowMs / 1000 - Number(issuedRaw);
  if (ageS < -60 || ageS > SESSION_MAX_AGE_S) return null;
  const userId = Number(userIdRaw);
  return userId > 0 ? userId : null;
}
