import { prisma } from "@/lib/prisma";
import { pairsOf } from "@/lib/friends";
import { hasPush, sendPush } from "@/lib/push";
import { displayName } from "@/lib/rewards/league-rules";
import { can, canFind, canInvite, mentions, nudgeAllowed, progressOf, schoolKey, type ItemStatus, type MemberStatus, type Role } from "@/lib/shared/rules";

/* Shared tasks and group projects. Every function takes the signed-in user's
   id and checks membership itself, so no route can skip a check. Errors are
   ShareError with a status the route turns into JSON. */

export class ShareError extends Error {
  constructor(message: string, public status = 400) { super(message); }
}

type Me = { id: string; email: string; name: string };
const nameOf = (n: string | null | undefined) => displayName(n ?? null) || "Someone";

async function membership(userId: string, projectId: string) {
  const m = await prisma.sharedMember.findUnique({ where: { projectId_userId: { projectId, userId } } });
  return m && m.status !== "declined" ? m : null;
}

/** Throws unless the user may do `action` on the project. */
async function guard(userId: string, projectId: string, action: Parameters<typeof can>[2]) {
  const m = await membership(userId, projectId);
  // Not a member reads exactly like a project that doesn't exist.
  if (!m) throw new ShareError("Not found", 404);
  if (!can(m.role as Role, m.status as MemberStatus, action)) throw new ShareError(action === "manage" ? "Only the owner can do that." : "Accept the invite first.", 403);
  return m;
}

/** Ids I blocked or who blocked me (the chat block list, one list app-wide). */
async function blockSet(me: string): Promise<Set<string>> {
  const rows = await prisma.siteFlag.findMany({ where: { OR: [{ key: { startsWith: `dmblock:${me}:` } }, { AND: [{ key: { startsWith: "dmblock:" } }, { key: { endsWith: `:${me}` } }] }] }, select: { key: true } }).catch(() => []);
  const out = new Set<string>();
  for (const r of rows) {
    const [, by, who] = r.key.split(":");
    out.add(by === me ? who : by);
  }
  return out;
}

async function friendSet(me: string): Promise<Set<string>> {
  const pairs = await pairsOf(me).catch(() => []);
  return new Set(pairs.filter((p) => p.status === "friends").map((p) => (p.a === me ? p.b : p.a)));
}

async function schoolOf(userId: string, email: string): Promise<string | null> {
  const c = await prisma.canvasConnection.findUnique({ where: { userId }, select: { baseUrl: true } }).catch(() => null);
  return schoolKey(c?.baseUrl, email);
}

async function notify(userId: string, projectId: string, title: string, body: string, kind: string) {
  await prisma.adminNotification.create({ data: { userId, batchId: `shared:${kind}:${projectId}`, title: title.slice(0, 120), body: body.slice(0, 400) } }).catch(() => {});
  if (await hasPush(userId).catch(() => false)) await sendPush(userId, { title, body, url: `/projects?p=${projectId}`, tag: `shared-${projectId}` }).catch(() => {});
}

/* ---------- people ---------- */

export type Person = { id: string; name: string; why: "friend" | "school" };

/** Search people I may share with: friends, and people at my school who
 * kept search on. Never blocked people, never myself. */
export async function searchPeople(me: Me, q: string): Promise<Person[]> {
  const query = q.trim().toLowerCase();
  if (query.length < 2) return [];
  const [friends, blocks, school] = await Promise.all([friendSet(me.id), blockSet(me.id), schoolOf(me.id, me.email)]);
  const ids = new Set<string>(friends);
  if (school) {
    const sameCanvas = await prisma.canvasConnection.findMany({ where: { baseUrl: { contains: school } }, select: { userId: true, baseUrl: true }, take: 2000 });
    for (const c of sameCanvas) if (schoolKey(c.baseUrl, "") === school) ids.add(c.userId);
    const sameDomain = await prisma.user.findMany({ where: { email: { endsWith: `@${school}` } }, select: { id: true }, take: 2000 });
    for (const u of sameDomain) ids.add(u.id);
  }
  ids.delete(me.id);
  if (!ids.size) return [];
  const users = await prisma.user.findMany({ where: { id: { in: [...ids] }, isActive: true }, select: { id: true, name: true, email: true, notificationEmail: true } });
  const hidden = new Set((await prisma.sharedSetting.findMany({ where: { userId: { in: users.map((u) => u.id) }, searchable: false }, select: { userId: true } })).map((s) => s.userId));
  const out: Person[] = [];
  for (const u of users) {
    const friend = friends.has(u.id);
    if (!canFind({ sameSchool: !friend, friends: friend, blocked: blocks.has(u.id), searchable: !hidden.has(u.id) })) continue;
    const hay = [u.name, u.email, u.notificationEmail ?? ""].map((s) => s.toLowerCase());
    // Emails match only in full, so search can't be used to list a school.
    const hit = hay[0].includes(query) || hay[1] === query || hay[2] === query || (friend && (hay[1].startsWith(query) || hay[2].startsWith(query)));
    if (hit) out.push({ id: u.id, name: nameOf(u.name), why: friend ? "friend" : "school" });
  }
  return out.sort((a, b) => (a.why === b.why ? a.name.localeCompare(b.name) : a.why === "friend" ? -1 : 1)).slice(0, 12);
}

/** Whether `me` may invite `them` (same rules as search). */
async function mayInvite(me: Me, themId: string): Promise<boolean> {
  const them = await prisma.user.findUnique({ where: { id: themId }, select: { id: true, email: true, isActive: true } });
  if (!them || !them.isActive) return false;
  const [friends, blocks, mine, theirs, setting] = await Promise.all([friendSet(me.id), blockSet(me.id), schoolOf(me.id, me.email), schoolOf(them.id, them.email), prisma.sharedSetting.findUnique({ where: { userId: them.id } })]);
  return canInvite(me.id, them.id, { sameSchool: !!mine && mine === theirs, friends: friends.has(them.id), blocked: blocks.has(them.id), searchable: setting?.searchable !== false });
}

export async function getSearchable(userId: string): Promise<boolean> {
  return (await prisma.sharedSetting.findUnique({ where: { userId } }))?.searchable !== false;
}
export async function setSearchable(userId: string, searchable: boolean): Promise<void> {
  await prisma.sharedSetting.upsert({ where: { userId }, create: { userId, searchable }, update: { searchable } });
}

/* ---------- projects ---------- */

export type MemberView = { userId: string; name: string; role: Role; status: MemberStatus; doneForMe: boolean; progress: { done: number; total: number }; me: boolean };
export type ItemView = { id: string; title: string; status: ItemStatus; assigneeId: string | null; dueAt: string | null; position: number };
export type CommentView = { id: string; userId: string; name: string; body: string; link: string | null; at: string; me: boolean };
export type ProjectSummary = { id: string; kind: "task" | "project"; title: string; dueAt: string | null; courseName: string | null; doneAt: string | null; myRole: Role; myStatus: MemberStatus; doneForMe: boolean; members: { userId: string; name: string; status: MemberStatus }[]; counts: { todo: number; doing: number; done: number }; mine: { done: number; total: number }; invitedBy: string | null };
export type ProjectView = ProjectSummary & { notes: string; assignmentId: string | null; items: ItemView[]; comments: CommentView[]; people: MemberView[] };

const iso = (d: Date | null) => (d ? d.toISOString() : null);

async function names(ids: string[]): Promise<Map<string, string>> {
  const users = await prisma.user.findMany({ where: { id: { in: [...new Set(ids)] } }, select: { id: true, name: true } });
  return new Map(users.map((u) => [u.id, nameOf(u.name)]));
}

export async function listProjects(userId: string): Promise<ProjectSummary[]> {
  const mine = await prisma.sharedMember.findMany({ where: { userId, status: { in: ["invited", "active"] } }, select: { projectId: true } });
  if (!mine.length) return [];
  const projects = await prisma.sharedProject.findMany({
    where: { id: { in: mine.map((m) => m.projectId) } },
    include: { members: true, items: { select: { status: true, assigneeId: true } } },
    orderBy: { updatedAt: "desc" },
  });
  const who = await names(projects.flatMap((p) => [...p.members.map((m) => m.userId), ...p.members.map((m) => m.invitedBy ?? "")].filter(Boolean)));
  return projects.map((p) => summary(p, userId, who));
}

type Loaded = Awaited<ReturnType<typeof prisma.sharedProject.findMany<{ include: { members: true; items: { select: { status: true; assigneeId: true } } } }>>>[number];
function summary(p: Loaded, userId: string, who: Map<string, string>): ProjectSummary {
  const me = p.members.find((m) => m.userId === userId)!;
  const counts = { todo: 0, doing: 0, done: 0 };
  for (const i of p.items) counts[(i.status as ItemStatus) in counts ? (i.status as ItemStatus) : "todo"]++;
  return {
    id: p.id, kind: p.kind === "task" ? "task" : "project", title: p.title, dueAt: iso(p.dueAt), courseName: p.courseName, doneAt: iso(p.doneAt),
    myRole: me.role as Role, myStatus: me.status as MemberStatus, doneForMe: me.doneForMe,
    members: p.members.filter((m) => m.status !== "declined").map((m) => ({ userId: m.userId, name: who.get(m.userId) ?? "Someone", status: m.status as MemberStatus })),
    counts, mine: progressOf(p.items, userId), invitedBy: me.invitedBy ? who.get(me.invitedBy) ?? null : null,
  };
}

export async function getProject(userId: string, id: string): Promise<ProjectView> {
  await guard(userId, id, "view");
  const p = await prisma.sharedProject.findUnique({ where: { id }, include: { members: true, items: { orderBy: [{ position: "asc" }, { createdAt: "asc" }] }, comments: { orderBy: { createdAt: "desc" }, take: 100 } } });
  if (!p) throw new ShareError("Not found", 404);
  const who = await names([...p.members.map((m) => m.userId), ...p.members.map((m) => m.invitedBy ?? ""), ...p.comments.map((c) => c.userId)].filter(Boolean));
  const s = summary(p, userId, who);
  const active = p.members.filter((m) => m.status !== "declined");
  return {
    ...s, notes: p.notes, assignmentId: p.assignmentId,
    items: p.items.map((i) => ({ id: i.id, title: i.title, status: i.status as ItemStatus, assigneeId: i.assigneeId, dueAt: iso(i.dueAt), position: i.position })),
    comments: p.comments.reverse().map((c) => ({ id: c.id, userId: c.userId, name: who.get(c.userId) ?? "Someone", body: c.body, link: c.link, at: c.createdAt.toISOString(), me: c.userId === userId })),
    people: active.map((m) => ({ userId: m.userId, name: who.get(m.userId) ?? "Someone", role: m.role as Role, status: m.status as MemberStatus, doneForMe: m.doneForMe, progress: progressOf(p.items, m.userId), me: m.userId === userId })),
  };
}

export async function createProject(me: Me, input: { kind: "task" | "project"; title?: string; assignmentId?: string | null; dueAt?: string | null; notes?: string }): Promise<string> {
  let title = (input.title ?? "").trim();
  let dueAt = input.dueAt ? new Date(input.dueAt) : null;
  let courseName: string | null = null;
  let assignmentId: string | null = null;
  if (input.assignmentId) {
    const a = await prisma.assignment.findUnique({ where: { id: input.assignmentId }, include: { course: { select: { name: true } } } });
    if (!a || a.userId !== me.id) throw new ShareError("Not found", 404);
    assignmentId = a.id;
    title ||= a.name;
    dueAt = a.dueAt ?? dueAt;
    courseName = a.course.name;
  }
  if (!title) throw new ShareError("Give it a name.");
  if (dueAt && Number.isNaN(dueAt.getTime())) dueAt = null;
  const count = await prisma.sharedMember.count({ where: { userId: me.id, role: "owner" } });
  if (count >= 100) throw new ShareError("You have 100 shared projects. Delete an old one first.");
  const p = await prisma.sharedProject.create({
    data: { ownerId: me.id, kind: input.kind, title: title.slice(0, 140), notes: (input.notes ?? "").slice(0, 8000), dueAt, assignmentId, courseName, members: { create: { userId: me.id, role: "owner", status: "active" } } },
  });
  return p.id;
}

export async function updateProject(me: Me, id: string, patch: { title?: string; notes?: string; dueAt?: string | null }): Promise<void> {
  await guard(me.id, id, patch.title !== undefined || patch.dueAt !== undefined ? "manage" : "edit");
  const data: { title?: string; notes?: string; dueAt?: Date | null } = {};
  if (patch.title !== undefined) { const t = patch.title.trim(); if (!t) throw new ShareError("Give it a name."); data.title = t.slice(0, 140); }
  if (patch.notes !== undefined) data.notes = patch.notes.slice(0, 8000);
  if (patch.dueAt !== undefined) data.dueAt = patch.dueAt ? new Date(patch.dueAt) : null;
  await prisma.sharedProject.update({ where: { id }, data });
}

export async function deleteProject(me: Me, id: string): Promise<void> {
  await guard(me.id, id, "manage");
  await prisma.sharedProject.delete({ where: { id } });
}

/** Done for me hides it from my lists; done for everyone (owner) closes it. */
export async function markDone(me: Me, id: string, scope: "me" | "everyone", done: boolean): Promise<void> {
  if (scope === "me") {
    await guard(me.id, id, "edit");
    await prisma.sharedMember.update({ where: { projectId_userId: { projectId: id, userId: me.id } }, data: { doneForMe: done } });
    return;
  }
  await guard(me.id, id, "manage");
  const p = await prisma.sharedProject.update({ where: { id }, data: { doneAt: done ? new Date() : null }, include: { members: true } });
  if (done) for (const m of p.members) if (m.userId !== me.id && m.status === "active") await notify(m.userId, id, `${nameOf(me.name)} marked it done`, `"${p.title}" is done for everyone.`, "done");
}

/* ---------- members ---------- */

export async function invite(me: Me, id: string, userId: string): Promise<void> {
  await guard(me.id, id, "invite");
  if (!(await mayInvite(me, userId))) throw new ShareError("You can only invite friends and people at your school.", 403);
  const existing = await prisma.sharedMember.findUnique({ where: { projectId_userId: { projectId: id, userId } } });
  if (existing && existing.status !== "declined") return;
  const size = await prisma.sharedMember.count({ where: { projectId: id, status: { not: "declined" } } });
  if (size >= 12) throw new ShareError("A project can have up to 12 people.");
  if (existing) await prisma.sharedMember.update({ where: { id: existing.id }, data: { status: "invited", invitedBy: me.id, role: "member", doneForMe: false } });
  else await prisma.sharedMember.create({ data: { projectId: id, userId, invitedBy: me.id } });
  const p = await prisma.sharedProject.findUnique({ where: { id }, select: { title: true, kind: true } });
  await notify(userId, id, `${nameOf(me.name)} invited you`, `Join "${p?.title}" in Docket. Open Projects to accept or decline.`, "invite");
}

export async function respond(me: Me, id: string, accept: boolean): Promise<void> {
  const m = await prisma.sharedMember.findUnique({ where: { projectId_userId: { projectId: id, userId: me.id } } });
  if (!m || m.status !== "invited") throw new ShareError("Not found", 404);
  await prisma.sharedMember.update({ where: { id: m.id }, data: { status: accept ? "active" : "declined" } });
  if (accept && m.invitedBy) await notify(m.invitedBy, id, `${nameOf(me.name)} joined`, "They accepted your invite.", "joined");
}

/** Leave (yourself) or remove someone (owner). The owner can't leave. */
export async function removeMember(me: Me, id: string, userId: string): Promise<void> {
  const mine = await guard(me.id, id, userId === me.id ? "view" : "manage");
  if (userId === me.id && mine.role === "owner") throw new ShareError("You own this. Delete it instead.");
  await prisma.sharedMember.deleteMany({ where: { projectId: id, userId, role: { not: "owner" } } });
  await prisma.sharedItem.updateMany({ where: { projectId: id, assigneeId: userId }, data: { assigneeId: null } });
}

export async function nudge(me: Me, id: string, userId: string): Promise<void> {
  await guard(me.id, id, "nudge");
  const them = await prisma.sharedMember.findUnique({ where: { projectId_userId: { projectId: id, userId } } });
  if (!them || them.status !== "active") throw new ShareError("Not found", 404);
  const ok = nudgeAllowed(them.lastNudgedAt, new Date(), userId === me.id);
  if (!ok.ok) throw new ShareError(ok.waitMin ? `They got a nudge recently. Try again in ${ok.waitMin >= 60 ? `${Math.ceil(ok.waitMin / 60)} h` : `${ok.waitMin} min`}.` : "You can't nudge yourself.", 429);
  await prisma.sharedMember.update({ where: { id: them.id }, data: { lastNudgedAt: new Date() } });
  const p = await prisma.sharedProject.findUnique({ where: { id }, select: { title: true } });
  await notify(userId, id, `A friendly nudge from ${nameOf(me.name)}`, `Your part of "${p?.title}" is waiting. You've got this.`, "nudge");
}

/* ---------- items ---------- */

async function checkAssignee(id: string, assigneeId: string | null | undefined) {
  if (!assigneeId) return;
  const m = await prisma.sharedMember.findUnique({ where: { projectId_userId: { projectId: id, userId: assigneeId } } });
  if (!m || m.status === "declined") throw new ShareError("Assign it to someone in the project.");
}

export async function addItems(me: Me, id: string, items: { title: string; assigneeId?: string | null; dueAt?: string | null }[]): Promise<void> {
  await guard(me.id, id, "edit");
  const total = await prisma.sharedItem.count({ where: { projectId: id } });
  if (total + items.length > 200) throw new ShareError("That's a lot of tasks. Finish some first.");
  for (const i of items) await checkAssignee(id, i.assigneeId);
  const last = await prisma.sharedItem.findFirst({ where: { projectId: id }, orderBy: { position: "desc" }, select: { position: true } });
  let pos = (last?.position ?? 0) + 1;
  const p = await prisma.sharedProject.findUnique({ where: { id }, select: { title: true } });
  for (const i of items) {
    const title = i.title.trim().slice(0, 140);
    if (!title) continue;
    await prisma.sharedItem.create({ data: { projectId: id, title, assigneeId: i.assigneeId ?? null, dueAt: i.dueAt ? new Date(i.dueAt) : null, position: pos++, createdBy: me.id } });
    if (i.assigneeId && i.assigneeId !== me.id) await notify(i.assigneeId, id, `${nameOf(me.name)} gave you a task`, `"${title}" in ${p?.title}`, "assigned");
  }
  await prisma.sharedProject.update({ where: { id }, data: { updatedAt: new Date() } });
}

export async function updateItem(me: Me, id: string, itemId: string, patch: { title?: string; status?: ItemStatus; assigneeId?: string | null; dueAt?: string | null; position?: number }): Promise<void> {
  await guard(me.id, id, "edit");
  const item = await prisma.sharedItem.findUnique({ where: { id: itemId } });
  if (!item || item.projectId !== id) throw new ShareError("Not found", 404);
  if (patch.assigneeId !== undefined) await checkAssignee(id, patch.assigneeId);
  const data: { title?: string; status?: string; assigneeId?: string | null; dueAt?: Date | null; position?: number } = {};
  if (patch.title !== undefined && patch.title.trim()) data.title = patch.title.trim().slice(0, 140);
  if (patch.status) data.status = patch.status;
  if (patch.assigneeId !== undefined) data.assigneeId = patch.assigneeId;
  if (patch.dueAt !== undefined) data.dueAt = patch.dueAt ? new Date(patch.dueAt) : null;
  if (patch.position !== undefined) data.position = patch.position;
  await prisma.sharedItem.update({ where: { id: itemId }, data });
  await prisma.sharedProject.update({ where: { id }, data: { updatedAt: new Date() } });
  if (patch.assigneeId && patch.assigneeId !== me.id && patch.assigneeId !== item.assigneeId) {
    await notify(patch.assigneeId, id, `${nameOf(me.name)} gave you a task`, `"${data.title ?? item.title}"`, "assigned");
  }
}

export async function deleteItem(me: Me, id: string, itemId: string): Promise<void> {
  await guard(me.id, id, "edit");
  await prisma.sharedItem.deleteMany({ where: { id: itemId, projectId: id } });
}

/* ---------- comments ---------- */

export async function addComment(me: Me, id: string, body: string, link?: string | null): Promise<void> {
  await guard(me.id, id, "comment");
  const text = body.trim().slice(0, 2000);
  let url: string | null = null;
  if (link) {
    try { const u = new URL(link); if (u.protocol === "https:" || u.protocol === "http:") url = u.toString().slice(0, 500); } catch { throw new ShareError("That link doesn't look right."); }
  }
  if (!text && !url) throw new ShareError("Write something first.");
  await prisma.sharedComment.create({ data: { projectId: id, userId: me.id, body: text, link: url } });
  await prisma.sharedProject.update({ where: { id }, data: { updatedAt: new Date() } });
  const p = await prisma.sharedProject.findUnique({ where: { id }, include: { members: { where: { status: "active" } } } });
  if (!p) return;
  const who = await names(p.members.map((m) => m.userId));
  const tagged = new Set(mentions(text, p.members.map((m) => ({ userId: m.userId, name: who.get(m.userId) ?? "" }))));
  const short = text.length > 120 ? `${text.slice(0, 117)}...` : text || url || "";
  for (const m of p.members) {
    if (m.userId === me.id) continue;
    if (tagged.has(m.userId)) await notify(m.userId, id, `${nameOf(me.name)} mentioned you`, `${p.title}: ${short}`, "mention");
    else await notify(m.userId, id, `New comment in ${p.title}`, `${nameOf(me.name)}: ${short}`, "comment");
  }
}

/* ---------- Today ---------- */

export type MyShared = { projectId: string; projectTitle: string; itemId: string | null; title: string; dueAt: string | null; status: ItemStatus };

/** Open shared work for me: items assigned to me, and shared tasks with no
 * board, across projects I'm active in and haven't marked done. */
export async function myOpenWork(userId: string): Promise<MyShared[]> {
  const mine = await prisma.sharedMember.findMany({ where: { userId, status: "active", doneForMe: false }, select: { projectId: true } });
  if (!mine.length) return [];
  const projects = await prisma.sharedProject.findMany({ where: { id: { in: mine.map((m) => m.projectId) }, doneAt: null }, include: { items: { where: { status: { not: "done" } } } } });
  const out: MyShared[] = [];
  for (const p of projects) {
    const assigned = p.items.filter((i) => i.assigneeId === userId);
    for (const i of assigned) out.push({ projectId: p.id, projectTitle: p.title, itemId: i.id, title: i.title, dueAt: iso(i.dueAt ?? p.dueAt), status: i.status as ItemStatus });
    if (!assigned.length && p.kind === "task") out.push({ projectId: p.id, projectTitle: p.title, itemId: null, title: p.title, dueAt: iso(p.dueAt), status: "todo" });
  }
  return out.sort((a, b) => (a.dueAt ?? "9").localeCompare(b.dueAt ?? "9")).slice(0, 30);
}

/** Names for "Split the work", first names mapped back to ids. */
export async function splitContext(me: Me, id: string) {
  await guard(me.id, id, "manage");
  const p = await prisma.sharedProject.findUnique({ where: { id }, include: { members: { where: { status: { in: ["active", "invited"] } } } } });
  if (!p) throw new ShareError("Not found", 404);
  const who = await names(p.members.map((m) => m.userId));
  const people = p.members.map((m) => ({ userId: m.userId, first: (who.get(m.userId) ?? "Someone").split(/\s+/)[0] }));
  return { title: p.title, notes: p.notes, dueAt: p.dueAt, people };
}
