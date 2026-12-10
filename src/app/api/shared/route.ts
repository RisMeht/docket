import { NextResponse } from "next/server";
import { z } from "zod";
import { hit, tooMany } from "@/lib/rate-limit";
import { sharedError, sharedUser } from "@/lib/shared/http";
import { createProject, getSearchable, listProjects, myOpenWork, setSearchable } from "@/lib/shared/service";

/** My shared tasks and projects (with invites), my open shared work for
 * Today, and my "findable in search" setting. `?work=1` is just the work. */
export async function GET(request: Request) {
  try {
    const { user, res } = await sharedUser();
    if (!user) return res;
    if (new URL(request.url).searchParams.get("work")) return NextResponse.json({ work: await myOpenWork(user.id) });
    const [projects, searchable] = await Promise.all([listProjects(user.id), getSearchable(user.id)]);
    return NextResponse.json({ projects, searchable });
  } catch (err) {
    return sharedError(err);
  }
}

const Body = z.discriminatedUnion("action", [
  z.object({ action: z.literal("create"), kind: z.enum(["task", "project"]), title: z.string().max(140).optional(), assignmentId: z.string().max(40).nullable().optional(), dueAt: z.string().max(40).nullable().optional(), notes: z.string().max(8000).optional() }),
  z.object({ action: z.literal("searchable"), value: z.boolean() }),
]);

export async function POST(request: Request) {
  try {
    const { user, res } = await sharedUser();
    if (!user) return res;
    const limit = await hit(`shared:${user.id}`, 300, 3600);
    if (!limit.ok) return tooMany(limit.retryAfter);
    const body = Body.parse(await request.json());
    if (body.action === "searchable") {
      await setSearchable(user.id, body.value);
      return NextResponse.json({ ok: true });
    }
    const id = await createProject(user, body);
    return NextResponse.json({ id });
  } catch (err) {
    return sharedError(err);
  }
}
