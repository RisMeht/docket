import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/admin";
import { handleApiError, jsonError } from "@/lib/api-helpers";
import { adminTablesReady, audit } from "@/lib/admin-tables";
import { TEMPLATES_KEY, savedTemplatesSchema } from "@/lib/broadcast-templates";

/** The admin's own saved templates (built-in ones live in code). One
 * SiteFlag row, so no schema change. */
export async function GET() {
  try {
    await requireAdmin();
    if (!(await adminTablesReady())) return NextResponse.json({ templates: [] });
    const row = await prisma.siteFlag.findUnique({ where: { key: TEMPLATES_KEY } });
    const parsed = savedTemplatesSchema.safeParse(row ? JSON.parse(row.value) : []);
    return NextResponse.json({ templates: parsed.success ? parsed.data : [] });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PUT(request: NextRequest) {
  try {
    await requireAdmin();
    if (!(await adminTablesReady())) return jsonError("Admin tables aren't ready", 503);
    const raw = await request.text();
    if (raw.length > 200_000) return jsonError("That's too much to save", 413);
    const templates = savedTemplatesSchema.parse(JSON.parse(raw).templates);
    const value = JSON.stringify(templates);
    await prisma.siteFlag.upsert({ where: { key: TEMPLATES_KEY }, create: { key: TEMPLATES_KEY, value }, update: { value } });
    await audit("templates", null, `${templates.length} saved templates`);
    return NextResponse.json({ templates });
  } catch (err) {
    if (err instanceof z.ZodError || err instanceof SyntaxError) return jsonError("Those templates don't look right", 422);
    return handleApiError(err);
  }
}
