import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireUser, handleApiError, jsonError } from "@/lib/api-helpers";
import { prisma } from "@/lib/prisma";
import { encryptSecret } from "@/lib/crypto";
import { normalizeIcsUrl, fetchIcsEvents, IcsFeedError } from "@/lib/ics-calendar";
import { UnsafeUrlError } from "@/lib/net-guard";

export async function GET() {
  try {
    const user = await requireUser();
    const connections = await prisma.icsCalendarConnection.findMany({
      where: { userId: user.id },
      orderBy: [{ createdAt: "asc" }],
      select: { id: true, provider: true, label: true, lastSyncedAt: true, lastSyncError: true },
    });
    return NextResponse.json({ connections });
  } catch (err) {
    return handleApiError(err);
  }
}

const connectSchema = z.object({
  provider: z.enum(["google", "outlook", "apple", "other"]),
  label: z.string().trim().min(1).max(60),
  icsUrl: z.string().trim().min(10, "That doesn't look like a valid calendar link"),
});

export async function POST(request: NextRequest) {
  try {
    const user = await requireUser();
    const body = connectSchema.parse(await request.json());
    const icsUrl = normalizeIcsUrl(body.icsUrl);

    if (!/^https:\/\//i.test(icsUrl)) return jsonError("The link should start with https:// or webcal://", 422);

    // Validate by actually fetching+parsing it once before saving.
    // The reason goes back to the student: "not shared", "a web page, not
    // a feed" and "copied only partly" each need a different fix.
    try {
      await fetchIcsEvents(icsUrl, 1);
    } catch (err) {
      const reason = err instanceof IcsFeedError || err instanceof UnsafeUrlError ? err.message : "Couldn't read that calendar. Copy its .ics link again and paste it here.";
      return jsonError(reason, 422);
    }

    const connection = await prisma.icsCalendarConnection.create({
      data: { userId: user.id, provider: body.provider, label: body.label, icsUrl: encryptSecret(icsUrl), lastSyncedAt: new Date() },
    });
    return NextResponse.json({ id: connection.id, ok: true }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
