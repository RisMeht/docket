import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireUser, handleApiError } from "@/lib/api-helpers";
import { DAY_RE, planMap, setDayPlan, setItemPlan } from "@/lib/plan-items";

/** Every planned item: which day it's planned for, and in what order. */
export async function GET() {
  try {
    const user = await requireUser();
    const map = await planMap(user.id);
    const items = [...map].filter(([, v]) => v.plannedFor).map(([key, v]) => {
      const [kind, id] = key.split(":");
      return { kind, id, plannedFor: v.plannedFor, position: v.position };
    });
    return NextResponse.json({ items });
  } catch (err) {
    return handleApiError(err);
  }
}

const item = z.object({ kind: z.enum(["assignment", "task"]), id: z.string().min(1).max(40) });

/** Saves a whole day's plan (from Plan tonight / Plan tomorrow). */
export async function PUT(request: NextRequest) {
  try {
    const user = await requireUser();
    const { day, items } = z.object({ day: z.string().regex(DAY_RE), items: z.array(item).max(20) }).parse(await request.json());
    await setDayPlan(user.id, day, items);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}

/** Moves one item onto a day, or off every day. */
export async function PATCH(request: NextRequest) {
  try {
    const user = await requireUser();
    const body = item.extend({ plannedFor: z.string().regex(DAY_RE).nullable() }).parse(await request.json());
    await setItemPlan(user.id, body.kind, body.id, { plannedFor: body.plannedFor });
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
