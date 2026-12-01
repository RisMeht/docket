import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/admin";
import { handleApiError } from "@/lib/api-helpers";
import { audit } from "@/lib/admin-tables";
import { readShopConfig, saveShopConfig } from "@/lib/rewards/shop-config-server";

/* The admin's Shop setup: GET returns it with how many students own each
   piece; PUT saves the whole setup (normalized, so a bad save can't break
   the Shop) and logs it. */

export async function GET() {
  try {
    await requireAdmin();
    const [config, rows] = await Promise.all([
      readShopConfig(),
      prisma.$queryRawUnsafe<{ unlocked: string }[]>(`SELECT "unlocked" FROM "RewardState"`).catch(() => []),
    ]);
    const owners: Record<string, number> = {};
    for (const r of rows) {
      let ids: unknown = [];
      try {
        ids = JSON.parse(r.unlocked);
      } catch {}
      if (Array.isArray(ids)) for (const id of new Set(ids)) if (typeof id === "string") owners[id] = (owners[id] ?? 0) + 1;
    }
    return NextResponse.json({ config, owners, students: rows.length });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PUT(req: Request) {
  try {
    await requireAdmin();
    const body = await req.json().catch(() => null);
    const config = await saveShopConfig(body?.config);
    await audit("shop_config", null, `${Object.keys(config.overrides).length} changes, ${config.items.length} custom pieces, ${config.collections.length} collections${body?.note ? `: ${String(body.note).slice(0, 200)}` : ""}`);
    return NextResponse.json({ config });
  } catch (err) {
    return handleApiError(err);
  }
}
