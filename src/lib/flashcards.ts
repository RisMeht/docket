import { z } from "zod";

/*
 * Flashcards (the pure parts). Decks are kept per student in one SiteFlag
 * row (see flashcards-store.ts), so no schema change. Studying uses a
 * simple Leitner box: a card you know moves up a box and comes back later
 * (1, 3, 7, 14 days); one you miss goes back to box 0 and comes back today.
 */
export const LIMITS = { decks: 60, cards: 300, text: 500, title: 80 } as const;
export const INTERVALS = [0, 1, 3, 7, 14] as const;

export const cardSchema = z.object({
  id: z.string().min(1).max(40),
  front: z.string().trim().min(1).max(LIMITS.text),
  back: z.string().trim().min(1).max(LIMITS.text),
  box: z.number().int().min(0).max(4).default(0),
  due: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().default(null),
});
export const deckSchema = z.object({
  id: z.string().min(1).max(40),
  title: z.string().trim().min(1).max(LIMITS.title),
  courseId: z.string().max(40).nullable().default(null),
  noteId: z.string().max(40).nullable().default(null),
  createdAt: z.string().max(40),
  studiedAt: z.string().max(40).nullable().default(null),
  cards: z.array(cardSchema).max(LIMITS.cards),
});
export type Card = z.infer<typeof cardSchema>;
export type Deck = z.infer<typeof deckSchema>;

const newId = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);

/**
 * Cards from pasted text, one per line: "term: definition", "term - definition",
 * "term = definition", "term | definition", tab-separated (a Quizlet export),
 * or Q:/A: pairs on two lines.
 */
export function parseCards(text: string): { front: string; back: string }[] {
  const out: { front: string; back: string }[] = [];
  const lines = text.replace(/\r/g, "").split("\n").map((l) => l.replace(/^\s*(?:[-*•]|\d+[.)])\s+/, "").trim()).filter(Boolean);
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]!;
    const q = /^q(?:uestion)?\s*[:.)-]\s*(.+)$/i.exec(line);
    const next = lines[i + 1];
    const a = next ? /^a(?:nswer)?\s*[:.)-]\s*(.+)$/i.exec(next) : null;
    if (q && a) {
      out.push({ front: q[1]!.trim(), back: a[1]!.trim() });
      i++;
      continue;
    }
    const m = /^(.{1,200}?)\s*(?:\t|\s[-–—=|]\s|:\s|\s?[|=]\s?)(.+)$/.exec(line);
    if (m && m[1]!.trim() && m[2]!.trim()) out.push({ front: m[1]!.trim(), back: m[2]!.trim() });
  }
  return out.slice(0, LIMITS.cards).map((c) => ({ front: c.front.slice(0, LIMITS.text), back: c.back.slice(0, LIMITS.text) }));
}

export function makeCards(pairs: { front: string; back: string }[]): Card[] {
  return pairs.map((p) => ({ id: newId(), front: p.front, back: p.back, box: 0, due: null }));
}
export const makeDeckId = newId;

const addDays = (day: string, n: number) => {
  const d = new Date(`${day}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};

/** A card after one answer. */
export function review(card: Card, right: boolean, today: string): Card {
  const box = right ? Math.min(4, card.box + 1) : 0;
  return { ...card, box, due: addDays(today, right ? INTERVALS[box]! : 0) };
}

/** Cards to study today: new ones and ones whose day has come. */
export function dueCards(deck: Deck, today: string): Card[] {
  return deck.cards.filter((c) => !c.due || c.due <= today);
}

/** 0 to 1: how much of the deck is in the top two boxes. */
export function mastery(deck: Deck): number {
  if (!deck.cards.length) return 0;
  return deck.cards.filter((c) => c.box >= 3).length / deck.cards.length;
}
