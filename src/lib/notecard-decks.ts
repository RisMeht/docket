import { makeFlashcards } from "@/lib/ai";
import { LIMITS, makeCards } from "@/lib/flashcards";
import type { Deck } from "@/lib/flashcards-schema";
import { readDecks, writeDecks } from "@/lib/flashcards-store";

/*
 * Server-only. Saving AI notecards as a normal Flashcards deck: the one
 * path behind "Make notecards" on an assignment and the assistant's
 * "make flashcards from this".
 */

export class DeckError extends Error {
  constructor(message: string, public status = 422) {
    super(message);
    this.name = "DeckError";
  }
}

/** The deck with this id when it already has cards (a second tap opens it). */
export async function existingDeck(userId: string, id: string): Promise<Deck | null> {
  const decks = await readDecks(userId);
  return decks.find((d) => d.id === id && d.cards.length > 0) ?? null;
}

/** Writes cards with AI from `text` and saves them as deck `id`. */
export async function createNotecardDeck(userId: string, input: {
  id: string;
  title: string;
  courseId: string | null;
  text: string;
  maxChars: number;
  material?: boolean;
  images?: { label: string; dataUrl: string }[];
}): Promise<Deck> {
  const decks = await readDecks(userId);
  if (decks.length >= LIMITS.decks && !decks.some((d) => d.id === input.id)) throw new DeckError(`You can keep up to ${LIMITS.decks} decks. Delete one in Flashcards first.`, 400);
  const pairs = await makeFlashcards(input.text, input.title, input.maxChars, { material: input.material, images: input.images });
  if (!pairs.length) throw new DeckError("Couldn't make cards from this one. Try again in a moment, or add notes first.");
  const deck: Deck = {
    id: input.id,
    title: input.title.trim().slice(0, LIMITS.title) || "Notecards",
    courseId: input.courseId,
    noteId: null,
    createdAt: new Date().toISOString(),
    studiedAt: null,
    cards: makeCards(pairs).slice(0, LIMITS.cards),
  };
  // Read again just before writing, so a deck saved meanwhile isn't lost.
  const latest = await readDecks(userId);
  await writeDecks(userId, [deck, ...latest.filter((d) => d.id !== input.id)]);
  return deck;
}
