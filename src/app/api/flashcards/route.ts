import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { DateTime } from "luxon";
import { requireUser, handleApiError, jsonError } from "@/lib/api-helpers";
import { LIMITS, review } from "@/lib/flashcards";
import { cardSchema, deckSchema } from "@/lib/flashcards-schema";
import { readDecks, writeDecks } from "@/lib/flashcards-store";

/** The student's flashcard decks. */
export async function GET() {
  try {
    const user = await requireUser();
    return NextResponse.json({ decks: await readDecks(user.id) });
  } catch (err) {
    return handleApiError(err);
  }
}

const action = z.discriminatedUnion("type", [
  z.object({ type: z.literal("save"), deck: deckSchema.extend({ cards: z.array(cardSchema).max(LIMITS.cards) }) }),
  z.object({ type: z.literal("delete"), id: z.string().min(1).max(40) }),
  z.object({ type: z.literal("review"), deckId: z.string().min(1).max(40), results: z.array(z.object({ cardId: z.string().max(40), right: z.boolean() })).max(LIMITS.cards * 3) }),
]);

/** Save a deck, delete one, or record a study session (all at once). */
export async function POST(request: NextRequest) {
  try {
    const user = await requireUser();
    const body = action.parse(await request.json());
    let decks = await readDecks(user.id);
    if (body.type === "save") {
      const i = decks.findIndex((d) => d.id === body.deck.id);
      if (i < 0 && decks.length >= LIMITS.decks) return jsonError(`You can keep up to ${LIMITS.decks} decks.`, 400);
      decks = i < 0 ? [body.deck, ...decks] : decks.map((d) => (d.id === body.deck.id ? body.deck : d));
    } else if (body.type === "delete") {
      decks = decks.filter((d) => d.id !== body.id);
    } else {
      const today = DateTime.now().setZone(user.timezone ?? "America/New_York").toISODate()!;
      decks = decks.map((d) => {
        if (d.id !== body.deckId) return d;
        const byId = new Map(d.cards.map((c) => [c.id, c]));
        for (const r of body.results) {
          const c = byId.get(r.cardId);
          if (c) byId.set(c.id, review(c, r.right, today));
        }
        return { ...d, cards: d.cards.map((c) => byId.get(c.id)!), studiedAt: new Date().toISOString() };
      });
    }
    await writeDecks(user.id, decks);
    return NextResponse.json({ decks });
  } catch (err) {
    return handleApiError(err);
  }
}
