import { NextResponse } from "next/server";
import { z } from "zod";
import { requireUser, handleApiError } from "@/lib/api-helpers";
import { canvasEmailAccess, saveCanvasEmailPrefs } from "@/lib/canvas-email/server";
import { isAdminEmail } from "@/lib/admin";

const delivery = z.enum(["instant", "digest", "off"]);
const hour = z.number().int().min(0).max(23);
const schema = z
  .object({
    off: z.boolean(),
    kinds: z.object({ graded: delivery, newWork: delivery, updated: delivery, due: delivery, announcement: delivery, comment: delivery, missing: delivery }).partial(),
    quiet: z.object({ start: hour, end: hour }).nullable(),
    digestHour: hour,
  })
  .partial();

/** Canvas email settings. `enabled` is the SiteFlag: when it's false the
 * Settings section stays hidden and nothing is sent. */
export async function GET() {
  try {
    const user = await requireUser();
    const a = await canvasEmailAccess(user.id);
    return NextResponse.json({ enabled: a.enabled, prefs: a.prefs, to: a.to, admin: isAdminEmail(user.email) });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PUT(request: Request) {
  try {
    const user = await requireUser();
    const patch = schema.parse(await request.json());
    return NextResponse.json({ prefs: await saveCanvasEmailPrefs(user.id, patch as Parameters<typeof saveCanvasEmailPrefs>[1]) });
  } catch (err) {
    return handleApiError(err);
  }
}
