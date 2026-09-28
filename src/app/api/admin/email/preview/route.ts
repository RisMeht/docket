import { NextRequest, NextResponse } from "next/server";
import { siteUrl } from "@/lib/site-url";
import { requireAdmin } from "@/lib/admin";
import { handleApiError } from "@/lib/api-helpers";
import { prisma } from "@/lib/prisma";
import { buildEmail, RECIPIENT_SELECT, deliverableAddress } from "@/lib/email-campaigns";
import { audience, campaignSchema } from "@/lib/email-audience";

/** Renders the email as one real recipient would get it (the first user in
 * the audience, falling back to the admin), plus the audience size. */
export async function POST(request: NextRequest) {
  try {
    const admin = await requireAdmin();
    const b = campaignSchema.parse(await request.json());
    const users = await audience(b.segment, b.userIds);
    const sample = users[0] ?? (await prisma.user.findUniqueOrThrow({ where: { id: admin.id }, select: RECIPIENT_SELECT }));
    const built = await buildEmail(b.template, sample, siteUrl(request.nextUrl.origin), {
      ...b.fields,
      ctaUrl: b.fields.ctaUrl || undefined,
    });
    return NextResponse.json({
      subject: built?.subject ?? "",
      html: built?.html ?? "",
      sampleName: sample.name,
      recipients: users.length + (b.extraEmails?.length ?? 0),
      deliverable: users.filter((u) => deliverableAddress(u)).length + (b.extraEmails?.length ?? 0),
      missing: users.filter((u) => !deliverableAddress(u)).map((u) => u.name),
    });
  } catch (err) {
    return handleApiError(err);
  }
}
