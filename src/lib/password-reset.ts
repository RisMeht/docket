import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Password reset links without a table: the link carries the account id
 * and an expiry, signed with the server secret and with a fingerprint of
 * the current password hash. Changing the password changes the hash, so a
 * link works once; it also stops working after an hour.
 */
const TTL_MS = 60 * 60 * 1000;

function secret(): string {
  const s = process.env.SESSION_SECRET;
  if (!s) throw new Error("SESSION_SECRET is not set");
  return s;
}

function sign(payload: string, passwordHash: string): string {
  return createHmac("sha256", secret()).update(`${payload}.${passwordHash}`).digest("base64url");
}

export function makeResetToken(userId: string, passwordHash: string): string {
  const payload = Buffer.from(`${userId}.${Date.now() + TTL_MS}`).toString("base64url");
  return `${payload}.${sign(payload, passwordHash)}`;
}

/** The account id a token is for, before checking it against the hash. */
export function readResetToken(token: string): { userId: string; payload: string; sig: string } | null {
  const [payload, sig] = token.split(".");
  if (!payload || !sig) return null;
  const [userId, exp] = Buffer.from(payload, "base64url").toString().split(".");
  if (!userId || !exp || Number(exp) < Date.now()) return null;
  return { userId, payload, sig };
}

export function resetTokenMatches(t: { payload: string; sig: string }, passwordHash: string): boolean {
  const expected = Buffer.from(sign(t.payload, passwordHash));
  const got = Buffer.from(t.sig);
  return expected.length === got.length && timingSafeEqual(expected, got);
}
