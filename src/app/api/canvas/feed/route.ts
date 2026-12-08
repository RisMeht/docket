import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireUser, handleApiError, jsonError } from "@/lib/api-helpers";
import { hitAll, tooMany } from "@/lib/rate-limit";
import { connectCanvasFeed, FeedLinkError } from "@/lib/canvas/ical-sync";

export const maxDuration = 60;

const body = z.object({ feedUrl: z.string().trim().min(10).max(600) });

/** Connects Canvas from its Calendar Feed link (see lib/canvas/ical-sync). */
export async function POST(request: NextRequest) {
  try {
    const user = await requireUser();
    const limit = await hitAll([[`canvas-feed:${user.id}`, 12, 600]]);
    if (!limit.ok) return tooMany(limit.retryAfter, "That's a lot of tries. Give it a minute.");
    const { feedUrl } = body.parse(await request.json());
    try {
      const result = await connectCanvasFeed(user.id, feedUrl);
      return NextResponse.json({ ok: true, coursesFound: result.courses, assignmentsFound: result.assignments, host: result.host });
    } catch (err) {
      if (err instanceof FeedLinkError) return jsonError(err.message, 422);
      throw err;
    }
  } catch (err) {
    return handleApiError(err);
  }
}
