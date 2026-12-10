import { NextResponse } from "next/server";
import { z } from "zod";
import { DateTime } from "luxon";
import { hit, tooMany } from "@/lib/rate-limit";
import { aiAllowed } from "@/lib/ai-limit";
import { isAiConfigured, splitWork } from "@/lib/ai";
import { requireUser, jsonError } from "@/lib/api-helpers";
import { sharedError, sharedUser } from "@/lib/shared/http";
import { addComment, addItems, deleteItem, deleteProject, getProject, invite, markDone, nudge, removeMember, respond, splitContext, updateItem, updateProject } from "@/lib/shared/service";

type Ctx = { params: Promise<{ id: string }> };
const id40 = z.string().min(1).max(40);
const date = z.string().max(40).nullable().optional();
const status = z.enum(["todo", "doing", "done"]);

export async function GET(_req: Request, ctx: Ctx) {
  try {
    const { user, res } = await sharedUser();
    if (!user) return res;
    const { id } = await ctx.params;
    return NextResponse.json(await getProject(user.id, id));
  } catch (err) {
    return sharedError(err);
  }
}

const Body = z.discriminatedUnion("action", [
  z.object({ action: z.literal("update"), title: z.string().max(140).optional(), notes: z.string().max(8000).optional(), dueAt: date }),
  z.object({ action: z.literal("delete") }),
  z.object({ action: z.literal("done"), scope: z.enum(["me", "everyone"]), done: z.boolean() }),
  z.object({ action: z.literal("invite"), userId: id40 }),
  z.object({ action: z.literal("respond"), accept: z.boolean() }),
  z.object({ action: z.literal("remove"), userId: id40 }),
  z.object({ action: z.literal("nudge"), userId: id40 }),
  z.object({ action: z.literal("items"), items: z.array(z.object({ title: z.string().min(1).max(140), assigneeId: id40.nullable().optional(), dueAt: date })).min(1).max(20) }),
  z.object({ action: z.literal("item"), itemId: id40, title: z.string().max(140).optional(), status: status.optional(), assigneeId: id40.nullable().optional(), dueAt: date, position: z.number().int().min(0).max(100000).optional() }),
  z.object({ action: z.literal("deleteItem"), itemId: id40 }),
  z.object({ action: z.literal("comment"), body: z.string().max(2000), link: z.string().max(500).nullable().optional() }),
  z.object({ action: z.literal("split") }),
]);

export async function POST(request: Request, ctx: Ctx) {
  try {
    const { user, res } = await sharedUser();
    if (!user) return res;
    const { id } = await ctx.params;
    const limit = await hit(`shared:${user.id}`, 300, 3600);
    if (!limit.ok) return tooMany(limit.retryAfter);
    const b = Body.parse(await request.json());
    switch (b.action) {
      case "update": await updateProject(user, id, b); break;
      case "delete": await deleteProject(user, id); break;
      case "done": await markDone(user, id, b.scope, b.done); break;
      case "invite": await invite(user, id, b.userId); break;
      case "respond": await respond(user, id, b.accept); break;
      case "remove": await removeMember(user, id, b.userId); break;
      case "nudge": await nudge(user, id, b.userId); break;
      case "items": await addItems(user, id, b.items); break;
      case "item": await updateItem(user, id, b.itemId, b); break;
      case "deleteItem": await deleteItem(user, id, b.itemId); break;
      case "comment": await addComment(user, id, b.body, b.link); break;
      case "split": {
        const c = await splitContext(user, id);
        if (!isAiConfigured()) return jsonError("AI isn't configured on this deployment.", 501);
        const blocked = await aiAllowed(await requireUser(), "small");
        if (blocked) return blocked;
        const due = c.dueAt ? DateTime.fromJSDate(c.dueAt).setZone(user.timezone || "America/New_York").toFormat("cccc, LLL d") : null;
        const tasks = await splitWork({ title: c.title, notes: c.notes, due, people: c.people.map((p) => p.first) });
        const byFirst = new Map(c.people.map((p) => [p.first, p.userId]));
        // A proposal only: the owner edits and saves it with "items".
        return NextResponse.json({ tasks: tasks.map((t) => ({ title: t.title, assigneeId: t.who ? byFirst.get(t.who) ?? null : null })) });
      }
    }
    return NextResponse.json({ ok: true });
  } catch (err) {
    return sharedError(err);
  }
}
