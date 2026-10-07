import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { requireUser, handleApiError } from "@/lib/api-helpers";
import { hiddenEventsFromJson } from "@/lib/hidden-events";
import { hideEvent, unhideEvent } from "@/lib/hidden-events-server";

/** Events removed from the Docket calendar (see lib/hidden-events.ts). */
export async function GET() {
  try {
    const user = await requireUser();
    return NextResponse.json({ hidden: hiddenEventsFromJson(user.workspaceEmoji) });
  } catch (err) {
    return handleApiError(err);
  }
}

const addSchema = z.object({ key: z.string().min(3).max(600), title: z.string().max(300), source: z.string().max(200) });

export async function POST(request: NextRequest) {
  try {
    const user = await requireUser();
    const body = addSchema.parse(await request.json());
    return NextResponse.json({ hidden: await hideEvent(user.id, body) });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const user = await requireUser();
    const { key } = z.object({ key: z.string() }).parse(await request.json());
    return NextResponse.json({ hidden: await unhideEvent(user.id, key) });
  } catch (err) {
    return handleApiError(err);
  }
}
