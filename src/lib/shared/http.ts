import { requireUser, jsonError, handleApiError } from "@/lib/api-helpers";
import { sharedTablesReady } from "@/lib/shared/db";
import { ShareError } from "@/lib/shared/service";

/** The signed-in user once the shared tables exist, else a response. Shared
 * projects are on for everyone (the "shared-projects" flag was retired Dec 11). */
export async function sharedUser() {
  const user = await requireUser();
  if (!(await sharedTablesReady())) return { user: null, res: jsonError("Shared projects aren't ready yet. Try again in a minute.", 503) } as const;
  return { user: { id: user.id, email: user.email, name: user.name, timezone: user.timezone }, res: null } as const;
}

export function sharedError(err: unknown) {
  if (err instanceof ShareError) return jsonError(err.message, err.status);
  return handleApiError(err);
}
