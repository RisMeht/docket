import type { User } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { applyAction } from "@/lib/rewards/server";
import { setItemPlan } from "@/lib/plan-items";
import { goalsFromJson, withGoal } from "@/lib/grade-goals";
import { readDecks, writeDecks } from "@/lib/flashcards-store";
import { LIMITS, makeCards, makeDeckId } from "@/lib/flashcards";
import type { ClientAction } from "@/lib/agent-actions";
import { DOCKET_ACTIONS, OPEN_TOOLS, type DocketActionName } from "@/lib/assistant/approvals";

type Out = { result: unknown; actionSummary?: string; clientAction?: ClientAction };
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const refresh: ClientAction = { type: "refresh" };

/** Runs one docket_action (after the student tapped OK, for ones that change things). */
export async function runDocketAction(user: User, args: Record<string, unknown>): Promise<Out> {
  const action = String(args.action) as DocketActionName;
  if (!DOCKET_ACTIONS.includes(action)) return { result: { error: `Unknown action. Use one of: ${DOCKET_ACTIONS.join(", ")}` } };
  const tz = user.timezone ?? "America/New_York";
  const v = args.value;
  const flag = (b: unknown) => b !== false;
  const prefs = async (p: Record<string, boolean>, said: string) => {
    const r = await applyAction(user.id, tz, { type: "prefs", prefs: p });
    return r.ok ? { result: { ok: true }, actionSummary: said, clientAction: refresh } : { result: { error: r.error } };
  };

  switch (action) {
    case "christmas_mode": return prefs({ xmas: flag(v) }, `Turned Christmas mode ${flag(v) ? "on" : "off"}`);
    case "christmas_background": return prefs({ xmas: true, xmasScene: flag(v) }, `Turned the Christmas Eve background ${flag(v) ? "on" : "off"}`);
    case "jingle_sounds": return prefs({ xmasSound: flag(v) }, `Turned jingle bells ${flag(v) ? "on" : "off"}`);
    case "rewards": return prefs({ enabled: flag(v) }, `Turned Rewards ${flag(v) ? "on" : "off"}`);
    case "calm_mode": return prefs({ calm: flag(v) }, `Turned calm mode ${flag(v) ? "on" : "off"}`);
    case "league": return prefs({ leagueOut: !flag(v) }, flag(v) ? "Joined the weekly league" : "Left the weekly league");
    case "snow": {
      const r = await applyAction(user.id, tz, { type: "snow", on: flag(v) });
      return r.ok ? { result: { ok: true }, actionSummary: `Turned snow ${flag(v) ? "on" : "off"}`, clientAction: refresh } : { result: { error: r.error } };
    }
    case "break_mode": {
      const start = typeof args.start === "string" && DAY.test(args.start) ? args.start : null;
      const end = typeof args.end === "string" && DAY.test(args.end) ? args.end : null;
      if (v !== false && (!start || !end || end < start)) return { result: { error: "break_mode needs start and end as yyyy-mm-dd" } };
      const r = await applyAction(user.id, tz, { type: "break", start: v === false ? null : start, end: v === false ? null : end });
      return r.ok ? { result: { ok: true }, actionSummary: v === false ? "Ended break mode" : `Break mode is on from ${start} to ${end}`, clientAction: refresh } : { result: { error: r.error } };
    }
    case "grade_goal": {
      const courseId = String(args.courseId ?? "");
      const goal = v == null ? null : Number(v);
      if (goal != null && (!Number.isFinite(goal) || goal < 50 || goal > 100)) return { result: { error: "A goal is a percent from 50 to 100" } };
      const course = await prisma.course.findFirst({ where: { id: courseId, userId: user.id }, select: { courseCode: true, name: true } });
      if (!course) return { result: { error: "Class not found" } };
      const fresh = await prisma.user.findUnique({ where: { id: user.id }, select: { workspaceEmoji: true } });
      const next = withGoal(fresh?.workspaceEmoji, courseId, goal);
      await prisma.user.update({ where: { id: user.id }, data: { workspaceEmoji: next } });
      return { result: { ok: true, goals: goalsFromJson(next) }, actionSummary: goal == null ? `Cleared your goal for ${course.courseCode ?? course.name}` : `Set a ${goal}% goal for ${course.courseCode ?? course.name}`, clientAction: refresh };
    }
    case "plan_day": {
      const kind = args.kind === "task" ? "task" : "assignment";
      const id = String(args.id ?? "");
      const day = args.day == null ? null : String(args.day);
      if (day && !DAY.test(day)) return { result: { error: "day must be yyyy-mm-dd" } };
      const owned = kind === "task" ? await prisma.task.count({ where: { id, userId: user.id } }) : await prisma.assignment.count({ where: { id, userId: user.id } });
      if (!owned) return { result: { error: "Not found" } };
      await setItemPlan(user.id, kind, id, { plannedFor: day });
      return { result: { ok: true }, actionSummary: day ? `Planned it for ${day}` : "Took it off your plan", clientAction: refresh };
    }
    case "make_flashcards": {
      const title = String(args.title ?? "").trim().slice(0, LIMITS.title) || "New deck";
      const raw = Array.isArray(args.cards) ? (args.cards as { front?: unknown; back?: unknown }[]) : [];
      const pairs = raw.map((c) => ({ front: String(c.front ?? "").trim().slice(0, LIMITS.text), back: String(c.back ?? "").trim().slice(0, LIMITS.text) })).filter((c) => c.front && c.back).slice(0, LIMITS.cards);
      if (!pairs.length) return { result: { error: "No cards to save" } };
      const decks = await readDecks(user.id);
      if (decks.length >= LIMITS.decks) return { result: { error: `They already have ${LIMITS.decks} decks` } };
      const courseId = typeof args.courseId === "string" && (await prisma.course.count({ where: { id: args.courseId, userId: user.id } })) ? args.courseId : null;
      await writeDecks(user.id, [{ id: makeDeckId(), title, courseId, noteId: null, createdAt: new Date().toISOString(), studiedAt: null, cards: makeCards(pairs) }, ...decks]);
      return { result: { ok: true, cards: pairs.length }, actionSummary: `Made the “${title}” deck (${pairs.length} cards)`, clientAction: { type: "navigate", path: "/flashcards" } };
    }
    case "start_focus":
      return { result: { ok: true }, actionSummary: "Started Focus mode", clientAction: { type: "focus", kind: args.kind === "task" ? "task" : args.kind === "assignment" ? "assignment" : undefined, id: typeof args.id === "string" ? args.id : undefined } };
    case "open_tool": {
      const tool = String(args.tool) as (typeof OPEN_TOOLS)[number];
      const ui: Record<string, ClientAction> = {
        got_time: { type: "ui", target: "planner-time" },
        study_planner: { type: "ui", target: "planner-study" },
        break_planner: { type: "ui", target: "planner-break" },
        workload: { type: "ui", target: "planner-workload" },
        week_recap: { type: "ui", target: "week-recap" },
        themes: { type: "ui", target: "themes" },
        customize_today: { type: "ui", target: "customize-today" },
        sidebar: { type: "ui", target: "sidebar" },
        shortcuts: { type: "ui", target: "shortcuts" },
        flashcards: { type: "navigate", path: "/flashcards" },
        christmas: { type: "navigate", path: "/rewards?tab=advent" },
      };
      const go = ui[tool];
      return go ? { result: { ok: true }, actionSummary: `Opened ${tool.replace(/_/g, " ")}`, clientAction: go } : { result: { error: `tool must be one of ${OPEN_TOOLS.join(", ")}` } };
    }
  }
  return { result: { error: "Unknown action" } };
}
