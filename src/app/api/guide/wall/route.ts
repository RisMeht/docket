import { NextResponse } from "next/server";
import { requireUser, handleApiError } from "@/lib/api-helpers";
import { prisma } from "@/lib/prisma";
import { ADMIN_EMAIL } from "@/lib/admin";
import { guideFromJson, guideTierFromJson, pathFor } from "@/lib/guide";
import { referralFromJson } from "@/lib/referral";
import { displayName } from "@/lib/rewards/league-rules";

const DAY = 86_400_000;

/** The OG wall (Rishaan and the up to 3 OG Guides, first names only), how
 * many Guides there are, and the signed-in student's own path to the next
 * tier. Any signed-in student can see it, so they know what to aim for. */
export async function GET() {
  try {
    const user = await requireUser();
    const since14 = new Date(Date.now() - 14 * DAY).toISOString().slice(0, 10);
    const [founder, guides, days, recent, students] = await Promise.all([
      prisma.user.findUnique({ where: { email: ADMIN_EMAIL }, select: { name: true } }),
      prisma.user.findMany({ where: { isActive: true, workspaceEmoji: { contains: '"guide"' } }, select: { name: true, workspaceEmoji: true, email: true } }),
      prisma.userActivityDay.count({ where: { userId: user.id } }),
      prisma.userActivityDay.count({ where: { userId: user.id, day: { gte: since14 } } }),
      prisma.user.count({ where: { isActive: true, NOT: { passwordHash: { startsWith: "workspace:" } } } }),
    ]);
    const tiers = guides.filter((u) => u.email.toLowerCase() !== ADMIN_EMAIL).map((u) => ({ name: u.name, tier: guideTierFromJson(u.workspaceEmoji) }));
    const og = tiers.filter((u) => u.tier === "og").map((u) => displayName(u.name)).slice(0, 3);
    const age = Math.max(1, Math.ceil((Date.now() - user.createdAt.getTime()) / DAY));
    return NextResponse.json({
      founder: founder ? displayName(founder.name).split(" ")[0] : "Rishaan",
      og,
      counts: { rising: tiers.filter((u) => u.tier === "rising").length, guide: tiers.filter((u) => u.tier === "guide").length, og: og.length },
      // How rare it is: Guides out of every student on Docket.
      students,
      path: pathFor(guideTierFromJson(user.workspaceEmoji), { age, days, recent, invites: referralFromJson(user.workspaceEmoji).paid ?? 0, chests: guideFromJson(user.workspaceEmoji)?.chests ?? 0 }),
    });
  } catch (err) {
    return handleApiError(err);
  }
}
