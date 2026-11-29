import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/admin";
import { handleApiError, jsonError } from "@/lib/api-helpers";
import { adminTablesReady } from "@/lib/admin-tables";
import { ADMIN_PREFS_KEY, adminPrefsSchema } from "@/lib/admin-prefs";
import { readAdminPrefs } from "@/lib/admin-prefs-server";

/** The admin's own layout: Home widgets, saved directory views and how
 * dense lists are. Stored as one SiteFlag row (no schema change), so it
 * follows the admin from the laptop to the phone. */
export async function GET() {
  try {
    await requireAdmin();
    return NextResponse.json({ prefs: await readAdminPrefs() });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PUT(request: NextRequest) {
  try {
    await requireAdmin();
    if (!(await adminTablesReady())) return jsonError("Admin tables aren't ready", 503);
    const raw = await request.text();
    if (raw.length > 40_000) return jsonError("That's too much to save", 413);
    const prefs = adminPrefsSchema.parse(JSON.parse(raw));
    const value = JSON.stringify(prefs);
    await prisma.siteFlag.upsert({ where: { key: ADMIN_PREFS_KEY }, create: { key: ADMIN_PREFS_KEY, value }, update: { value } });
    return NextResponse.json({ prefs });
  } catch (err) {
    if (err instanceof z.ZodError || err instanceof SyntaxError) return jsonError("Those settings don't look right", 422);
    return handleApiError(err);
  }
}
