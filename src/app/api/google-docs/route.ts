import { NextResponse } from "next/server";
import { requireUser, handleApiError } from "@/lib/api-helpers";
import { forgetGoogleDocs, googleDocsStatus } from "@/lib/google-docs";

/** Whether Google Docs can be used here, and which account it's on. */
export async function GET() {
  try {
    const user = await requireUser();
    return NextResponse.json(await googleDocsStatus(user.id));
  } catch (err) {
    return handleApiError(err);
  }
}

/** Disconnects Google Docs on this device and revokes Docket's access. */
export async function DELETE() {
  try {
    await requireUser();
    await forgetGoogleDocs();
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
