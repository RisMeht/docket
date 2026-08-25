import type { User } from "@prisma/client";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { UnauthorizedError, ForbiddenError } from "@/lib/api-helpers";

/** Hard-coded on purpose — the admin dashboard controls maintenance mode,
 * account deactivation, and site-wide notifications, so it's gated to one
 * specific person, not a configurable role anyone could grant themselves
 * via the database. */
export const ADMIN_EMAIL = (process.env.ADMIN_EMAIL || "rismeht@nuevaschool.org").toLowerCase();

export function isAdminEmail(email: string): boolean {
  return email.toLowerCase() === ADMIN_EMAIL;
}

/** True only when the current session belongs to the admin. */
export async function isCurrentUserAdmin(): Promise<boolean> {
  const session = await getSession();
  if (!session) return false;
  const user = await prisma.user.findUnique({ where: { id: session.userId } });
  return Boolean(user && isAdminEmail(user.email));
}

/** Throws for API routes; callers map ForbiddenError -> 403. */
export async function requireAdmin(): Promise<User> {
  const session = await getSession();
  if (!session) throw new UnauthorizedError("Not signed in");
  const user = await prisma.user.findUnique({ where: { id: session.userId } });
  if (!user || !isAdminEmail(user.email)) throw new ForbiddenError("Not an admin");
  return user;
}
