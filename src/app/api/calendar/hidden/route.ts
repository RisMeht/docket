import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireUser, handleApiError } from "@/lib/api-helpers";
import { HIDDEN_MAX, hiddenEventsFromJson, type HiddenEvent } from "@/lib/hidden-events";

/** Events removed from the Docket calendar (see lib/hidden-events.ts). */
export async function GET() {
  try {
    const user = await requireUser();
    return NextResponse.json({ hidden: hiddenEventsFromJson(user.workspaceEmoji) });
  } catch (err) {
    return handleApiError(err);
  }
}

async function save(userId: string, raw: string | null, next: HiddenEvent[]) {
  // Merge into the settings JSON so everything else stored there survives.
  let obj: Record<string, unknown> = {};
  try {
    const parsed: unknown = JSON.parse(raw ?? "null");
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) obj = parsed as Record<string, unknown>;
  } catch {}
  if (next.length) obj.hiddenEvents = next;
  else delete obj.hiddenEvents;
  await prisma.user.update({ where: { id: userId }, data: { workspaceEmoji: Object.keys(obj).length ? JSON.stringify(obj) : null } });
}

const addSchema = z.object({ key: z.string().min(3).max(600), title: z.string().max(300), source: z.string().max(200) });

export async function POST(request: NextRequest) {
  try {
    const user = await requireUser();
    const body = addSchema.parse(await request.json());
    const list = hiddenEventsFromJson(user.workspaceEmoji).filter((e) => e.key !== body.key);
    const next = [{ ...body, at: new Date().toISOString() }, ...list].slice(0, HIDDEN_MAX);
    await save(user.id, user.workspaceEmoji, next);
    return NextResponse.json({ hidden: next });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const user = await requireUser();
    const { key } = z.object({ key: z.string() }).parse(await request.json());
    const next = hiddenEventsFromJson(user.workspaceEmoji).filter((e) => e.key !== key);
    await save(user.id, user.workspaceEmoji, next);
    return NextResponse.json({ hidden: next });
  } catch (err) {
    return handleApiError(err);
  }
}
