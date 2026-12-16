import { deleteAllScanBackups } from "@/lib/scan-backup-server";
import { NextRequest, NextResponse } from "next/server";
import { requireUser, handleApiError } from "@/lib/api-helpers";
import { prisma } from "@/lib/prisma";
import { userUpdateSchema } from "@/lib/validations";
import { z } from "zod";
import { jsonError } from "@/lib/api-helpers";
import { clearSessionCookie } from "@/lib/auth";
import { isAdminEmail } from "@/lib/admin";
import { adminTablesReady } from "@/lib/admin-tables";

export async function PATCH(request: NextRequest) {
  try {
    const user = await requireUser();
    const body = userUpdateSchema.parse(await request.json());
    const updated = await prisma.user.update({
      where: { id: user.id },
      data: { ...body, ...(body.notificationEmail !== undefined ? { notificationEmail: body.notificationEmail || null } : {}) },
    });
    return NextResponse.json({ id: updated.id, name: updated.name, email: updated.email, timezone: updated.timezone });
  } catch (err) {
    return handleApiError(err);
  }
}

/**
 * Deletes the account and everything stored with it: classes, assignments,
 * tasks, notes, calendars, connections, rewards and any extra workspaces.
 * The student types their email to confirm. Nothing is kept.
 */
export async function DELETE(request: NextRequest) {
  try {
    const user = await requireUser();
    const { confirm } = z.object({ confirm: z.string().max(300) }).parse(await request.json());
    // Canvas sign-in accounts have a made-up address, so they type a phrase.
    const phrase = user.email.endsWith("@docket.local") ? "delete my account" : user.email.toLowerCase();
    if (confirm.trim().toLowerCase() !== phrase) return jsonError("That doesn't match. Type it exactly to confirm.", 422);
    if (isAdminEmail(user.email)) return jsonError("The admin account can't be deleted from here.", 403);
    if (user.passwordHash.startsWith("workspace:")) return jsonError("Switch to your main account to delete it.", 400);

    // Extra workspaces belong to this person too.
    const extras = user.workspaceGroupId
      ? await prisma.user.findMany({ where: { workspaceGroupId: user.workspaceGroupId, passwordHash: { startsWith: "workspace:" } }, select: { id: true } })
      : [];
    const ids = [user.id, ...extras.map((e) => e.id)];

    // Tables created on demand (no foreign keys), then the Prisma ones that
    // don't cascade, then the accounts themselves (the rest cascades).
    const sqlite = (process.env.DATABASE_URL ?? "").startsWith("file:");
    const list = ids.map((_, i) => (sqlite ? "?" : `$${i + 1}`)).join(",");
    for (const table of ["RewardState", "RewardBoard"]) {
      await prisma.$executeRawUnsafe(`DELETE FROM "${table}" WHERE "userId" IN (${list})`, ...ids).catch(() => {});
    }
    // Scan backups (lib/scan-backup-server.ts).
    // Not caught: if they can't be deleted, the account isn't either, so it can be tried again.
    for (const id of ids) await deleteAllScanBackups(id);
    if (await adminTablesReady()) {
      await Promise.all([
        prisma.aiUsage.deleteMany({ where: { userId: { in: ids } } }),
        prisma.pageView.deleteMany({ where: { userId: { in: ids } } }),
        prisma.adminMessage.deleteMany({ where: { userId: { in: ids } } }),
        prisma.broadcastView.deleteMany({ where: { userId: { in: ids } } }),
        prisma.adminUserNote.deleteMany({ where: { userId: { in: ids } } }),
      ]).catch(() => {});
    }
    await prisma.user.deleteMany({ where: { id: { in: ids } } });
    await clearSessionCookie();
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
