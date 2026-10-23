import { NextRequest, NextResponse } from "next/server";
import { aiAllowed } from "@/lib/ai-limit";
import { z } from "zod";
import { requireUser, handleApiError, jsonError } from "@/lib/api-helpers";
import { prisma } from "@/lib/prisma";
import { isAiConfigured, summarizeDescription } from "@/lib/ai";

const bodySchema = z.object({ assignmentId: z.string().min(1) });

export const maxDuration = 30;

export async function POST(request: NextRequest) {
  try {
    const user = await requireUser();
    if (!isAiConfigured()) return jsonError("AI isn't configured on this deployment.", 501);
    const blocked = await aiAllowed(user, "small");
    if (blocked) return blocked;

    const { assignmentId } = bodySchema.parse(await request.json());
    const assignment = await prisma.assignment.findUnique({ where: { id: assignmentId } });
    if (!assignment || assignment.userId !== user.id) return jsonError("Not found", 404);
    if (!assignment.description || assignment.description.trim().length < 40) {
      return jsonError("This description is already short enough to just read.", 422);
    }

    const summary = await summarizeDescription(assignment.description, assignment.name);
    return NextResponse.json({ summary });
  } catch (err) {
    return handleApiError(err);
  }
}
