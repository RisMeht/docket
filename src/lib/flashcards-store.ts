import { prisma } from "@/lib/prisma";
import { deckSchema, type Deck } from "@/lib/flashcards-schema";

/** A student's flashcard decks, in one SiteFlag row (no schema change). */
const keyFor = (userId: string) => `flash:${userId}`;

export async function readDecks(userId: string): Promise<Deck[]> {
  const row = await prisma.siteFlag.findUnique({ where: { key: keyFor(userId) } }).catch(() => null);
  if (!row) return [];
  try {
    const raw = JSON.parse(row.value) as { decks?: unknown[] };
    return (raw.decks ?? []).flatMap((d) => {
      const p = deckSchema.safeParse(d);
      return p.success ? [p.data] : [];
    });
  } catch {
    return [];
  }
}

export async function writeDecks(userId: string, decks: Deck[]): Promise<void> {
  const key = keyFor(userId);
  const value = JSON.stringify({ decks });
  await prisma.siteFlag.upsert({ where: { key }, create: { key, value }, update: { value } });
}
