import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin";
import { handleApiError } from "@/lib/api-helpers";
import { sendCanvasEmailTests } from "@/lib/canvas-email/server";

export const maxDuration = 60;

/** Admin only: one Canvas email of each kind plus a digest, from the
 * admin's own Canvas data, to the admin's own address. Never anyone else. */
export async function POST() {
  try {
    const admin = await requireAdmin();
    return NextResponse.json(await sendCanvasEmailTests(admin.id));
  } catch (err) {
    return handleApiError(err);
  }
}
