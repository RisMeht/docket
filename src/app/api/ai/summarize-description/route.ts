import { NextRequest, NextResponse } from "next/server";
import { aiAllowed } from "@/lib/ai-limit";
import { z } from "zod";
import { requireUser, handleApiError, jsonError } from "@/lib/api-helpers";
import { aiSupportsVision, isAiConfigured, summarizeDescription } from "@/lib/ai";
import { assignmentMaterial } from "@/lib/material/assignment";
import { BUDGET } from "@/lib/material/limits";

const bodySchema = z.object({ assignmentId: z.string().min(1), description: z.string().max(200_000).optional() });

// Reading the assignment's files (up to 12 s) and then summarizing.
export const maxDuration = 60;

/** Summarize: the instructions plus what the assignment's files and links
 * say. Returns which sources were read, for the quiet line under it. */
export async function POST(request: NextRequest) {
  try {
    const user = await requireUser();
    if (!isAiConfigured()) return jsonError("AI isn't configured on this deployment.", 501);
    const blocked = await aiAllowed(user, "small");
    if (blocked) return blocked;

    const { assignmentId, description: displayedDescription } = bodySchema.parse(await request.json());
    const material = await assignmentMaterial({ userId: user.id, assignmentId, budget: BUDGET.summary, description: displayedDescription, vision: aiSupportsVision(), withNotes: false });
    if (!material) return jsonError("Not found", 404);
    const hasFiles = material.report.read.length > 0;
    const description = displayedDescription ?? "";
    if (!hasFiles && material.ownChars < 40) {
      return NextResponse.json({ error: "This description is already short enough to just read.", sources: material.report }, { status: 422 });
    }

    const summary = hasFiles
      ? await summarizeDescription(description, material.assignment.name, { text: material.text, images: material.images })
      : await summarizeDescription(material.text || description, material.assignment.name);
    return NextResponse.json({ summary, sources: material.report });
  } catch (err) {
    return handleApiError(err);
  }
}
