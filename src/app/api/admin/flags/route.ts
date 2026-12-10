import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/admin";
import { handleApiError, jsonError } from "@/lib/api-helpers";
import { ROLLOUT_KEYS, parseRollout, setEveryone, type RolloutKey } from "@/lib/rollouts";
import { ADMIN_TABLE_NAMES, adminTablesReady, audit, clearFlagCache, ensureAdminTables, FLAG_DEFAULTS, siteFlags } from "@/lib/admin-tables";

export async function GET() {
  try {
    await requireAdmin();
    return NextResponse.json({ flags: await siteFlags(), rollouts: await rollouts(), tablesReady: await adminTablesReady(), tables: ADMIN_TABLE_NAMES });
  } catch (err) {
    return handleApiError(err);
  }
}

async function rollouts(): Promise<Record<RolloutKey, boolean>> {
  const rows = await prisma.siteFlag.findMany({ where: { key: { in: ROLLOUT_KEYS } } }).catch(() => []);
  return Object.fromEntries(ROLLOUT_KEYS.map((k) => [k, parseRollout(rows.find((r) => r.key === k)?.value).everyone])) as Record<RolloutKey, boolean>;
}

const schema = z
  .object({ key: z.enum(Object.keys(FLAG_DEFAULTS) as [keyof typeof FLAG_DEFAULTS]), value: z.boolean() })
  .or(z.object({ rollout: z.enum(ROLLOUT_KEYS as [RolloutKey, ...RolloutKey[]]), everyone: z.boolean() }))
  .or(z.object({ ensureTables: z.literal(true) }));

export async function PATCH(request: NextRequest) {
  try {
    await requireAdmin();
    const b = schema.parse(await request.json());
    if ("ensureTables" in b) {
      await ensureAdminTables();
      return NextResponse.json({ ok: true });
    }
    if ("rollout" in b) {
      // Keeps the email list; the feature's own 60 s cache picks it up.
      const row = await prisma.siteFlag.findUnique({ where: { key: b.rollout } });
      const value = setEveryone(row?.value, b.everyone);
      await prisma.siteFlag.upsert({ where: { key: b.rollout }, create: { key: b.rollout, value }, update: { value } });
      await audit("flag", null, `${b.rollout} → ${b.everyone ? "everyone" : "admins and listed"}`);
      return NextResponse.json({ flags: await siteFlags(), rollouts: await rollouts() });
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
