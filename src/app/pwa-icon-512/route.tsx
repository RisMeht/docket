import { ImageResponse } from "next/og";
import { pwaIconMark } from "@/lib/pwa-icon";

export const runtime = "edge";

export async function GET() {
  return new ImageResponse(pwaIconMark(), { width: 512, height: 512 });
}
