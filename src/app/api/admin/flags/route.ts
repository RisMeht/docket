import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/admin";
import { handleApiError, jsonError } from "@/lib/api-helpers";
import { ADMIN_TABLE_NAMES, adminTablesReady, audit, clearFlagCache, ensureAdminTables, FLAG_DEFAULTS, siteFlags } from "@/lib/admin-tables";

export async function GET() {
  try {
    await requireAdmin();
    return NextResponse.json({ flags: await siteFlags(), tablesReady: await adminTablesReady(), tables: ADMIN_TABLE_NAMES });
  } catch (err) {
    return handleApiError(err);
  }
}

const schema = z.object({ key: z.enum(Object.keys(FLAG_DEFAULTS) as [keyof typeof FLAG_DEFAULTS]), value: z.boolean() }).or(z.object({ ensureTables: z.literal(true) }));

export async function PATCH(request: NextRequest) {
  try {
    await requireAdmin();
    const b = schema.parse(await request.json());
    if ("ensureTables" in b) {
      await ensureAdminTables();
      return NextResponse.json({ ok: true });
    }
    if (!(await adminTablesReady())) return jsonError("Admin tables aren't ready", 503);
    await prisma.siteFlag.upsert({ where: { key: b.key }, create: { key: b.key, value: String(b.value) }, update: { value: String(b.value) } });
    clearFlagCache();
    await audit("flag", null, `${b.key} → ${b.value ? "on" : "off"}`);
    return NextResponse.json({ flags: await siteFlags() });
  } catch (err) {
    return handleApiError(err);
  }
}
