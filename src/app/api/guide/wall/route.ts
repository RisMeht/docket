import { NextResponse } from "next/server";
import { requireUser, handleApiError } from "@/lib/api-helpers";
import { prisma } from "@/lib/prisma";
import { ADMIN_EMAIL } from "@/lib/admin";
import { guideTierFromJson } from "@/lib/guide";
import { displayName } from "@/lib/rewards/league-rules";

/** The OG wall: Rishaan and the (up to 3) OG Guides, first names only.
 * Any signed-in student can see it, so they know what to aim for. */
export async function GET() {
  try {
    await requireUser();
    const [founder, ogs] = await Promise.all([
      prisma.user.findUnique({ where: { email: ADMIN_EMAIL }, select: { name: true } }),
      prisma.user.findMany({ where: { isActive: true, workspaceEmoji: { contains: '"og"' } }, select: { name: true, workspaceEmoji: true, email: true } }),
    ]);
    const og = ogs
      .filter((u) => u.email.toLowerCase() !== ADMIN_EMAIL && guideTierFromJson(u.workspaceEmoji) === "og")
      .map((u) => displayName(u.name))
      .slice(0, 3);
    return NextResponse.json({ founder: founder ? displayName(founder.name).split(" ")[0] : "Rishaan", og });
  } catch (err) {
    return handleApiError(err);
  }
}
