import { NextResponse } from "next/server";
import { requireUser, handleApiError, jsonError } from "@/lib/api-helpers";
import { syncCanvasAssignmentsLight } from "@/lib/canvas/sync";
import { prisma } from "@/lib/prisma";

export const maxDuration = 30;

export async function POST() {
  try {
    const user = await requireUser();
    const connection = await prisma.canvasConnection.findUnique({ where: { userId: user.id } });
    if (!connection) return jsonError("No Canvas connection to sync", 400);

    const result = await syncCanvasAssignmentsLight(user.id);
    return NextResponse.json(result);
  } catch (err) {
    return handleApiError(err);
  }
}
