import { NextRequest, NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-helpers";
import { canvasConnectSchema } from "@/lib/validations";
import { normalizeCanvasBaseUrl, validateCanvasConnection } from "@/lib/canvas/client";
import { connectCanvasAccount } from "@/lib/canvas/connect";
import { DETECTED_TIMEZONE } from "@/lib/format";
import { clientIp, hit, tooMany } from "@/lib/rate-limit";

export const maxDuration = 60;

/**
 * "Continue with Canvas", manual-token path: for any school that hasn't
 * registered Docket's OAuth2 Developer Key (see src/lib/canvas/oauth.ts
 * and the /api/auth/canvas/oauth route for the flow that skips this),
 * authenticates by validating a personal access token against the
 * school's Canvas instance directly instead — same trust anchor, just a
 * manual token instead of a redirect-and-approve flow.
 */
export async function POST(request: NextRequest) {
  try {
    const limit = await hit(`canvas-login-ip:${clientIp(request)}`, 15, 900);
    if (!limit.ok) return tooMany(limit.retryAfter);
    const raw = await request.json();
    const body = canvasConnectSchema.parse(raw);
    const timezone: string = typeof raw?.timezone === "string" && raw.timezone.length > 0 ? raw.timezone : DETECTED_TIMEZONE;
    const self = await validateCanvasConnection(normalizeCanvasBaseUrl(body.baseUrl), body.token);
    const baseUrl = self.baseUrl;

    const result = await connectCanvasAccount(
      { baseUrl, canvasUserId: String(self.id), canvasName: self.name, accessToken: body.token, timezone },
      "canvas"
    );

    return NextResponse.json({ isNew: result.isNew, canvasName: result.canvasName, sync: result.sync });
  } catch (err) {
    return handleApiError(err);
  }
}
