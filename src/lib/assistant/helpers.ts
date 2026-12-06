/*
 * The assistant's pure helpers (no database, no network), kept apart from
 * the route so they're unit-tested in src/test/assistant.test.ts.
 */
import { DateTime } from "luxon";

export function plainText(html: string | null): string {
  return (html ?? "").replace(/<[^>]+>/g, " ").replace(/&nbsp;/gi, " ").replace(/&amp;/gi, "&").replace(/\s+/g, " ").trim();
}

export const norm = (value: string) => value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
/** A fresh hello has no assignment question. Keep it deterministic and
 * avoid inventing a workload summary (or paying for a model call). */
export function greetingReply(message: string, name: string): string | null {
  if (!/^(?:hi|hello|hey|hiya|hey there|good morning|good afternoon|good evening)(?: docket)?$/.test(norm(message))) return null;
  const first = name.trim().split(/\s+/)[0];
  return `Hi${first ? ` ${first}` : ""}! What can I help you with?`;
}

export const SEARCH_STOP_WORDS = new Set(["the", "a", "an", "for", "to", "of", "in", "on", "and", "or", "is", "was", "where", "find", "look", "search", "link", "can", "you", "your", "my", "me", "please", "tell", "show", "get", "do", "does", "did", "how", "what", "which", "who", "about", "need", "should", "could", "would", "check", "anything", "any", "her", "his", "their"]);
export function searchRank(query: string, ...parts: (string | null | undefined)[]): number {
  const normalize = (value: string) => value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  const q = normalize(query);
  const text = normalize(parts.filter(Boolean).join(" "));
  if (!q || !text) return 0;
  const title = normalize(parts[0] ?? "");
  if (text.includes(q)) return 120 + (title.includes(q) ? 55 : 0);
  const stem = (term: string) => term.endsWith("ies") && term.length > 4 ? `${term.slice(0, -3)}y` : term.endsWith("s") && term.length > 4 ? term.slice(0, -1) : term;
  const terms = [...new Set(q.split(" ").filter((term) => term.length > 1 && !SEARCH_STOP_WORDS.has(term)).map(stem))];
  if (!terms.length) return 0;
  const words = text.split(" ");
  const titleWords = title.split(" ");
  const found = terms.filter((term) => words.some((word) => word === term || word.startsWith(term)));
  // For names and topic searches, require every meaningful word to be backed
  // by the same Canvas record. Partial matches were returning a different
  // teacher's link when one generic word (like "tutorial") happened to match.
  if (found.length !== terms.length) return 0;
  const titleHits = terms.filter((term) => titleWords.some((word) => word === term || word.startsWith(term))).length;
  const directUrl = parts.some((part) => /https?:\/\//i.test(part ?? ""));
  return 70 + terms.length * 5 + titleHits * 12 + (directUrl ? 5 : 0);
}

/** Fallback when nothing matches every word: rank by how many of the
 * meaningful words a record has (at least half, and at least one in its
 * title or two overall). Results are marked partial so the model says so. */
export function searchRankLoose(query: string, ...parts: (string | null | undefined)[]): number {
  const strict = searchRank(query, ...parts);
  if (strict) return strict;
  const normalize = (value: string) => value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  const stem = (term: string) => term.endsWith("ies") && term.length > 4 ? `${term.slice(0, -3)}y` : term.endsWith("s") && term.length > 4 ? term.slice(0, -1) : term;
  const terms = [...new Set(normalize(query).split(" ").filter((t) => t.length > 1 && !SEARCH_STOP_WORDS.has(t)).map(stem))];
  if (terms.length < 2) return 0;
  const words = normalize(parts.filter(Boolean).join(" ")).split(" ");
  const titleWords = normalize(parts[0] ?? "").split(" ");
  const hit = (list: string[], t: string) => list.some((w) => w === t || w.startsWith(t));
  const found = terms.filter((t) => hit(words, t)).length;
  const inTitle = terms.filter((t) => hit(titleWords, t)).length;
  if (found * 2 < terms.length || (inTitle === 0 && found < 2)) return 0;
  return 10 + Math.round((found / terms.length) * 40) + inTitle * 8;
}

export type Ranker = typeof searchRank;

export function preserveSearchSubjects(query: string, message: string): string {
  const ignored = new Set(["the", "a", "an", "my", "our", "their", "this", "that", "assignment", "assignments", "class", "course", "teacher", "link", "page", "resource", "tutorial", "announcement", "message", "mr", "mrs", "ms", "dr", "with", "from", "by", "one", "it", "yes", "yeah", "yep", "nope", "okay", "thanks", "sure"]);
  const subjects = [...message.matchAll(/\b(?:for|from|by|with|about|regarding|named|called)\s+(?:the\s+|my\s+|mr\.?\s+|mrs\.?\s+|ms\.?\s+|dr\.?\s+)?([a-z][a-z'-]{2,})/gi)]
    .map((match) => match[1].toLowerCase())
    .filter((word) => !ignored.has(word));
  // A short reply ("william!", "the spanish one") is itself the subject.
  const bare = norm(message).split(" ").filter(Boolean);
  if (bare.length <= 3) subjects.push(...bare.filter((w) => w.length > 2 && !SEARCH_STOP_WORDS.has(w) && !ignored.has(w)));
  const current = new Set(query.toLowerCase().match(/[a-z0-9]+/g) ?? []);
  const missing = [...new Set(subjects)].filter((word) => !current.has(word));
  return missing.length ? `${query} ${missing.join(" ")}`.trim() : query;
}


/** If the model goes blank, answer from what the tools found instead of
 * a useless "I couldn't do that". */
export function fallbackReply(results: unknown[], actions: string[]): string {
  if (actions.length) return `Done: ${actions.join("; ")}.`;
  for (const r of [...results].reverse()) {
    if (!r || typeof r !== "object") continue;
    const o = r as Record<string, unknown>;
    if (typeof o.error === "string") return `That didn't work: ${o.error}`;
    if (typeof o.draft === "string") return `Here's the draft. Want me to send it?\n\n> ${o.draft}`;
    const list = (Array.isArray(o.matches) ? o.matches : Array.isArray(o.events) ? o.events : Array.isArray(o.items) ? o.items : null) as Record<string, unknown>[] | null;
    if (list?.length) {
      const lines = list.slice(0, 6).map((m) => {
        const title = String(m.title ?? m.name ?? "Item");
        const link = Array.isArray(m.links) && m.links.length ? String(m.links[0]) : typeof m.url === "string" ? m.url : null;
        const meta = [m.course, m.by && `by ${m.by}`, m.start ?? m.posted].filter(Boolean).join(" · ");
        const head = m.type === "assignment" && m.id ? `[${title}](#a:${m.id})` : link ? `[${title}](${link})` : `**${title}**`;
        return `- ${head}${meta ? ` · ${meta}` : ""}`;
      });
      return `Here's what I found:\n\n${lines.join("\n")}`;
    }
    if (typeof o.note === "string" && Array.isArray(o.matches) && !o.matches.length) return o.note.split(". Say")[0].replace(/^Nothing/, "I couldn't find anything") + ".";
  }
  return "Sorry, I lost my train of thought there. Could you ask that again?";
}

/** Every tool name the model might leak into its text. Kept in sync with
 * TOOLS in the agent route (a unit test checks it). */
export const TOOL_NAMES = [
  "list_assignments", "get_assignment", "set_assignments_done", "update_assignment", "create_task", "update_task", "create_note", "update_note",
  "set_class_color", "get_course_overview", "search", "find_people", "list_inbox", "open_item", "open_link", "list_calendar", "list_events",
  "create_event", "update_event", "hide_event", "reply_to_message", "comment_on_assignment", "mark_inbox_read", "get_grades", "manage_lists",
  "update_settings", "report_bug", "open_page", "offer_actions", "sync_canvas", "set_appearance", "get_weather", "docket_action",
  "read_assignment_material", "make_notecards",
];

const ACTION_VERBS = /\b(mark|marks|check off|uncheck|add|create|make|new|star|unstar|pin|unpin|delete|remove|clear|move|change|switch|set|turn (on|off)|remind|reschedule|push|rename|recolou?r|colou?r|hide|unhide|show again|open|pull up|reply|respond|send|comment|email|sync|refresh|edit|update|prioriti[sz]e|archive|schedule|book|put|save|note down|write down|cancel)\b/i;

/** Did the student ask Docket to *do* something (vs. ask a question)? */
export function isActionRequest(message: string): boolean {
  const m = message.trim().toLowerCase();
  if (!m) return false;
  // Pure questions about what exists are not actions.
  if (/^(what|whats|what's|when|where|who|which|how many|how much|is|are|do i|does|did|why|show me what|list|tell me)\b/.test(m) && !/\b(can you|could you|please)\b/.test(m)) return false;
  return ACTION_VERBS.test(m);
}

/** Does the reply claim it already did something? Only first-person
 * completion or a bare "Done." count; words like "done" inside a list of
 * assignments ("15 done", "Mark done") must not. */
export function claimsAction(reply: string): boolean {
  const r = reply.trim();
  if (/^(done|all set|got it|all done|finished)[.!]?(\s|$)/i.test(r)) return true;
  return /\bI(?:'ve| have| just)? (marked|added|created|opened|starred|unstarred|deleted|removed|changed|updated|set|moved|switched|renamed|hid|hidden|sent|replied|scheduled|synced|pinned|recolou?red)\b/i.test(r);
}

/** A two-week calendar key for the model, so "day after tomorrow" or
 * "this weekend" is read off a list instead of computed. */
export function daysKey(now: DateTime): string {
  const day = now.startOf("day");
  const names = ["Today", "Tomorrow", "Day after tomorrow"];
  const lines = Array.from({ length: 14 }, (_, i) => {
    const d = day.plus({ days: i });
    return `${names[i] ? `${names[i]} = ` : ""}${d.toFormat("ccc LLL d")}`;
  });
  const sat = day.plus({ days: (6 - day.weekday + 7) % 7 });
  const endWeek = day.endOf("week");
  const nextMon = endWeek.plus({ days: 1 }).startOf("day");
  return [
    lines.join(" · "),
    `This weekend = ${sat.toFormat("ccc LLL d")} to ${sat.plus({ days: 1 }).toFormat("ccc LLL d")}`,
    `This week = today to ${endWeek.toFormat("ccc LLL d")} · Next week = ${nextMon.toFormat("ccc LLL d")} to ${nextMon.plus({ days: 6 }).toFormat("ccc LLL d")}`,
  ].join("\n");
}

/** House style the model doesn't always follow, plus guards against things
 * a student should never see: tool names, "would you like me to check",
 * apologies about tools, em dashes, filler sign-offs. */
export function tidyReply(text: string | null | undefined): string {
  const t = (text ?? "")
    .replace(/\s*—\s*|\s+–\s+/g, ", ")
    .replace(/\n{3,}/g, "\n\n")
    .replace(/\n*(let me know if (you need|there's) anything else[^\n]*|hope this helps[^\n]*)$/i, "");
  const tool = new RegExp(`(?:the |a |my )?(?:\`(?:${TOOL_NAMES.join("|")})\`|\\b(?:${TOOL_NAMES.filter((n) => n.includes("_")).join("|")})\\b|\\bsearch tool\\b)(?: tool| function)?`, "g");
  const permission = /\b(would you like me to|do you want me to|shall i|should i)\b.*\b(check|look|use|search|find|pull up|list)\b/i;
  const toolTalk = /\b(without using a tool|i need to use|i('m| am) still (under development|learning)|i (used|called|ran|will use|'ll use))\b/i;
  // Line by line so lists and paragraphs keep their newlines.
  return t
    .split("\n")
    .map((line) => {
      const sentences = line.match(/[^.?!]+(?:[.?!]+|$)\s*/g) ?? [line];
      return sentences
        .filter((s) => !permission.test(s) && !(toolTalk.test(s) && (new RegExp(tool.source).test(s) || /tool/i.test(s))) && !/\b(without using a tool|under development)\b/i.test(s))
        .map((s) => s.replace(tool, "").replace(/(\S)\s+([,.])/g, "$1$2").replace(/(\S) {2,}/g, "$1 "))
        .join("")
        .trimEnd();
    })
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}
