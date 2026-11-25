import { beforeAll, describe, expect, it, vi } from "vitest";
import { prisma } from "@/lib/prisma";

// The real agent route against the local database, with the model scripted:
// anything that changes the student's Docket waits for their OK, and the OK
// only runs exactly what was shown.
const state = vi.hoisted(() => ({ user: null as unknown, script: [] as ((msgs: { role: string; content: string }[]) => unknown)[] }));

vi.mock("@/lib/api-helpers", async (orig) => ({ ...(await orig<typeof import("@/lib/api-helpers")>()), requireUser: async () => state.user }));
vi.mock("@/lib/ai-limit", () => ({ aiAllowed: async () => null }));
vi.mock("@/lib/ai", async (orig) => ({
  ...(await orig<typeof import("@/lib/ai")>()),
  isAiConfigured: () => true,
  chatWithTools: async (msgs: { role: string; content: string }[]) => {
    const step = state.script.shift();
    return step ? step(msgs) : { role: "assistant", content: "Tap OK to go ahead." };
  },
}));

const call = (name: string, args: Record<string, unknown>) => ({ role: "assistant", content: "", tool_calls: [{ id: `c${Math.random()}`, type: "function", function: { name, arguments: JSON.stringify(args) } }] });
async function post(body: unknown) {
  const { POST } = await import("@/app/api/ai/agent/route");
  const res = await POST(new Request("http://x/api/ai/agent", { method: "POST", body: JSON.stringify(body) }) as never);
  return { status: res.status, json: await res.json() };
}

let userId = "";
beforeAll(async () => {
  const user = await prisma.user.findFirst({ where: { assignments: { some: {} } } });
  if (!user) throw new Error("Seed the local database first");
  state.user = user;
  userId = user.id;
});

describe("assistant asks before it acts", () => {
  it("returns a sealed card instead of creating the task, then creates it on OK", async () => {
    const title = `SEEDTEST approval ${Date.now()}`;
    state.script = [() => call("create_task", { title })];
    const first = await post({ messages: [{ role: "user", content: `add a task ${title}` }], page: "/today" });
    expect(first.json.pendingActions).toHaveLength(1);
    expect(first.json.pendingActions[0].title).toContain(title);
    expect(await prisma.task.count({ where: { userId, title } })).toBe(0);

    const card = first.json.pendingActions[0];
    const ok = await post({ confirm: { tool: card.tool, args: card.args, seal: card.seal } });
    expect(ok.status).toBe(200);
    expect(await prisma.task.count({ where: { userId, title } })).toBe(1);
    await prisma.task.deleteMany({ where: { userId, title } });
  });

  it("won't run an action whose arguments were changed after it was shown", async () => {
    const title = `SEEDTEST tamper ${Date.now()}`;
    state.script = [() => call("create_task", { title })];
    const first = await post({ messages: [{ role: "user", content: "add a task" }], page: "/today" });
    const card = first.json.pendingActions[0];
    const bad = await post({ confirm: { tool: card.tool, args: { ...card.args, title: "something else" }, seal: card.seal } });
    expect(bad.status).toBe(409);
    expect(await prisma.task.count({ where: { userId, title: "something else" } })).toBe(0);
  });

  it("opens things without asking", async () => {
    state.script = [() => call("docket_action", { action: "open_tool", tool: "flashcards" }), () => ({ role: "assistant", content: "Opened flashcards." })];
    const out = await post({ messages: [{ role: "user", content: "open my flashcards" }], page: "/today" });
    expect(out.json.pendingActions ?? []).toHaveLength(0);
    expect(out.json.clientActions).toContainEqual({ type: "navigate", path: "/flashcards" });
  });
});
