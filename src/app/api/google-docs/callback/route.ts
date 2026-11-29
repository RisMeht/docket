import type { NextRequest } from "next/server";
import { finishGoogleDocsConnect } from "@/lib/google-docs-callback";

/** Older sign-in windows may still land here. */
export function GET(request: NextRequest) {
  return finishGoogleDocsConnect(request);
}
