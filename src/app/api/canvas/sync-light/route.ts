import { NextResponse, type NextRequest } from "next/server";
import { requireUser, handleApiError, jsonError } from "@/lib/api-helpers";
import { syncCanvasAssignmentsLight } from "@/lib/canvas/sync";
import { prisma } from "@/lib/prisma";
import { SERVER_MIN_GAP_MS } from "@/lib/auto-sync";

export const maxDuration = 30;

export async function POST(request: NextRequest) {
  try {
    const user = await requireUser();
    const connection = await prisma.canvasConnection.findUnique({ where: { userId: user.id } });
    if (!connection) return jsonError("No Canvas connection to sync", 400);

    // Automatic syncs (other tabs, devices, opening an assignment) are
    // dropped if one finished in the last few minutes: server CPU is the
    // scarce resource. Buttons the student presses send ?force=1.
    const force = request.nextUrl.searchParams.get("force") === "1";
    if (!force && connection.lastSyncedAt && Date.now() - connection.lastSyncedAt.getTime() < SERVER_MIN_GAP_MS) {
      return NextResponse.json({ status: "success", skipped: true });
    }
    const result = await syncCanvasAssignmentsLight(user.id);
    return NextResponse.json(result);
  } catch (err) {
    return handleApiError(err);
  }
}
