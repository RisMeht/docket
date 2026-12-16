import { getSession } from "@/lib/auth";
import { ForbiddenError, requireUser } from "@/lib/api-helpers";

/** The signed-in student, for their scans. Someone viewing a workspace that
 * was shared with them never sees or changes the owner's scans. */
export async function requireScanOwner() {
  const user = await requireUser();
  if ((await getSession())?.via) throw new ForbiddenError("Scans are only visible to their owner.");
  return user;
}
