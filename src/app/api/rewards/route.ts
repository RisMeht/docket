import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireUser, handleApiError, jsonError } from "@/lib/api-helpers";
import { getSession } from "@/lib/auth";
import { applyAction, ensureEvent, grantWeekly, readState, refundRetired } from "@/lib/rewards/server";
import { holidayPreview } from "@/lib/holiday-preview";
import { loadShop, readPopular } from "@/lib/rewards/shop-config-server";
import { publicShopConfig } from "@/lib/rewards/shop-config";
import { monoColor } from "@/lib/rewards/avatar";
import { resolveMode } from "@/lib/fun-mode";

const hex = z.string().regex(/^#[0-9a-f]{6}$/i);
const id = z.string().max(40);
const avatarShape = z.object({ v: z.literal(4).optional(), head: id, face: id, beard: id.nullable(), acc: id.nullable(), skin: hex, hair: hex, outfit: hex, bg: id });
const slot = z.enum(["icon", "frame", "effect", "title", "flame", "glow", "sound", "banner", "namestyle", "pet"]);
const action = z.discriminatedUnion("type", [
  z.object({ type: z.literal("start"), scene: z.string().max(40).nullish() }),
  z.object({ type: z.literal("buy"), id: z.string().max(60) }),
  z.object({ type: z.literal("sell"), id: z.string().max(60) }),
  z.object({ type: z.literal("bundle"), id: z.string().max(40) }),
  z.object({ type: z.literal("wishlist"), ids: z.array(z.string().max(60)).max(12) }),
  z.object({ type: z.literal("gift"), id: z.string().max(60), to: z.string().min(1).max(40) }),
  z.object({ type: z.literal("pass-buy") }),
  z.object({ type: z.literal("pass-claim"), tier: z.number().int().min(1).max(100), lane: z.enum(["free", "paid"]) }),
  z.object({ type: z.literal("showcase"), ids: z.array(z.string().max(40)).max(3) }),
  z.object({ type: z.literal("equip"), slot, id: z.string().max(60).nullable() }),
  z.object({ type: z.literal("prefs"), prefs: z.object({ enabled: z.boolean().optional(), widget: z.enum(["full", "compact"]).optional(), calm: z.boolean().optional(), leagueOut: z.boolean().optional(), xmas: z.boolean().optional(), xmasScene: z.boolean().optional(), xmasSound: z.boolean().optional(), avatarPic: z.boolean().optional(), mono: z.string().nullable().optional().refine((v) => v == null || monoColor(v) !== null) }) }),
  z.object({ type: z.literal("use-freeze"), days: z.array(z.string().regex(/^\d{4}-\d{2}-\d{2}$/)).max(3) }),
  z.object({ type: z.literal("holiday-buy"), id: z.string().max(60) }),
  z.object({ type: z.literal("advent"), door: z.number().int().min(1).max(24) }),
  z.object({ type: z.literal("event-start") }),
  z.object({ type: z.literal("event-finish"), id: z.string().max(60), score: z.number().int().min(0).max(100_000), caught: z.number().int().min(0).max(1000), coal: z.number().int().min(0).max(1000), maxCombo: z.number().int().min(0).max(1000) }),
  z.object({ type: z.literal("event-seen"), welcomed: z.boolean().optional(), banner: z.boolean().optional() }),
  z.object({ type: z.literal("snow"), on: z.boolean() }),
  z.object({ type: z.literal("break"), start: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable(), end: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable() }),
  z.object({ type: z.literal("avatar"), pic: z.boolean().optional(), avatar: avatarShape }),
  z.object({ type: z.literal("looks"), looks: z.array(z.object({ id: z.string().min(1).max(20), name: z.string().min(1).max(24), avatar: avatarShape })).max(6) }),
  z.object({ type: z.literal("chest") }),
  z.object({ type: z.literal("level-gift"), level: z.number().int().min(1).max(500), item: z.string().max(60).nullish() }),
  z.object({ type: z.literal("celebrate"), level: z.number().int().min(1).max(500).optional(), badges: z.array(z.string().max(40)).max(40).optional() }),
]);

/** Rewards belong to the signed-in account; someone viewing a shared
 * workspace doesn't earn from the owner's work. */
async function shared() {
  return Boolean((await getSession())?.via);
}

export async function GET() {
  try {
    const user = await requireUser();
    if (await shared()) return NextResponse.json({ state: null, shared: true });
    // The Holiday event is on for everyone (its flag was retired Dec 11);
    // the event's own dates decide when it shows.
    const event = true;
    const [stored, shop, popular] = await Promise.all([readState(user.id), loadShop(), readPopular()]);
    let state = stored ? await grantWeekly(user.id, await refundRetired(user.id, stored)) : null;
    if (state && event) state = await ensureEvent(user.id, user.timezone, state);
    return NextResponse.json({ state, shared: false, shop: publicShopConfig(shop), popular, event, mode: resolveMode(state?.prefs, user.createdAt) });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await requireUser();
    if (await shared()) return jsonError("Rewards are only for your own workspace", 403);
    const body = action.parse(await request.json());
    const event = true;
    const result = await applyAction(user.id, user.timezone, body, { preview: await holidayPreview(user.email), event });
    if (!result.ok) return jsonError(result.error, 422);
    return NextResponse.json({ state: result.state, prize: "prize" in result ? (result.prize ?? null) : null });
  } catch (err) {
    return handleApiError(err);
  }
}
