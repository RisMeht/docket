import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/admin";
import { handleApiError } from "@/lib/api-helpers";
import { revalidatePath, revalidateTag } from "next/cache";
import { loadSiteSettings, SITE_SETTINGS_TAG } from "@/lib/site-settings";
import { prisma } from "@/lib/prisma";

export async function GET() {
  try {
    await requireAdmin();
    const settings = await loadSiteSettings();
    return NextResponse.json({ settings });
  } catch (err) {
    return handleApiError(err);
  }
}

const patchSchema = z.object({
  maintenanceMode: z.boolean().optional(),
  maintenanceMessage: z.string().trim().max(2000).nullable().optional(),
});

export async function PATCH(request: NextRequest) {
  try {
    await requireAdmin();
    await loadSiteSettings(); // ensure the singleton row exists before updating
    const body = patchSchema.parse(await request.json());
    const settings = await prisma.siteSettings.update({ where: { id: "singleton" }, data: body });
    revalidateTag(SITE_SETTINGS_TAG, { expire: 0 });
    revalidatePath("/");
    return NextResponse.json({ settings });
  } catch (err) {
    return handleApiError(err);
  }
}
