import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { aiAllowed } from "@/lib/ai-limit";
import { requireUser, handleApiError, jsonError } from "@/lib/api-helpers";
import { isAiConfigured, makeFlashcards } from "@/lib/ai";
import { prisma } from "@/lib/prisma";
import { LIMITS, makeCards } from "@/lib/flashcards";
import type { Deck } from "@/lib/flashcards-schema";
import { readDecks, writeDecks } from "@/lib/flashcards-store";
import { NOTECARD_MAX_CHARS, assignmentDeckId, notecardSource } from "@/lib/notecards";

export const maxDuration = 30;

// The window sends what it shows (Canvas's live description can be newer
// than the synced copy) and the notes as typed; both fall back to the saved ones.
const bodySchema = z.object({
  assignmentId: z.string().min(1).max(40),
  description: z.string().max(200_000).optional(),
  notes: z.string().max(100_000).optional(),
});

/**
 * "Make notecards" on an assignment: AI writes cards from its instructions
 * and the student's notes, and they're saved as a normal Flashcards deck.
 * One deck per assignment: if it already exists it's returned as is, with
 * no AI call, so a second tap just opens it.
 */
export async function POST(request: NextRequest) {
  try {
    const user = await requireUser();
    const body = bodySchema.parse(await request.json());
    const assignment = await prisma.assignment.findUnique({ where: { id: body.assignmentId }, select: { id: true, userId: true, name: true, courseId: true, description: true, personalNotes: true } });
    if (!assignment || assignment.userId !== user.id) return jsonError("Not found", 404);

    const decks = await readDecks(user.id);
    const id = assignmentDeckId(assignment.id);
    const existing = decks.find((d) => d.id === id && d.cards.length > 0);
    if (existing) return NextResponse.json({ deckId: existing.id, cards: existing.cards.length, existing: true });

    const source = notecardSource(body.description ?? assignment.description, body.notes ?? assignment.personalNotes);
    if (!source) return jsonError("There isn't enough here to make cards from yet. Add a few notes, then try again.", 422);
    if (!isAiConfigured()) return jsonError("AI isn't set up here yet. You can still make a deck in Flashcards.", 501);
    if (decks.length >= LIMITS.decks && !decks.some((d) => d.id === id)) return jsonError(`You can keep up to ${LIMITS.decks} decks. Delete one in Flashcards first.`, 400);
    const blocked = await aiAllowed(user, "small");
    if (blocked) return blocked;

    const pairs = await makeFlashcards(source.text, assignment.name, NOTECARD_MAX_CHARS);
    if (!pairs.length) return jsonError("Couldn't make cards from this one. Try again in a moment, or add notes first.", 422);

    const deck: Deck = {
      id,
      title: assignment.name.trim().slice(0, LIMITS.title) || "Notecards",
      courseId: assignment.courseId,
      noteId: null,
      createdAt: new Date().toISOString(),
      studiedAt: null,
      cards: makeCards(pairs).slice(0, LIMITS.cards),
    };
    // Read again just before writing, so a deck saved meanwhile isn't lost.
    const latest = await readDecks(user.id);
    await writeDecks(user.id, [deck, ...latest.filter((d) => d.id !== id)]);
    return NextResponse.json({ deckId: deck.id, cards: deck.cards.length, existing: false, trimmed: source.trimmed });
  } catch (err) {
    return handleApiError(err);
  }
}
