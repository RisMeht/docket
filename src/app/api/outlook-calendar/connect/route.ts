import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireUser, handleApiError, jsonError } from "@/lib/api-helpers";
import { prisma } from "@/lib/prisma";
import { encryptSecret } from "@/lib/crypto";
import { normalizeIcsUrl, fetchIcsEvents } from "@/lib/outlook-calendar";

const connectSchema = z.object({
  icsUrl: z.string().trim().min(10, "That doesn't look like a valid calendar link"),
});

export async function POST(request: NextRequest) {
  try {
    const user = await requireUser();
    const body = connectSchema.parse(await request.json());
    const icsUrl = normalizeIcsUrl(body.icsUrl);

    if (!/^https:\/\//i.test(icsUrl)) return jsonError("The link should start with https:// or webcal://", 422);

    // Validate by actually fetching+parsing it once before saving.
    try {
      await fetchIcsEvents(icsUrl, 1);
    } catch {
      return jsonError("Couldn't read that calendar link — double-check it's a public/published ICS feed URL", 422);
    }

    await prisma.outlookCalendarConnection.upsert({
      where: { userId: user.id },
      create: { userId: user.id, icsUrl: encryptSecret(icsUrl), lastSyncedAt: new Date() },
      update: { icsUrl: encryptSecret(icsUrl), lastSyncError: null, lastSyncedAt: new Date() },
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
