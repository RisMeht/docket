import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin";
import { handleApiError } from "@/lib/api-helpers";
import { adminBoards } from "@/lib/rewards/league";

/** This week's leagues, every tier and group, for the owner to watch. */
export async function GET() {
  try {
    await requireAdmin();
    return NextResponse.json(await adminBoards());
  } catch (err) {
    return handleApiError(err);
  }
}
