import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { aiAllowed } from "@/lib/ai-limit";
import { requireUser, handleApiError, jsonError } from "@/lib/api-helpers";
import { aiSupportsVision, isAiConfigured } from "@/lib/ai";
import { prisma } from "@/lib/prisma";
import { assignmentDeckId, NOTECARD_MIN_CHARS } from "@/lib/notecards";
import { assignmentMaterial } from "@/lib/material/assignment";
import { BUDGET } from "@/lib/material/limits";
import { createNotecardDeck, DeckError, existingDeck } from "@/lib/notecard-decks";

// Reading the assignment's files (up to 12 s) and then writing cards.
export const maxDuration = 60;

// The window sends what it shows (Canvas's live description can be newer
// than the synced copy) and the notes as typed; both fall back to the saved ones.
const bodySchema = z.object({
  assignmentId: z.string().min(1).max(40),
  description: z.string().max(200_000).optional(),
  notes: z.string().max(100_000).optional(),
});

/**
 * "Make notecards" on an assignment: AI writes cards from its instructions,
 * the student's notes and the files and links the assignment points to
 * (PDFs, Word, PowerPoint, Google Docs, web pages), and they're saved as a
 * normal Flashcards deck. One deck per assignment: if it already exists
 * it's returned as is, with no AI call, so a second tap just opens it.
 */
export async function POST(request: NextRequest) {
  try {
    const user = await requireUser();
    const body = bodySchema.parse(await request.json());
    const owned = await prisma.assignment.findUnique({ where: { id: body.assignmentId }, select: { userId: true } });
    if (!owned || owned.userId !== user.id) return jsonError("Not found", 404);

    const id = assignmentDeckId(body.assignmentId);
    const existing = await existingDeck(user.id, id);
    if (existing) return NextResponse.json({ deckId: existing.id, cards: existing.cards.length, existing: true });
    if (!isAiConfigured()) return jsonError("AI isn't set up here yet. You can still make a deck in Flashcards.", 501);
    const blocked = await aiAllowed(user, "small");
    if (blocked) return blocked;

    const material = await assignmentMaterial({ userId: user.id, assignmentId: body.assignmentId, budget: BUDGET.notecards, description: body.description, notes: body.notes, vision: aiSupportsVision() });
    if (!material) return jsonError("Not found", 404);
    const fromFiles = material.report.read.length > 0;
    if (!fromFiles && material.ownChars < NOTECARD_MIN_CHARS) {
      return NextResponse.json({ error: "There isn't enough here to make cards from yet. Add a few notes, then try again.", sources: material.report }, { status: 422 });
    }

    const deck = await createNotecardDeck(user.id, {
      id,
      title: material.assignment.name,
      courseId: material.assignment.courseId,
      text: material.text,
      maxChars: BUDGET.notecards + 2_000,
      material: fromFiles,
      images: material.images,
    });
    return NextResponse.json({ deckId: deck.id, cards: deck.cards.length, existing: false, trimmed: material.trimmed, sources: material.report });
  } catch (err) {
    if (err instanceof DeckError) return jsonError(err.message, err.status);
    return handleApiError(err);
  }
}
