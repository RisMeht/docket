import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { syncCanvasForUser } from "@/lib/canvas/sync";

export const maxDuration = 300;

/**
 * Triggered by Vercel Cron (see vercel.json). Re-syncs every user with a
 * Canvas connection so due-date changes, new assignments, and grade/status
 * updates show up without the user manually refreshing.
 */
export async function GET(request: NextRequest) {
  const auth = request.headers.get("authorization");
  if (auth !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const connections = await prisma.canvasConnection.findMany({ select: { userId: true } });

  const results = await Promise.allSettled(connections.map((c) => syncCanvasForUser(c.userId)));

  const succeeded = results.filter((r) => r.status === "fulfilled" && r.value.status === "success").length;
  const failed = results.length - succeeded;

  return NextResponse.json({ total: results.length, succeeded, failed });
}
