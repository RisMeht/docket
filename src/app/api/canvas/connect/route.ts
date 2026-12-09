import { NextRequest, NextResponse } from "next/server";
import { requireUser, handleApiError } from "@/lib/api-helpers";
import { canvasConnectSchema } from "@/lib/validations";
import { connectCanvasToken } from "@/lib/canvas/connect-token";

export const maxDuration = 60;

export async function POST(request: NextRequest) {
  try {
    const user = await requireUser();
    const body = canvasConnectSchema.parse(await request.json());
    return NextResponse.json(await connectCanvasToken(user.id, body));
  } catch (err) {
    return handleApiError(err);
  }
}
