import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { ADMIN_EMAIL, requireAdmin } from "@/lib/admin";
import { handleApiError, jsonError } from "@/lib/api-helpers";
import { syncCanvasForUser } from "@/lib/canvas/sync";
import { sendPush, hasPush } from "@/lib/push";
import { audit } from "@/lib/admin-tables";
import { OG_SEATS, TIERS, guideTierFromJson, setGuide, tierRank, updateGuide, type GuideTier } from "@/lib/guide";
import { grantFreezes, grantGems, grantItem } from "@/lib/rewards/server";
import { moveTier } from "@/lib/rewards/league";
import { itemById } from "@/lib/rewards/catalog";
import { LEAGUES } from "@/lib/rewards/engine";

const schema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("sync") }),
  z.object({ action: z.literal("push"), title: z.string().trim().min(1).max(120), body: z.string().trim().max(400).default("") }),
  z.object({ action: z.literal("deactivate") }),
  z.object({ action: z.literal("reactivate") }),
  z.object({ action: z.literal("signout") }),
  z.object({ action: z.literal("guide"), on: z.boolean().optional(), tier: z.enum(["rising", "guide", "og"]).nullable().optional() }),
  z.object({ action: z.literal("gems"), amount: z.number().int().min(-5000).max(5000), note: z.string().trim().max(140).optional() }),
  z.object({ action: z.literal("item"), itemId: z.string().max(60) }),
  z.object({ action: z.literal("freezes"), n: z.number().int().min(1).max(5) }),
  z.object({ action: z.literal("league"), delta: z.union([z.literal(1), z.literal(-1)]) }),
  z.object({ action: z.literal("shout-clear") }),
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
        const tier: GuideTier | null = body.tier !== undefined ? body.tier : body.on ? "guide" : null;
        const before = await prisma.user.findUnique({ where: { id }, select: { workspaceEmoji: true } });
        const prev = guideTierFromJson(before?.workspaceEmoji);
        if (tier === "og" && prev !== "og") {
          const ogs = (await prisma.user.findMany({ where: { isActive: true, workspaceEmoji: { contains: '"og"' } }, select: { email: true, workspaceEmoji: true } })).filter((u) => u.email.toLowerCase() !== ADMIN_EMAIL && guideTierFromJson(u.workspaceEmoji) === "og").length;
          if (ogs >= OG_SEATS) return jsonError(`All ${OG_SEATS} OG seats are taken. Move someone down first.`, 409);
        }
        await setGuide(id, tier);
        await audit(tier ? `guide_${tier}` : "guide_off", id);
        if (tier && tier !== prev) {
          const up = tierRank(tier) > tierRank(prev);
          const msg: Record<GuideTier, { title: string; text: string }> = {
            rising: { title: "You're a Rising Guide", text: `You're off to a really strong start on Docket, so here's a thank-you: the Rising Guide title, ${TIERS.rising.stipend} gems every week and a kudos to give. Your Guide desk is in Rewards.` },
            guide: { title: up ? "You're now a Docket Guide" : "You're a Docket Guide", text: "Thanks for sticking with Docket. The whole Guide set is in your locker, and your Guide desk is in Rewards. Your ideas and bug reports go straight to the top." },
            og: { title: "You're an OG Guide", text: `You're one of the ${OG_SEATS} most dedicated people on Docket. The OG title, Royal frame and Cosmic flame are in your locker, with ${TIERS.og.stipend} gems every week. Thank you, truly.` },
          };
          // Only celebrate moving up. Moving down happens quietly.
          if (up) {
            const { title, text } = msg[tier];
            await prisma.adminNotification.create({ data: { userId: id, batchId: `guide:${Date.now()}`, title, body: text } });
            if (await hasPush(id)) await sendPush(id, { title, body: text, url: "/rewards?tab=guide", tag: "guide" });
          }
        }
        return NextResponse.json({ ok: true, tier });
      }
      case "gems": {
        if (body.amount === 0) return jsonError("Pick an amount", 422);
        await grantGems(id, body.amount);
        await audit("gems", id, `${body.amount}${body.note ? `: ${body.note}` : ""}`);
        if (body.amount > 0) await gift(id, `${body.amount} gems from Docket`, body.note || "A little something for you. Spend them in the Rewards shop.");
        return NextResponse.json({ ok: true });
      }
      case "item": {
        const item = itemById(body.itemId);
        if (!item || !(await grantItem(id, item.id))) return jsonError("No such item", 422);
        await audit("gift_item", id, item.name);
        await gift(id, `You got ${item.name}`, `A gift from Docket. Find it in Rewards, Shop.`);
        return NextResponse.json({ ok: true });
      }
      case "freezes": {
        await grantFreezes(id, body.n);
        await audit("freezes", id, String(body.n));
        await gift(id, `${body.n} streak freeze${body.n === 1 ? "" : "s"} from Docket`, "Your streak is safer now.");
        return NextResponse.json({ ok: true });
      }
      case "league": {
        const moved = await moveTier(id, body.delta);
        if (!moved) return jsonError("They aren't in a league yet", 409);
        await audit(body.delta > 0 ? "league_up" : "league_down", id, `${LEAGUES[moved.from].name} to ${LEAGUES[moved.to].name}`);
        if (body.delta > 0 && moved.to !== moved.from) await gift(id, `Promoted to ${LEAGUES[moved.to].name} league`, "Docket moved you up a league this week.");
        return NextResponse.json({ ok: true, moved });
      }
      case "shout-clear": {
        await updateGuide(id, (g) => ({ ...g, shout: undefined }));
        await audit("shout_clear", id);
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

/** Tells a student about a gift: in the bell, and as a push if they have it on. */
async function gift(userId: string, title: string, body: string) {
  await prisma.adminNotification.create({ data: { userId, batchId: `gift:${Date.now()}`, title, body } });
  if (await hasPush(userId)) await sendPush(userId, { title, body, url: "/rewards", tag: `gift-${Date.now()}` });
}
