import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { ADMIN_EMAIL, requireAdmin } from "@/lib/admin";
import { handleApiError, jsonError } from "@/lib/api-helpers";
import { syncCanvasForUser } from "@/lib/canvas/sync";
import { sendPush, hasPush } from "@/lib/push";
import { audit } from "@/lib/admin-tables";
import { setGuide } from "@/lib/guide";

const schema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("sync") }),
  z.object({ action: z.literal("push"), title: z.string().trim().min(1).max(120), body: z.string().trim().max(400).default("") }),
  z.object({ action: z.literal("deactivate") }),
  z.object({ action: z.literal("reactivate") }),
  z.object({ action: z.literal("signout") }),
  z.object({ action: z.literal("guide"), on: z.boolean() }),
]);

/** One-click admin actions on a single student (each one is audited). */
export async function POST(request: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  try {
    await requireAdmin();
    const { id } = await ctx.params;
    const body = schema.parse(await request.json());
    const user = await prisma.user.findUnique({ where: { id }, select: { id: true, name: true, email: true } });
    if (!user) return jsonError("Not found", 404);
    const isAdminAccount = user.email.toLowerCase() === ADMIN_EMAIL;

    switch (body.action) {
      case "sync": {
        const r = await syncCanvasForUser(id);
        await audit("force_sync", id, r.status === "error" ? `error: ${r.errorMessage}` : `ok, ${r.created} new`);
        return NextResponse.json({ ok: r.status !== "error", result: r });
      }
      case "push": {
        if (!(await hasPush(id))) return jsonError(`${user.name} hasn't turned on notifications on any device`, 409);
        const sent = await sendPush(id, { title: body.title, body: body.body, url: "/today", tag: "admin" });
        await audit("push", id, body.title);
        return NextResponse.json({ ok: true, devices: sent });
      }
      case "deactivate":
      case "reactivate": {
        if (isAdminAccount) return jsonError("That's your admin account", 400);
        await prisma.user.update({ where: { id }, data: { isActive: body.action === "reactivate" } });
        if (body.action === "deactivate") await prisma.tabPresence.deleteMany({ where: { userId: id } });
        await audit(body.action, id);
        return NextResponse.json({ ok: true });
      }
      case "guide": {
        await setGuide(id, body.on);
        await audit(body.on ? "guide_on" : "guide_off", id);
        if (body.on) {
          const title = "You're now a Docket Guide";
          const text = "Thanks for sticking with Docket. You now have a Guide mark and a Guide desk in Settings, and your ideas and bug reports go straight to the top.";
          await prisma.adminNotification.create({ data: { userId: id, batchId: `guide:${Date.now()}`, title, body: text } });
          if (await hasPush(id)) await sendPush(id, { title, body: text, url: "/settings", tag: "guide" });
        }
        return NextResponse.json({ ok: true });
      }
      case "signout": {
        // Ends live tabs; sessions are stateless JWTs, so the real lock-out
        // is deactivate. This just clears "online now".
        await prisma.tabPresence.deleteMany({ where: { userId: id } });
        await audit("clear_presence", id);
        return NextResponse.json({ ok: true });
      }
    }
  } catch (err) {
    return handleApiError(err);
  }
}
