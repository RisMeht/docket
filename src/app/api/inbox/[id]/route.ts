import { NextResponse } from "next/server";
import { requireUser, handleApiError, jsonError } from "@/lib/api-helpers";
import { prisma } from "@/lib/prisma";
import { getFreshCanvasToken } from "@/lib/canvas/token";
import { isCanvasReadOnly } from "@/lib/canvas/read-only";
import { markCanvasConversationRead } from "@/lib/canvas/client";

/** Marks a thread read — in Docket, and in Canvas too when there's a token. */
export async function PATCH(_request: Request, ctx: RouteContext<"/api/inbox/[id]">) {
  try {
    const user = await requireUser();
    const { id } = await ctx.params;
    const thread = await prisma.canvasConversation.findUnique({ where: { id } });
    if (!thread || thread.userId !== user.id) return jsonError("Not found", 404);
    if (thread.workflowState === "unread") {
      await prisma.canvasConversation.update({ where: { id }, data: { workflowState: "read" } });
      const connection = await prisma.canvasConnection.findUnique({ where: { userId: user.id } });
      if (connection?.encryptedToken && !(await isCanvasReadOnly(user.id))) {
        try {
          await markCanvasConversationRead(connection.baseUrl, await getFreshCanvasToken(connection), thread.canvasId);
        } catch {
          // best-effort: Docket's copy is already marked read
        }
      }
    }
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
