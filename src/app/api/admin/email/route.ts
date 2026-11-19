import { NextRequest, NextResponse } from "next/server";
import { siteUrl } from "@/lib/site-url";
import { requireAdmin } from "@/lib/admin";
import { handleApiError, jsonError } from "@/lib/api-helpers";
import { prisma } from "@/lib/prisma";
import { emailProviderLabel, isEmailConfigured } from "@/lib/email";
import { TEMPLATES, RECIPIENT_SELECT, sendTemplateToUsers } from "@/lib/email-campaigns";
import { audience, campaignSchema } from "@/lib/email-audience";

// Sending one at a time over SMTP takes a while for a big audience.
export const maxDuration = 300;

/** Addresses typed in by the admin that don't belong to an account. */
function extraRecipients(emails: string[] = []) {
  return [...new Set(emails)].map((email) => ({ id: `extra:${email}`, name: "", email, notificationEmail: null, timezone: "America/Los_Angeles" }));
}

export async function GET() {
  try {
    await requireAdmin();
    const campaigns = await prisma.emailCampaign.findMany({ orderBy: { createdAt: "desc" }, take: 30 });
    return NextResponse.json({ campaigns, configured: isEmailConfigured(), provider: emailProviderLabel() });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(request: NextRequest) {
  try {
    const admin = await requireAdmin();
    const b = campaignSchema.parse(await request.json());
    if (!isEmailConfigured()) return jsonError("No email provider is set up on this server", 503);
    const appUrl = siteUrl(request.nextUrl.origin);
    const fields = { ...b.fields, ctaUrl: b.fields.ctaUrl || undefined };

    if (b.test) {
      const me = await prisma.user.findUniqueOrThrow({ where: { id: admin.id }, select: RECIPIENT_SELECT });
      const r = await sendTemplateToUsers(b.template, [me], appUrl, fields);
      if (!r.sent) return jsonError(`Test not sent: ${r.results[0]?.error ?? "unknown error"}`, 422);
      return NextResponse.json({ sent: 1, skipped: 0 });
    }

    const users = [...(await audience(b.segment, b.userIds)), ...extraRecipients(b.extraEmails)];
    const r = await sendTemplateToUsers(b.template, users, appUrl, fields);
    const subject = fields.subject || TEMPLATES[b.template].label;
    await prisma.emailCampaign.create({
      data: { template: b.template, subject, audience: b.segment === "users" ? `${users.length} selected` : b.segment, sent: r.sent, skipped: r.skipped },
    });
    return NextResponse.json({ sent: r.sent, skipped: r.skipped, results: r.results });
  } catch (err) {
    return handleApiError(err);
  }
}
