import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/admin";
import { handleApiError } from "@/lib/api-helpers";

function readJson(raw: string | null): Record<string, unknown> {
  try {
    const v: unknown = JSON.parse(raw ?? "null");
    return v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

/** Which features students actually use, as a share of active accounts. */
export async function GET() {
  try {
    await requireAdmin();
    const [users, pushUsers, ics, google, canvas] = await Promise.all([
      prisma.user.findMany({ where: { isActive: true }, select: { id: true, workspaceEmoji: true, workspaceGroupId: true, emailNotificationsEnabled: true, weeklySummaryEnabled: true, notificationEmail: true } }),
      prisma.pushSubscription.findMany({ select: { userId: true }, distinct: ["userId"] }),
      prisma.icsCalendarConnection.findMany({ select: { userId: true }, distinct: ["userId"] }),
      prisma.googleCalendarConnection.findMany({ select: { userId: true } }),
      prisma.canvasConnection.findMany({ select: { userId: true, connectionSource: true, encryptedToken: true } }),
    ]);
    const total = users.length;
    const settings = users.map((u) => readJson(u.workspaceEmoji));
    const count = (f: (s: Record<string, unknown>, i: number) => boolean) => settings.filter(f).length;
    const familyWith = settings.map((s) => s.family as { digest?: boolean; emails?: unknown[] } | undefined);
    const rows = [
      { id: "canvas-token", label: "Canvas connected with a token", group: "Canvas", n: canvas.filter((c) => c.encryptedToken).length },
      { id: "canvas-ext", label: "Canvas through the extension", group: "Canvas", n: canvas.filter((c) => !c.encryptedToken || c.connectionSource === "extension").length },
      { id: "readonly", label: "Read-only Canvas mode", group: "Canvas", n: count((s) => s.canvasReadOnly === true) },
      { id: "push", label: "Push notifications on", group: "Reach", n: pushUsers.length },
      { id: "email-morning", label: "Morning email on", group: "Reach", n: users.filter((u) => u.emailNotificationsEnabled).length },
      { id: "email-weekly", label: "Weekly recap on", group: "Reach", n: users.filter((u) => u.weeklySummaryEnabled).length },
      { id: "notify", label: "Customized notification settings", group: "Reach", n: count((s) => s.notify !== undefined) },
      { id: "google", label: "Google Calendar connected", group: "Calendars", n: google.length },
      { id: "ics", label: "iCal calendars added", group: "Calendars", n: ics.length },
      { id: "feed", label: "Docket calendar link made", group: "Calendars", n: count((s) => typeof s.calendarFeedKey === "string") },
      { id: "family", label: "Family view link", group: "Family", n: familyWith.filter(Boolean).length },
      { id: "family-digest", label: "Family weekly email on", group: "Family", n: familyWith.filter((f) => f?.digest).length },
      { id: "workspaces", label: "In a workspace group", group: "Other", n: users.filter((u) => u.workspaceGroupId).length },
      { id: "guides", label: "Docket Guides", group: "Other", n: count((s) => s.guide !== undefined) },
      { id: "ref-joined", label: "Joined through an invite", group: "Invites", n: count((s) => !!(s.referral as { by?: unknown } | undefined)?.by) },
      { id: "ref-paid", label: "Invites that paid out", group: "Invites", n: count((s) => typeof (s.referral as { paidAt?: unknown } | undefined)?.paidAt === "string" && (s.referral as { paidAt: string }).paidAt !== "blocked") },
      { id: "ref-sharers", label: "Students who invited someone", group: "Invites", n: new Set(settings.map((s) => (s.referral as { by?: { userId?: string } } | undefined)?.by?.userId).filter(Boolean)).size },
    ];
    return NextResponse.json({ total, rows });
  } catch (err) {
    return handleApiError(err);
  }
}
