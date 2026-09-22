import { ImageResponse } from "next/og";
import { pwaIconMark } from "@/lib/pwa-icon";

export const runtime = "edge";

// Android's adaptive-icon mask crops toward the center, so the mark needs
// extra padding here (46% vs. the regular icon's 70%) to survive a circular
// or squircle mask without losing the checkmark.
export async function GET() {
  return new ImageResponse(pwaIconMark(24), { width: 512, height: 512 });
}
