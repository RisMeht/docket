import { checkDraftId, makeDraftId } from "@/lib/assistant/send-guard";

/*
 * The assistant asks before it changes anything. A tool that would change
 * the student's Docket doesn't run during the chat; it comes back as a
 * pending action with an OK button, sealed (HMAC, 30 minutes) to this
 * student, this tool and these exact arguments. Tapping OK sends the seal
 * back and only then does it run, so nothing can be swapped in between.
 * Looking things up and opening pages never needs an OK.
 */

/** Tools that change something, so they wait for the student's OK. */
export const CONFIRM_TOOLS = new Set([
  "set_assignments_done",
  "update_assignment",
  "create_task",
  "update_task",
  "create_note",
  "update_note",
  "set_class_color",
  "create_event",
  "update_event",
  "hide_event",
  "mark_inbox_read",
  "manage_lists",
  "update_settings",
  "set_appearance",
  "report_bug",
  "docket_action",
]);

/** Some calls of a confirm tool only read (listing lists, opening a window). */
export function needsOk(tool: string, args: Record<string, unknown>): boolean {
  if (!CONFIRM_TOOLS.has(tool)) return false;
  if (tool === "manage_lists" && args.action === "list") return false;
  if (tool === "docket_action" && OPEN_ONLY.has(String(args.action))) return false;
  return true;
}

/** Stable JSON (sorted keys) so the seal doesn't depend on key order. */
export function stableJson(v: unknown): string {
  if (Array.isArray(v)) return `[${v.map(stableJson).join(",")}]`;
  if (v && typeof v === "object") return `{${Object.keys(v as object).sort().map((k) => `${JSON.stringify(k)}:${stableJson((v as Record<string, unknown>)[k])}`).join(",")}}`;
  return JSON.stringify(v ?? null);
}

export const sealAction = (userId: string, tool: string, args: Record<string, unknown>, now = Date.now()) => makeDraftId(userId, "action", tool, stableJson(args), now);
export const checkAction = (seal: unknown, userId: string, tool: string, args: Record<string, unknown>, now = Date.now()) => checkDraftId(seal, userId, "action", tool, stableJson(args), now);

/* ---------------------------------------------------------------- docket_action */

/** Everything the assistant can switch or start in Docket beyond its other tools. */
export const DOCKET_ACTIONS = [
  "christmas_mode",
  "christmas_background",
  "jingle_sounds",
  "snow",
  "rewards",
  "calm_mode",
  "league",
  "break_mode",
  "grade_goal",
  "plan_day",
  "make_flashcards",
  "start_focus",
  "open_tool",
] as const;
export type DocketActionName = (typeof DOCKET_ACTIONS)[number];
/** Just opens something on screen: no OK needed. */
const OPEN_ONLY = new Set(["start_focus", "open_tool"]);
export const OPEN_TOOLS = ["got_time", "study_planner", "break_planner", "workload", "week_recap", "flashcards", "themes", "customize_today", "sidebar", "shortcuts", "christmas"] as const;

export const DOCKET_ACTION_HELP =
  "Switch or start anything in Docket beyond the other tools. action + value: christmas_mode / christmas_background / jingle_sounds / snow / rewards (Rewards on or off) / calm_mode (quieter rewards effects) / league (in the weekly league or not): value true|false. " +
  "break_mode: start and end as yyyy-mm-dd (from DAYS), or value false to end it. grade_goal: courseId + value (percent 50 to 100, or null to clear). " +
  "plan_day: kind assignment|task, id, day yyyy-mm-dd (or null to unplan). make_flashcards: title, cards [{front, back}] (8 to 40, from the material the student gave), optional courseId. " +
  "start_focus: optional kind + id (else the soonest thing due). open_tool: tool = got_time | study_planner | break_planner | workload | week_recap | flashcards | themes | customize_today | sidebar | shortcuts | christmas.";

/** A short title and a detail line for the approval card. */
export function describeAction(tool: string, args: Record<string, unknown>, names: Record<string, string> = {}): { title: string; detail?: string } {
  const on = (v: unknown) => (v === false ? "off" : "on");
  const name = (id: unknown) => (typeof id === "string" && names[id]) || "it";
  const ids = Array.isArray(args.assignmentIds) ? (args.assignmentIds as string[]) : [];
  switch (tool) {
    case "set_assignments_done": {
      const list = ids.map((i) => names[i]).filter(Boolean);
      return { title: `Mark ${ids.length === 1 ? `“${list[0] ?? "this assignment"}”` : `${ids.length} assignments`} ${args.completed === false ? "not done" : "done"}`, detail: ids.length > 1 ? list.slice(0, 4).join(", ") : undefined };
    }
    case "update_assignment": {
      const bits = [args.starred === true && "star it", args.starred === false && "unstar it", args.priority !== undefined && `priority ${args.priority ?? "none"}`, args.hidden === true && "hide it from Today", args.hidden === false && "show it on Today", args.reminderText && `remind ${args.reminderText}`, args.personalNotes !== undefined && "update your note"].filter(Boolean);
      return { title: `Update “${name(args.assignmentId)}”`, detail: bits.join(", ") || undefined };
    }
    case "create_task":
      return { title: `Add task “${String(args.title ?? "")}”`, detail: [args.dueAtText && `due ${args.dueAtText}`, args.priority && `${args.priority} priority`, Array.isArray(args.steps) && args.steps.length && `${args.steps.length} steps`].filter(Boolean).join(" · ") || undefined };
    case "update_task":
      if (args.delete) return { title: `Delete task “${name(args.taskId)}”` };
      if (args.completed !== undefined) return { title: `Mark “${name(args.taskId)}” ${args.completed ? "done" : "not done"}` };
      return { title: `Update task “${name(args.taskId)}”`, detail: [args.title && `rename to “${args.title}”`, args.dueAtText && `due ${args.dueAtText}`, args.priority !== undefined && `priority ${args.priority ?? "none"}`, Array.isArray(args.addSteps) && `add ${args.addSteps.length} steps`].filter(Boolean).join(" · ") || undefined };
    case "create_note":
      return { title: `Create note “${String(args.title ?? "")}”` };
    case "update_note":
      return args.delete ? { title: `Delete note “${name(args.noteId)}”` } : { title: `Update note “${name(args.noteId)}”`, detail: args.append ? "Add to the end" : args.pinned !== undefined ? (args.pinned ? "Pin it" : "Unpin it") : undefined };
    case "set_class_color":
      return { title: `Change ${name(args.courseId)}'s color`, detail: String(args.color ?? "") };
    case "create_event":
      return { title: `Add event “${String(args.title ?? "")}”`, detail: [args.startText, args.endText && `to ${args.endText}`].filter(Boolean).join(" ") || undefined };
    case "update_event":
      return { title: args.delete ? "Delete this event" : "Change this event" };
    case "hide_event":
      return { title: args.all ? "Hide every event with this name from your calendar" : "Hide this event from your calendar" };
    case "mark_inbox_read":
      return { title: `Mark ${Array.isArray(args.threadIds) ? args.threadIds.length : 1} message(s) read` };
    case "manage_lists":
      return { title: args.action === "create" ? `Make a list “${args.name}”` : args.action === "rename" ? `Rename a list to “${args.name}”` : "Delete a list" };
    case "update_settings":
      return { title: "Change your settings", detail: Object.entries(args).map(([k, v]) => `${k} ${typeof v === "boolean" ? on(v) : v}`).join(", ") };
    case "set_appearance":
      return { title: "Change how Docket looks", detail: [args.mode && `${args.mode} mode`, args.scene && `${args.scene} background`, args.accent !== undefined && (args.accent ? `accent ${args.accent}` : "default accent"), args.still !== undefined && (args.still ? "pause the background" : "animate the background")].filter(Boolean).join(", ") };
    case "report_bug":
      return { title: "Send this to Docket's developer", detail: String(args.message ?? "").slice(0, 140) };
    case "docket_action": {
      const v = args.value;
      switch (args.action as DocketActionName) {
        case "christmas_mode": return { title: `Turn Christmas mode ${on(v)}`, detail: v === false ? undefined : "Lights, the Christmas Eve background, jingles and snow" };
        case "christmas_background": return { title: `Turn the Christmas Eve background ${on(v)}` };
        case "jingle_sounds": return { title: `Turn jingle bells ${on(v)}` };
        case "snow": return { title: `Turn snow ${on(v)}` };
        case "rewards": return { title: `Turn Rewards ${on(v)}`, detail: v === false ? "Hides XP, streaks and the shop. Your progress is kept." : undefined };
        case "calm_mode": return { title: `Turn calm mode ${on(v)}`, detail: "Quieter celebrations" };
        case "league": return { title: v === false ? "Leave the weekly league" : "Join the weekly league" };
        case "break_mode": return v === false ? { title: "End break mode" } : { title: "Turn on break mode", detail: `${args.start} to ${args.end}. Streaks hold and due-soon pings pause.` };
        case "grade_goal": return { title: v == null ? `Clear your goal for ${name(args.courseId)}` : `Set a ${v}% goal for ${name(args.courseId)}` };
        case "plan_day": return { title: args.day ? `Plan “${name(args.id)}” for ${args.day}` : `Unplan “${name(args.id)}”` };
        case "make_flashcards": return { title: `Make a flashcard deck “${String(args.title ?? "")}”`, detail: `${Array.isArray(args.cards) ? args.cards.length : 0} cards` };
        default: return { title: "Do this in Docket" };
      }
    }
    default:
      return { title: "Do this" };
  }
}
