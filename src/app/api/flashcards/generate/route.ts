import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { aiAllowed } from "@/lib/ai-limit";
import { requireUser, handleApiError, jsonError } from "@/lib/api-helpers";
import { isAiConfigured, makeFlashcards } from "@/lib/ai";

export const maxDuration = 30;
const bodySchema = z.object({ title: z.string().trim().min(1).max(120), text: z.string().trim().min(20).max(20000) });

/** Suggests flashcards from pasted material. Nothing is saved here. */
export async function POST(request: NextRequest) {
  try {
    const user = await requireUser();
    if (!isAiConfigured()) return jsonError("AI isn't set up here yet. Paste cards as term: definition instead.", 501);
    const blocked = await aiAllowed(user, "small");
    if (blocked) return blocked;
    const { title, text } = bodySchema.parse(await request.json());
    const cards = await makeFlashcards(text, title);
    if (!cards.length) return jsonError("Couldn't make cards from that. Try more detailed notes.", 422);
    return NextResponse.json({ cards });
  } catch (err) {
    return handleApiError(err);
  }
}
