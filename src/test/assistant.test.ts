import { describe, expect, it } from "vitest";
import { DateTime } from "luxon";
import { isActionRequest, claimsAction, tidyReply, fallbackReply, preserveSearchSubjects, searchRank, searchRankLoose, daysKey, TOOL_NAMES } from "@/lib/assistant/helpers";
import { parse, INLINE_SOURCE, ROW_START, settleStreaming } from "@/components/agent/chat-parse";
import { resolveNaturalDate } from "@/lib/natural-date";
import fs from "node:fs";
import path from "node:path";

describe("isActionRequest", () => {
  const actions = [
    "mark my bio lab done",
    "star the essay",
    "add a task: buy a backpack",
    "remind me about ps5 tomorrow at 7",
    "can you open the history drive",
    "change my theme to galaxy",
    "delete the note about chem",
    "move the essay to friday",
    "please sync canvas",
    "reply to ms lee and say thanks",
    "hide picture day from my calendar",
    "switch to dark mode",
    "turn off email reminders",
    "rename my list to Errands",
    "create an event lunch with maya friday 1pm",
    "open it",
  ];
  const questions = [
    "day after tommorow",
    "day after tomorrow",
    "what's due thursday?",
    "what is due tomorrow",
    "when is the bio test",
    "how many missing do i have",
    "tutorial link for william",
    "explain photosynthesis",
    "whats my grade in chem",
    "is anything due this weekend",
    "who teaches spanish",
    "list my missing work",
    "what should I focus on today",
    "why",
    "yes",
  ];
  for (const m of actions) it(`action: ${m}`, () => expect(isActionRequest(m)).toBe(true));
  for (const m of questions) it(`question: ${m}`, () => expect(isActionRequest(m)).toBe(false));
});

describe("claimsAction", () => {
  const claims = ["Done.", "Done!", "All set.", "I've marked Lab Report 2 done.", "I starred the essay for you.", "I added it to your calendar.", "I have moved it to Friday.", "I opened the drive."];
  const notClaims = [
    // The exact kind of answer that falsely triggered the nudge in the screenshot.
    "Here are your assignments due the day after tomorrow, **Thursday, October 8th**:\n\n- [HW for Thursday](#a:abc) English 9 · due Thu 9:00AM · starred",
    "You have 9 due this week, 0 missing and 15 done.",
    "Tap Mark done in the assignment window.",
    "Nothing is due Thursday. 15 done this week so far.",
    "Your essay is starred and marked high priority.",
    "Updated grades show a 94 in Bio.",
  ];
  for (const r of claims) it(`claim: ${r}`, () => expect(claimsAction(r)).toBe(true));
  for (const r of notClaims) it(`not a claim: ${r.slice(0, 40)}`, () => expect(claimsAction(r)).toBe(false));
});

describe("tidyReply", () => {
  it("removes em dashes", () => expect(tidyReply("Bio lab — due Friday")).toBe("Bio lab, due Friday"));
  it("keeps date ranges with en dashes", () => expect(tidyReply("Mon–Fri")).toBe("Mon–Fri"));
  it("drops filler sign-offs", () => expect(tidyReply("Due Friday.\n\nLet me know if you need anything else!")).toBe("Due Friday."));
  it("drops permission-asking and tool talk", () => {
    const out = tidyReply("I can't tell you without using a tool. I need to use the `list_assignments` tool. Would you like me to check that?");
    expect(out).not.toMatch(/list_assignments|would you like|without using a tool/i);
  });
  it("never leaks backticked tool names", () => {
    for (const name of TOOL_NAMES) expect(tidyReply(`Use \`${name}\` now.`)).not.toContain(name);
  });
  it("keeps the ordinary word search", () => expect(tidyReply("Try a search for it in Inbox.")).toContain("search"));
  it("keeps list newlines intact", () => {
    const md = "Due Thursday:\n\n- [A](#a:1) Bio · due Thu.\n- [B](#a:2) Eng · due Thu.\n\nThat's it.";
    expect(tidyReply(md)).toBe(md);
  });
  it("keeps nested bullet indentation", () => expect(tidyReply("- [A](#a:1) Math\n  - Questions 1 to 12 only")).toBe("- [A](#a:1) Math\n  - Questions 1 to 12 only"));
  it("drops a sentence that only talks about a tool", () => expect(tidyReply("Your essay is due Friday. I used `search` for this.")).toBe("Your essay is due Friday."));
  it("strips a bare tool name mid-sentence", () => expect(tidyReply("Checked list_assignments and nothing is due.")).not.toContain("list_assignments"));
  it("keeps genuine yes/no questions", () => expect(tidyReply("Want me to send it?")).toBe("Want me to send it?"));
});

describe("TOOL_NAMES matches the route's tools", () => {
  it("every tool defined in the route is listed", () => {
    const route = fs.readFileSync(path.resolve(__dirname, "../app/api/ai/agent/route.ts"), "utf8");
    const defined = [...route.matchAll(/fn\("([a-z_]+)"/g)].map((m) => m[1]);
    for (const name of defined) expect(TOOL_NAMES).toContain(name);
  });
});

describe("fallbackReply", () => {
  it("lists search matches as links", () => {
    const out = fallbackReply([{ matches: [{ type: "announcement", title: "Tutorials", links: ["https://x.y/z"], course: "SPAN" }] }], []);
    expect(out).toContain("[Tutorials](https://x.y/z)");
  });
  it("lists assignments as cards", () => {
    expect(fallbackReply([{ matches: [{ type: "assignment", id: "a1", title: "PS4", links: [] }] }], [])).toContain("[PS4](#a:a1)");
  });
  it("reports actions", () => expect(fallbackReply([], ["Starred \"Essay\""])).toBe('Done: Starred "Essay".'));
  it("shows drafts", () => expect(fallbackReply([{ draft: "Hi Ms Lee" }], [])).toContain("> Hi Ms Lee"));
  it("explains errors", () => expect(fallbackReply([{ error: "List not found" }], [])).toContain("List not found"));
  it("never says I couldn't do that", () => expect(fallbackReply([], [])).not.toMatch(/couldn't do that/i));
});

describe("preserveSearchSubjects", () => {
  it("adds a teacher's name after with", () => expect(preserveSearchSubjects("tutorial", "sign up for tutorial with william")).toContain("william"));
  it("adds a short follow-up's words", () => expect(preserveSearchSubjects("tutorial", "william!")).toContain("william"));
  it("doesn't duplicate", () => expect(preserveSearchSubjects("tutorial william", "tutorial with william")).toBe("tutorial william"));
});

describe("search ranking", () => {
  it("strict needs every word", () => {
    expect(searchRank("tutorial william", "Tutorials with Veena", "SPAN")).toBe(0);
    expect(searchRank("tutorial veena", "Tutorials with Veena")).toBeGreaterThan(0);
  });
  it("loose can match one title word", () => expect(searchRankLoose("tutorial william", "Tutorials with Veena")).toBeGreaterThan(0));
});

describe("chat markdown", () => {
  const linkRe = new RegExp(INLINE_SOURCE.source, "g");
  it("links names that contain brackets", () => {
    const text = "[HW for Thursday 10/8 [Link to Circe Lesson HW Chart]](#a:cmunh605v)";
    const m = linkRe.exec(text);
    expect(m?.[2]).toBe("HW for Thursday 10/8 [Link to Circe Lesson HW Chart]");
    expect(m?.[3]).toBe("#a:cmunh605v");
  });
  it("turns a bracketed-name bullet into a card row", () => {
    const m = ROW_START.exec("[HW for Thursday [Circe]](#a:abc) English 9 · due Thu 9:00AM · starred");
    expect(m?.[1]).toBe("HW for Thursday [Circe]");
    expect(m?.[2]).toBe("abc");
    expect(m?.[3]).toBe("English 9 · due Thu 9:00AM · starred");
  });
  it("parses headings, lists, nested bullets and quotes", () => {
    const blocks = parse("Lead line.\n\n### Today\n- [A](#a:1) one\n  - sub point\n- [B](#a:2) two\n\n> a tip");
    expect(blocks.map((b) => b.kind)).toEqual(["p", "h", "ul", "q"]);
    const ul = blocks[2] as { kind: "ul"; items: { text: string; sub: string[] }[] };
    expect(ul.items).toHaveLength(2);
    expect(ul.items[0].sub).toEqual(["sub point"]);
  });
  it("reads bolded and glued headings, and keeps list numbers going", () => {
    const blocks = parse("Here you go!\n\n**### Spanish 2 Quiz**\n\n1. One\n2. Two\n\n→ blank\n\n3. Three\n\nReady! ### Part 2\n##### Small\n#1 priority");
    expect(blocks.map((b) => b.kind)).toEqual(["p", "h", "ol", "p", "ol", "p", "h", "h", "p"]);
    expect(blocks[1]).toEqual({ kind: "h", text: "Spanish 2 Quiz" });
    expect((blocks[4] as { items: { n?: number }[] }).items[0].n).toBe(3);
    expect(blocks[6]).toEqual({ kind: "h", text: "Part 2" });
  });
});

describe("dates", () => {
  const tz = "America/Los_Angeles";
  // Tue Oct 6 2026, 11pm Pacific (the screenshot's evening).
  const now = DateTime.fromISO("2026-10-06T23:25:00", { zone: tz });
  it("days key names the day after tomorrow", () => {
    const key = daysKey(now);
    expect(key).toContain("Today = Tue Oct 6");
    expect(key).toContain("Tomorrow = Wed Oct 7");
    expect(key).toContain("Day after tomorrow = Thu Oct 8");
    expect(key).toContain("This weekend = Sat Oct 10 to Sun Oct 11");
    expect(key).toContain("Next week = Mon Oct 12 to Sun Oct 18");
  });
  it("resolves relative phrases", () => {
    const iso = (t: string) => resolveNaturalDate(t, now.toISO()!, tz);
    expect(DateTime.fromISO(iso("tomorrow")!).setZone(tz).toISODate()).toBe("2026-10-07");
    expect(DateTime.fromISO(iso("thursday")!).setZone(tz).toISODate()).toBe("2026-10-08");
    expect(DateTime.fromISO(iso("next friday 5pm")!).setZone(tz).toFormat("yyyy-MM-dd HH:mm")).toMatch(/2026-10-(09|16) 17:00/);
  });
});

describe("assistant tables", () => {
  it("parses a markdown table and skips its divider", () => {
    const blocks = parse("Here you go.\n\n| Class | Due |\n|---|---|\n| Biology | Fri |\n| Calculus | Mon |");
    expect(blocks[0]).toEqual({ kind: "p", text: "Here you go." });
    expect(blocks[1]).toEqual({ kind: "table", head: ["Class", "Due"], rows: [["Biology", "Fri"], ["Calculus", "Mon"]] });
  });
});

describe("streaming text", () => {
  it("hides unfinished markdown while it streams", () => {
    expect(settleStreaming("Start with **Gatsby")).toBe("Start with Gatsby");
    expect(settleStreaming("Start with **Gatsby** now")).toBe("Start with **Gatsby** now");
    expect(settleStreaming("Open [the Sho")).toBe("Open ");
    expect(settleStreaming("Open [the Shop](/rew")).toBe("Open ");
    expect(settleStreaming("Open [the Shop](/rewards) now")).toBe("Open [the Shop](/rewards) now");
    expect(settleStreaming("Type `npm")).toBe("Type npm");
  });
});
