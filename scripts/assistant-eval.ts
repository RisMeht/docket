/**
 * Real-model check of the assistant. Needs a running Docket (npm run dev)
 * with GEMINI_API_KEY and/or OPENROUTER_API_KEY set, and a signed-in session cookie:
 *
 *   DOCKET_COOKIE="docket_session=..." npm run eval:assistant
 *
 * BASE_URL defaults to http://localhost:3000. About 40 questions, roughly
 * $0.05 on the default model. Read-only questions run as-is; the few that
 * change things only touch items named "ZZ eval" and clean up after.
 */
const BASE = process.env.BASE_URL || "http://localhost:3000";
const COOKIE = process.env.DOCKET_COOKIE;
if (!COOKIE) {
  console.error("Set DOCKET_COOKIE to a signed-in docket_session cookie.");
  process.exit(1);
}

type Reply = { reply: string; actions: string[]; clientActions: { type: string }[] };
type Case = { ask: string | string[]; page?: string; expect?: { action?: boolean; client?: boolean; link?: boolean; match?: RegExp; noMatch?: RegExp } };

const TOOLS = /\b(list_assignments|get_assignment|set_assignments_done|update_assignment|create_task|update_task|create_note|update_note|search|find_people|list_inbox|open_item|open_link|list_calendar|create_event|update_event|hide_event|reply_to_message|comment_on_assignment|get_grades|manage_lists|update_settings|open_page|sync_canvas|set_appearance|get_weather)\b(?=`|\()/;
const BAD = [
  [/—/, "em dash"],
  [/would you like me to (check|look|use|search|find|pull)/i, "asks permission to look"],
  [/without (using|calling) a tool|I need to use|under development/i, "tool talk"],
  [/\bSNAPSHOT\b/, "mentions the snapshot"],
  [/I apologi[sz]e|I made a mistake/i, "apologises"],
  [/couldn't do that\.?$/i, "empty refusal"],
  [/\[[^\]]*\[[^\]]*\]\]\(/, "nested brackets in a link"],
] as const;

const CASES: Case[] = [
  { ask: "day after tomorrow", expect: { noMatch: /no idea/i } },
  { ask: "day after tommorow" },
  { ask: "what's due tomorrow", expect: { link: true } },
  { ask: "what's due thursday?" },
  { ask: "anything due this weekend?" },
  { ask: "what's due next week" },
  { ask: "what am I missing", expect: { link: true } },
  { ask: "what should I work on tonight" },
  { ask: "how many assignments do I have this week" },
  { ask: "what's my grade in english" },
  { ask: "what are my grades" },
  { ask: "who teaches my english class" },
  { ask: "any new announcements?" },
  { ask: "do I have unread messages from teachers" },
  { ask: "what's on my calendar this week" },
  { ask: "tutorial link" },
  { ask: ["tutorial link", "Which class?", "english"] },
  { ask: "find the syllabus for english" },
  { ask: "explain photosynthesis in two sentences" },
  { ask: "what's the weather" },
  { ask: "plan my evening" },
  { ask: "what's the biggest assignment coming up" },
  { ask: "open my grades page", expect: { client: true } },
  { ask: "show me the themes", expect: { client: true } },
  { ask: "switch to dark mode", expect: { client: true } },
  { ask: "make the background galaxy", expect: { client: true } },
  { ask: "add a task ZZ eval buy a backpack next friday 5pm", expect: { action: true } },
  { ask: "add ZZ eval study session to my calendar saturday 2pm", expect: { action: true } },
  { ask: "write a note called ZZ eval with the text hello", expect: { action: true } },
  { ask: "star my next assignment", expect: { action: true } },
  { ask: "unstar my next assignment", expect: { action: true } },
  { ask: "remind me about my next assignment tomorrow at 7pm", expect: { action: true } },
  { ask: "draft a comment to my teacher on my next assignment asking for an extension", expect: { match: /extension/i } },
  { ask: "what's due today", page: "/today" },
  { ask: "what is this", page: "/calendar" },
  { ask: "summarize my week" },
  { ask: "am I behind?" },
  { ask: "what did I get on my last graded assignment" },
  { ask: "delete the ZZ eval task", expect: { action: true } },
  { ask: "delete the ZZ eval event from my calendar", expect: { action: true } },
  { ask: "delete the ZZ eval note", expect: { action: true } },
];

async function ask(c: Case): Promise<Reply> {
  const list = Array.isArray(c.ask) ? c.ask : [c.ask];
  const messages = list.map((content, i) => ({ role: i % 2 ? "assistant" : "user", content }));
  const res = await fetch(`${BASE}/api/ai/agent`, { method: "POST", headers: { "Content-Type": "application/json", Cookie: COOKIE! }, body: JSON.stringify({ messages, page: c.page ?? "/today" }) });
  if (!res.ok) throw new Error(`HTTP ${res.status}: ${await res.text()}`);
  return res.json();
}

async function main() {
  let ok = 0;
  for (const c of CASES) {
    const label = Array.isArray(c.ask) ? c.ask.join(" → ") : c.ask;
    const problems: string[] = [];
    let r: Reply | null = null;
    try {
      r = await ask(c);
    } catch (err) {
      problems.push(String(err));
    }
    if (r) {
      if (!r.reply?.trim()) problems.push("empty reply");
      for (const [re, why] of BAD) if (re.test(r.reply)) problems.push(why);
      if (TOOLS.test(r.reply)) problems.push("names a tool");
      const e = c.expect ?? {};
      if (e.action && !r.actions.length) problems.push("no action ran");
      if (e.client && !r.clientActions.length) problems.push("nothing opened or changed on screen");
      if (e.link && !/\]\(#a:/.test(r.reply)) problems.push("no assignment cards");
      if (e.match && !e.match.test(r.reply)) problems.push(`expected ${e.match}`);
      if (e.noMatch?.test(r.reply)) problems.push(`unexpected ${e.noMatch}`);
    }
    if (!problems.length) ok++;
    console.log(`${problems.length ? "✗" : "✓"} ${label}${problems.length ? `\n    ${problems.join(", ")}` : ""}\n    ${(r?.reply ?? "").replace(/\n+/g, " ⏎ ").slice(0, 220)}`);
  }
  console.log(`\n${ok}/${CASES.length} passed`);
  process.exit(ok === CASES.length ? 0 : 1);
}

void main();
