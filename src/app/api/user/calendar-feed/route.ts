import { NextResponse } from "next/server";
import { requireUser, handleApiError } from "@/lib/api-helpers";
import { getFeedToken, setFeedKey } from "@/lib/calendar-feed";

const urlFor = (request: Request, token: string | null) => (token ? `${new URL(request.url).origin}/api/calendar-feed/${token}.ics` : null);

export async function GET(request: Request) {
  try {
    const user = await requireUser();
    return NextResponse.json({ url: urlFor(request, await getFeedToken(user.id)) });
  } catch (err) {
    return handleApiError(err);
  }
}

/** Creates the link, or replaces it (the old one stops working). */
export async function POST(request: Request) {
  try {
    const user = await requireUser();
    return NextResponse.json({ url: urlFor(request, await setFeedKey(user.id, true)) });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE() {
  try {
    const user = await requireUser();
    await setFeedKey(user.id, false);
    return NextResponse.json({ url: null });
  } catch (err) {
    return handleApiError(err);
  }
}
