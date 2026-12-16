import { SignJWT, jwtVerify } from "jose";
import { createHash } from "node:crypto";
import { AsyncLocalStorage } from "node:async_hooks";
import bcrypt from "bcryptjs";
import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma";
import { lookFromJson } from "@/lib/saved-look";
import { THEME_COOKIE } from "@/lib/look-storage";

export const SESSION_COOKIE = "docket_session";
const SESSION_DURATION_SECONDS = 60 * 60 * 24 * 30; // 30 days

function getSecretKey(): Uint8Array {
  const secret = process.env.SESSION_SECRET;
  if (!secret) throw new Error("SESSION_SECRET is not set");
  return new TextEncoder().encode(secret);
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 12);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export type AuthMethod = "password" | "google" | "canvas" | "switch";

/** A short fingerprint of the password hash, carried in the session: once
 * the password changes, sessions made before it stop working. */
function passwordVersion(hash: string): string {
  return createHash("sha256").update(hash).digest("base64url").slice(0, 12);
}

interface SessionPayload {
  pv?: string;
  sub: string; // userId
  method?: AuthMethod;
  // Set when viewing a workspace someone shared with you: the id of your own
  // account. Such sessions are read-only apart from tasks and notes.
  via?: string;
}

export async function createSessionToken(userId: string, method: AuthMethod, via?: string, pv?: string): Promise<string> {
  return new SignJWT({ sub: userId, method, ...(via ? { via } : {}), ...(pv ? { pv } : {}) } satisfies SessionPayload)
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${SESSION_DURATION_SECONDS}s`)
    .sign(getSecretKey());
}

interface VerifiedSession {
  userId: string;
  method: AuthMethod | null;
  /** Your own account id when this session is a shared workspace. */
  via: string | null;
  pv: string | null;
}

export async function verifySessionToken(token: string): Promise<VerifiedSession | null> {
  try {
    const { payload } = await jwtVerify(token, getSecretKey());
    if (typeof payload.sub !== "string") return null;
    const method = payload.method;
    const validMethods: AuthMethod[] = ["password", "google", "canvas", "switch"];
    return {
      userId: payload.sub,
      method: validMethods.includes(method as AuthMethod) ? (method as AuthMethod) : null,
      via: typeof payload.via === "string" ? payload.via : null,
      pv: typeof payload.pv === "string" ? payload.pv : null,
    };
  } catch {
    return null;
  }
}

export async function setSessionCookie(userId: string, method: AuthMethod, via?: string): Promise<void> {
  const u = await prisma.user.findUnique({ where: { id: userId }, select: { passwordHash: true, workspaceEmoji: true } }).catch(() => null);
  const token = await createSessionToken(userId, method, via, u ? passwordVersion(u.passwordHash) : undefined);
  if (method !== "switch") {
    await prisma.user
      .update({ where: { id: userId }, data: { lastLoginAt: new Date(), lastLoginMethod: method, loginCount: { increment: 1 } } })
      .catch(() => {});
  }
  const store = await cookies();
  store.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_DURATION_SECONDS,
  });
  if (method !== "switch") {
    // Read by the theme script before first paint; not a secret.
    const look = lookFromJson(u?.workspaceEmoji);
    const theme = look?.auto ? "auto" : look?.theme;
    if (theme) store.set(THEME_COOKIE, theme, { secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: SESSION_DURATION_SECONDS });
    else store.delete(THEME_COOKIE);
  }
}

export async function clearSessionCookie(): Promise<void> {
  const store = await cookies();
  store.delete(SESSION_COOKIE);
  store.delete(THEME_COOKIE);
}

/** Returns the authenticated user's session (id + how they signed in), or null. */
export async function getSession(): Promise<VerifiedSession | null> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  return verifySessionToken(token);
}

/** Returns the authenticated user's id, or null if not signed in. */
export async function getSessionUserId(): Promise<string | null> {
  const session = await getSession();
  return session?.userId ?? null;
}

/**
 * Full current user record for use in server components / route handlers.
 * Returns null when unauthenticated OR when the account has been
 * deactivated by an admin — a deactivated account is treated as fully
 * signed out everywhere this is used, not just blocked from mutations.
 * Callers decide whether to redirect or respond 401.
 */
// /api/batch answers many reads in one request; they share one account
// lookup instead of each reading the account again.
type CurrentUser = Awaited<ReturnType<typeof lookupCurrentUser>>;
const shared = new AsyncLocalStorage<{ user?: Promise<CurrentUser> }>();
export function withSharedUser<T>(run: () => Promise<T>): Promise<T> {
  return shared.run({}, run);
}

export async function getCurrentUser() {
  const scope = shared.getStore();
  if (!scope) return lookupCurrentUser();
  scope.user ??= lookupCurrentUser();
  return scope.user;
}

async function lookupCurrentUser() {
  const session = await getSession();
  if (!session) return null;
  const user = await prisma.user.findUnique({ where: { id: session.userId } });
  if (user && !user.isActive) return null;
  // Signed in before the password last changed: no longer valid. (Older
  // sessions without a fingerprint stay valid until they expire.)
  if (user && session.pv && session.pv !== passwordVersion(user.passwordHash)) return null;
  return user;
}
