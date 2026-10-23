import { NextRequest, NextResponse } from "next/server";
import { aiAllowed } from "@/lib/ai-limit";
import { z } from "zod";
import { requireUser, handleApiError, jsonError } from "@/lib/api-helpers";
import { isAiConfigured, parseTaskText } from "@/lib/ai";

const bodySchema = z.object({
  text: z.string().trim().min(1).max(500),
});

export async function POST(request: NextRequest) {
  try {
    const user = await requireUser();
    if (!isAiConfigured()) return jsonError("AI parsing isn't configured on this deployment.", 501);
    const blocked = await aiAllowed(user, "small");
    if (blocked) return blocked;

    const { text } = bodySchema.parse(await request.json());
    const parsed = await parseTaskText(text, new Date().toISOString(), user.timezone);
    return NextResponse.json(parsed);
  } catch (err) {
    return handleApiError(err);
  }
}
