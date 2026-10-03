import { NextResponse } from "next/server";
import { requireUser, handleApiError, jsonError } from "@/lib/api-helpers";
import { isPushConfigured, sendPush } from "@/lib/push";

export async function POST() {
  try {
    const user = await requireUser();
    if (!isPushConfigured()) return jsonError("Notifications aren't set up on the server yet", 503);
    const delivered = await sendPush(user.id, {
      title: "Docket notifications are on ✓",
      body: "You'll get a heads-up here when something's due soon or a teacher posts.",
      url: "/today",
      tag: "test",
    });
    if (!delivered) return jsonError("Couldn't reach this device. Try turning notifications off and on again.", 422);
    return NextResponse.json({ delivered });
  } catch (err) {
    return handleApiError(err);
  }
}
