import { NextResponse } from "next/server";
import { z } from "zod";
import { requireUser, handleApiError } from "@/lib/api-helpers";
import { loadNotifyPrefs, saveNotifyPrefs } from "@/lib/notify-prefs";

const hour = z.number().int().min(0).max(23).nullable();
const schema = z
  .object({
    grades: z.boolean(),
    comments: z.boolean(),
    newWork: z.boolean(),
    dueChanges: z.boolean(),
    announcements: z.boolean(),
    messages: z.boolean(),
    reminders: z.boolean(),
    quietStart: hour,
    quietEnd: hour,
  })
  .partial();

export async function GET() {
  try {
    const user = await requireUser();
    return NextResponse.json({ prefs: (await loadNotifyPrefs(user.id)).prefs });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PUT(request: Request) {
  try {
    const user = await requireUser();
    const patch = schema.parse(await request.json());
    return NextResponse.json({ prefs: await saveNotifyPrefs(user.id, patch) });
  } catch (err) {
    return handleApiError(err);
  }
}
