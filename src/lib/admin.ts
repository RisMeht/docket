import type { User } from "@prisma/client";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { UnauthorizedError, ForbiddenError } from "@/lib/api-helpers";

/** Hard-coded on purpose — the admin dashboard controls maintenance mode,
 * account deactivation, and site-wide notifications, so it's gated to one
 * specific person signed in one specific way (Google), not a configurable
 * role anyone could grant themselves via the database. */
export const ADMIN_EMAIL = (process.env.ADMIN_EMAIL || "rismeht@nuevaschool.org").toLowerCase();

/** True only when the current session belongs to the admin AND was
 * established via Google sign-in specifically (not password or Canvas). */
export async function isCurrentUserAdmin(): Promise<boolean> {
  const session = await getSession();
  if (!session || session.method !== "google") return false;
  const user = await prisma.user.findUnique({ where: { id: session.userId } });
  return Boolean(user && user.email.toLowerCase() === ADMIN_EMAIL);
}

/** Throws for API routes; callers map ForbiddenError -> 403. */
export async function requireAdmin(): Promise<User> {
  const session = await getSession();
  if (!session) throw new UnauthorizedError("Not signed in");
  if (session.method !== "google") throw new ForbiddenError("Admin access requires Google sign-in");
  const user = await prisma.user.findUnique({ where: { id: session.userId } });
  if (!user || user.email.toLowerCase() !== ADMIN_EMAIL) throw new ForbiddenError("Not an admin");
  return user;
}
