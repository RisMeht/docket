import { z } from "zod";
import { LIMITS } from "@/lib/flashcards";

/** How a saved deck is checked on the server (see flashcards.ts). */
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
