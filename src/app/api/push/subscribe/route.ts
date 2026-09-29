import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireUser, handleApiError } from "@/lib/api-helpers";
import { prisma } from "@/lib/prisma";

const schema = z.object({
  endpoint: z.string().url().max(2000),
  keys: z.object({ p256dh: z.string().max(200), auth: z.string().max(100) }),
});

/** Saves this device's push subscription (re-subscribing just updates it). */
export async function POST(request: NextRequest) {
  try {
    const user = await requireUser();
    const sub = schema.parse(await request.json());
    const userAgent = request.headers.get("user-agent")?.slice(0, 300) ?? null;
    await prisma.pushSubscription.upsert({
      where: { endpoint: sub.endpoint },
      create: { userId: user.id, endpoint: sub.endpoint, p256dh: sub.keys.p256dh, auth: sub.keys.auth, userAgent },
      update: { userId: user.id, p256dh: sub.keys.p256dh, auth: sub.keys.auth, userAgent },
    });
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const user = await requireUser();
    const { endpoint } = z.object({ endpoint: z.string().max(2000) }).parse(await request.json());
    await prisma.pushSubscription.deleteMany({ where: { userId: user.id, endpoint } });
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
