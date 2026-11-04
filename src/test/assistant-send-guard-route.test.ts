import { beforeAll, describe, expect, it, vi } from "vitest";
import { prisma } from "@/lib/prisma";

// The real agent route against the local database, with the model scripted:
// it must never post a comment the student didn't approve, on the
// assignment they approved.
const state = vi.hoisted(() => ({ user: null as unknown, script: [] as ((msgs: { role: string; content: string }[]) => unknown)[], seen: [] as { role: string; content: string }[][] }));
const posted = vi.hoisted(() => [] as { assignmentId: string; text: string }[]);

vi.mock("@/lib/api-helpers", async (orig) => ({ ...(await orig<typeof import("@/lib/api-helpers")>()), requireUser: async () => state.user }));
vi.mock("@/lib/ai-limit", () => ({ aiAllowed: async () => null }));
vi.mock("@/lib/canvas/read-only", async (orig) => ({ ...(await orig<typeof import("@/lib/canvas/read-only")>()), isCanvasReadOnly: async () => false }));
vi.mock("@/lib/canvas/inbox-actions", async (orig) => ({
  ...(await orig<typeof import("@/lib/canvas/inbox-actions")>()),
  commentOnAssignment: async (_u: string, assignmentId: string, text: string) => {
    posted.push({ assignmentId, text });
    return { name: "posted" };
  },
}));
vi.mock("@/lib/ai", async (orig) => ({
  ...(await orig<typeof import("@/lib/ai")>()),
  isAiConfigured: () => true,
  chatWithTools: async (msgs: { role: string; content: string }[]) => {
    state.seen.push(msgs);
    const step = state.script.shift();
    return step ? step(msgs) : { role: "assistant", content: "Done." };
  },
}));

const call = (name: string, args: Record<string, unknown>) => ({ role: "assistant", content: "", tool_calls: [{ id: `c${Math.random()}`, type: "function", function: { name, arguments: JSON.stringify(args) } }] });
const lastTool = (msgs: { role: string; content: string }[]) => JSON.parse([...msgs].reverse().find((m) => m.role === "tool")!.content);

async function ask(content: string, pendingDraft?: unknown) {
  const { POST } = await import("@/app/api/ai/agent/route");
  const res = await POST(new Request("http://x/api/ai/agent", { method: "POST", body: JSON.stringify({ messages: [{ role: "user", content }], page: "/today", pendingDraft }) }) as never);
  return res.json();
}

let midterm: { id: string; name: string };
let oedipus: { id: string; name: string };

beforeAll(async () => {
  const user = await prisma.user.findFirst({ where: { assignments: { some: {} } } });
  if (!user) throw new Error("Seed the local database first");
  state.user = user;
  const two = await prisma.assignment.findMany({ where: { userId: user.id }, take: 2, select: { id: true, name: true } });
  [midterm, oedipus] = two;
});

describe("assistant comments to teachers", () => {
  it("shows which assignment a draft goes on, and can't send it in the same turn", async () => {
    let draft: { draftId: string; goesTo: { assignment: string } } | undefined;
    let sameTurn: { error?: string } | undefined;
    state.script = [
      () => call("comment_on_assignment", { assignmentId: midterm.id, text: "Sorry, wrong file!" }),
      (m) => { draft = lastTool(m); return call("comment_on_assignment", { assignmentId: midterm.id, text: "Sorry, wrong file!", draftId: draft!.draftId, confirmed: true }); },
      (m) => { sameTurn = lastTool(m); return { role: "assistant", content: "Here's the draft." }; },
    ];
    const out = await ask("comment on my midterm saying sorry wrong file");
    expect(draft?.goesTo.assignment).toBe(midterm.name);
    expect(sameTurn?.error).toMatch(/hasn't answered/);
    expect(posted).toHaveLength(0);
    expect(out.pendingDraft?.target).toBe(midterm.id);
  });

  it("refuses to post the approved draft on a different assignment", async () => {
    state.script = [() => call("comment_on_assignment", { assignmentId: midterm.id, text: "Sorry, wrong file!" }), () => ({ role: "assistant", content: "Draft shown." })];
    const first = await ask("comment on my midterm saying sorry wrong file");
    let swapped: { error?: string } | undefined;
    state.script = [
      () => call("comment_on_assignment", { assignmentId: oedipus.id, text: "Sorry, wrong file!", draftId: first.pendingDraft.draftId, confirmed: true }),
      (m) => { swapped = lastTool(m); return { role: "assistant", content: "Not sent." }; },
    ];
    await ask("yes", first.pendingDraft);
    expect(swapped?.error).toMatch(/isn't the draft/);
    expect(posted).toHaveLength(0);
  });

  it("sends exactly the approved draft after the student says yes", async () => {
    state.script = [() => call("comment_on_assignment", { assignmentId: midterm.id, text: "Sorry, wrong file!" }), () => ({ role: "assistant", content: "Draft shown." })];
    const first = await ask("comment on my midterm saying sorry wrong file");
    state.seen = [];
    state.script = [
      (m) => {
        // The waiting draft reaches the model with its exact values.
        expect(JSON.stringify(m)).toContain(first.pendingDraft.draftId);
        return call("comment_on_assignment", { assignmentId: midterm.id, text: "Sorry, wrong file!", draftId: first.pendingDraft.draftId, confirmed: true });
      },
      () => ({ role: "assistant", content: "Sent." }),
    ];
    const out = await ask("yes send it", first.pendingDraft);
    expect(posted).toEqual([{ assignmentId: midterm.id, text: "Sorry, wrong file!" }]);
    expect(out.pendingDraft ?? null).toBeNull();
  });

  it("ignores a tampered draft from the app", async () => {
    state.seen = [];
    state.script = [() => ({ role: "assistant", content: "Okay." })];
    await ask("yes", { kind: "comment", target: oedipus.id, text: "hi", draftId: "zzz.bad", goesTo: {} });
    expect(JSON.stringify(state.seen[0])).not.toContain("WAITING ON THE STUDENT");
  });
});
