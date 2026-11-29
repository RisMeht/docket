import { NextResponse } from "next/server";
import { UnsafeUrlError } from "@/lib/net-guard";
import type { User } from "@prisma/client";
import { getCurrentUser } from "@/lib/auth";
import { ZodError } from "zod";
import { AiUnavailableError } from "@/lib/ai-provider";
import { CanvasApiError } from "@/lib/canvas/client";
import { GoogleDocsError } from "@/lib/google-docs";

export class UnauthorizedError extends Error {}
export class ForbiddenError extends Error {}

/** Throws a recognizable error API routes catch and turn into a 401.
 * getCurrentUser() already treats a deactivated account as signed out. */
export async function requireUser(): Promise<User> {
  const user = await getCurrentUser();
  if (!user) throw new UnauthorizedError("Not signed in");
  return user;
}

export function jsonError(message: string, status = 400) {
  return NextResponse.json({ error: message }, { status });
}

/** Wraps a route handler body with consistent error -> HTTP status mapping. */
export function handleApiError(err: unknown): NextResponse {
  if (err instanceof AiUnavailableError) return jsonError(err.message, 503);
  if (err instanceof UnauthorizedError) return jsonError("Unauthorized", 401);
  if (err instanceof ForbiddenError) return jsonError(err.message, 403);
  if (err instanceof ZodError) {
    return jsonError(err.issues.map((i) => i.message).join(", "), 422);
  }
  if (err instanceof GoogleDocsError) return NextResponse.json({ error: err.message, reconnect: err.reconnect || undefined }, { status: err.status });
  if (err instanceof UnsafeUrlError) return jsonError(err.message, 422);
  if (err instanceof CanvasApiError) {
    return jsonError(err.message, err.status && err.status >= 500 ? 502 : 422);
  }
  console.error(err);
  return jsonError("Something went wrong", 500);
}
