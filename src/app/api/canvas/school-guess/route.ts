import { NextResponse } from "next/server";
import { requireUser, handleApiError } from "@/lib/api-helpers";
import { prisma } from "@/lib/prisma";
import { emailDomain, personalDomain } from "@/lib/school-detect";

/**
 * The Canvas most students with the same school email domain connected
 * (2 or more), so the School step offers the right one. Guessing from the
 * domain's name alone sent Providence students to another district's Canvas.
 * Only a school's Canvas address comes back, never anyone's details.
 */
export async function GET() {
  try {
    const user = await requireUser();
    const domain = emailDomain(user.email);
    if (!domain || personalDomain(domain) || domain.endsWith("docket.local")) return NextResponse.json({ host: null });
    const rows = await prisma.canvasConnection.groupBy({
      by: ["baseUrl"],
      where: { userId: { not: user.id }, user: { OR: [{ email: { endsWith: `@${domain}` } }, { email: { endsWith: `.${domain}` } }] } },
      _count: { _all: true },
      orderBy: { _count: { baseUrl: "desc" } },
      take: 1,
    });
    const top = rows[0];
    const host = top && top._count._all >= 2 ? top.baseUrl.replace(/^https?:\/\//, "").replace(/\/.*$/, "") : null;
    return NextResponse.json({ host }, { headers: { "Cache-Control": "private, max-age=3600" } });
  } catch (error) {
    return handleApiError(error);
  }
}
