import { NextRequest, NextResponse } from "next/server";
import { siteUrl } from "@/lib/site-url";
import { z } from "zod";
import { requireUser, handleApiError, jsonError } from "@/lib/api-helpers";
import { isEmailConfigured } from "@/lib/email";
import { buildEmail, deliverableAddress } from "@/lib/email-campaigns";
import { sendEmail } from "@/lib/email";

const body = z.object({ kind: z.enum(["day_ahead", "weekly"]) });

/** "Email me this now" from Settings. */
export async function POST(request: NextRequest) {
  try {
    const user = await requireUser();
    const { kind } = body.parse(await request.json());
    if (!isEmailConfigured()) return jsonError("Email isn't configured on this server", 503);
    const to = deliverableAddress(user);
    if (!to) return jsonError("Add an email address to send to first", 422);
    const built = await buildEmail(kind, user, siteUrl(request.nextUrl.origin));
    if (!built) return jsonError("Nothing to send", 422);
    await sendEmail({ to, subject: built.subject, html: built.html, userId: user.id });
    return NextResponse.json({ ok: true, to });
  } catch (err) {
    return handleApiError(err);
  }
}
