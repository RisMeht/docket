import { prisma } from "@/lib/prisma";

/** Gives a Canvas-login account (synthetic @docket.local address) a real
 * address to receive email at, taken from their Canvas profile. Never
 * overwrites an address the user chose themselves. */
export async function adoptCanvasEmail(userId: string, email: string | null) {
  if (!email) return;
  await prisma.user.updateMany({
    where: { id: userId, notificationEmail: null, email: { endsWith: "@docket.local" } },
    data: { notificationEmail: email },
  });
}
