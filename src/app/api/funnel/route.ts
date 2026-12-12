import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireUser, handleApiError } from "@/lib/api-helpers";
import { prisma } from "@/lib/prisma";
import { FUNNEL_STEPS, withFunnelEnv, withFunnelSteps } from "@/lib/account-state";
import { browserKind, deviceKind } from "@/lib/ua-kind";

const body = z.object({
  steps: z.array(z.enum(FUNNEL_STEPS)).min(1).max(5),
  reason: z.string().regex(/^[a-z0-9_-]{1,40}$/).optional(),
  touch: z.number().int().min(0).max(20).optional(),
});

/**
 * One Canvas-connect step happened (first time only is kept), so the funnel
 * in Admin > Health stays measurable. Stores only step names, times, a short
 * error code and the device and browser kind: no URLs, keys or school data.
 */
export async function POST(request: NextRequest) {
  try {
    const user = await requireUser();
    const { steps, reason, touch } = body.parse(await request.json());
    const row = await prisma.user.findUnique({ where: { id: user.id }, select: { workspaceEmoji: true } });
    const ua = request.headers.get("user-agent") ?? "";
    let raw = row?.workspaceEmoji ?? null;
    const withEnv = withFunnelEnv(raw, { device: deviceKind(ua, touch ?? 0), browser: browserKind(ua) });
    if (withEnv) raw = withEnv;
    const next = withFunnelSteps(raw, steps, Date.now(), reason);
    if (next ?? withEnv) await prisma.user.update({ where: { id: user.id }, data: { workspaceEmoji: next ?? withEnv } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error);
  }
}
