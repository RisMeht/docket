import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { TEMPLATES, RECIPIENT_SELECT, type TemplateId } from "@/lib/email-campaigns";

const DAY = 86_400_000;

export const SEGMENTS = ["all", "active7", "dormant14", "never_used", "no_canvas", "canvas_stale", "users"] as const;

export const campaignSchema = z.object({
  template: z.enum(Object.keys(TEMPLATES) as [TemplateId, ...TemplateId[]]),
  segment: z.enum(SEGMENTS),
  userIds: z.array(z.string()).max(5000).optional(),
  extraEmails: z.array(z.string().trim().toLowerCase().email()).max(500).optional(),
  fields: z
    .object({
      subject: z.string().max(200).optional(),
      message: z.string().max(5000).optional(),
      items: z.array(z.string().max(300)).max(12).optional(),
      ctaLabel: z.string().max(60).optional(),
      ctaUrl: z.string().url().max(500).optional().or(z.literal("")),
    })
    .default({}),
  test: z.boolean().default(false),
});

export async function audience(segment: (typeof SEGMENTS)[number], userIds?: string[]) {
  const now = Date.now();
  const base = { isActive: true };
  switch (segment) {
    case "all":
      return prisma.user.findMany({ where: base, select: RECIPIENT_SELECT });
    case "active7":
      return prisma.user.findMany({ where: { ...base, lastActiveAt: { gte: new Date(now - 7 * DAY) } }, select: RECIPIENT_SELECT });
    case "dormant14":
      return prisma.user.findMany({
        where: { ...base, OR: [{ lastActiveAt: { lt: new Date(now - 14 * DAY) } }, { lastActiveAt: null, createdAt: { lt: new Date(now - 14 * DAY) } }] },
        select: RECIPIENT_SELECT,
      });
    case "never_used":
      return prisma.user.findMany({ where: { ...base, lastActiveAt: null }, select: RECIPIENT_SELECT });
    case "no_canvas":
      return prisma.user.findMany({ where: { ...base, canvasConnection: null }, select: RECIPIENT_SELECT });
    case "canvas_stale":
      return prisma.user.findMany({
        where: {
          ...base,
          canvasConnection: {
            connectionSource: { not: "extension" },
            OR: [{ lastSyncStatus: "error" }, { lastSyncedAt: { lt: new Date(now - 3 * DAY) } }, { lastSyncedAt: null }],
          },
        },
        select: RECIPIENT_SELECT,
      });
    case "users":
      return prisma.user.findMany({ where: { id: { in: userIds ?? [] } }, select: RECIPIENT_SELECT });
  }
}

