import { NextResponse } from "next/server";
import { requireUser, handleApiError, jsonError } from "@/lib/api-helpers";
import { prisma } from "@/lib/prisma";
import { getFreshCanvasToken } from "@/lib/canvas/token";
import { canvasLive, CanvasApiError, type CanvasParams } from "@/lib/canvas/client";
import { courseIdInPath, isAllowedCanvasPath } from "@/lib/canvas/gateway";
import { assertCanvasWritable } from "@/lib/canvas/read-only";

/*
 * Live, allowlisted access to the student's own Canvas data. Reads are GET
 * (`?path=/courses/1/files&all=1&include[]=x`); writes are POST with
 * `{ method, path, body, params }`. Nothing here is stored.
 */

const PASS_THROUGH_MAX = 40;

function paramsFrom(search: URLSearchParams): CanvasParams {
  const out: CanvasParams = {};
  let n = 0;
  for (const [k, v] of search.entries()) {
    if (k === "path" || k === "all") continue;
    if (++n > PASS_THROUGH_MAX || k.length > 60 || v.length > 300) continue;
    if (k.endsWith("[]")) (out[k] = (out[k] as string[] | undefined) ?? []).push(v);
    else out[k] = v;
  }
  return out;
}

async function connectionFor(userId: string, path: string) {
  const connection = await prisma.canvasConnection.findUnique({ where: { userId } });
  if (!connection?.encryptedToken) return { error: jsonError("This needs a Canvas token connection.", 409) } as const;
  const cid = courseIdInPath(path);
  if (cid) {
    const owned = await prisma.course.findFirst({ where: { userId, canvasId: cid }, select: { id: true } });
    if (!owned) return { error: jsonError("Not found", 404) } as const;
  }
  return { connection, token: await getFreshCanvasToken(connection) } as const;
}

export async function GET(request: Request) {
  try {
    const user = await requireUser();
    const url = new URL(request.url);
    const path = url.searchParams.get("path") ?? "";
    if (!isAllowedCanvasPath("GET", path)) return jsonError("Not available", 400);
    const c = await connectionFor(user.id, path);
    // No token (extension connection): live features simply have nothing.
    if ("error" in c) return c.error?.status === 409 ? NextResponse.json({ data: null, status: 409 }) : (c.error as NextResponse);
    const all = url.searchParams.get("all") === "1";
    try {
      const data = await canvasLive(c.connection.baseUrl, c.token, "GET", path, paramsFrom(url.searchParams), undefined, all ? 5 : 1);
      return NextResponse.json({ data }, { headers: { "Cache-Control": "private, max-age=30" } });
    } catch (err) {
      // A feature a school hasn't turned on (or a post-first discussion) is
      // normal, not an error: hand back "nothing" and the status.
      if (err instanceof CanvasApiError && (err.status === 403 || err.status === 404)) return NextResponse.json({ data: null, status: err.status });
      throw err;
    }
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireUser();
    const input = (await request.json().catch(() => null)) as { method?: string; path?: string; body?: unknown; params?: CanvasParams } | null;
    const method = input?.method ?? "POST";
    const path = input?.path ?? "";
    if (!["POST", "PUT", "DELETE"].includes(method) || !isAllowedCanvasPath(method, path)) return jsonError("Not available", 400);
    await assertCanvasWritable(user.id);
    const c = await connectionFor(user.id, path);
    if ("error" in c) return c.error;
    const data = await canvasLive(c.connection.baseUrl, c.token, method as "POST", path, input?.params ?? {}, input?.body);
    return NextResponse.json({ data });
  } catch (err) {
    return handleApiError(err);
  }
}
