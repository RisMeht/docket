import { describe, expect, it } from "vitest";
import { navKind } from "@/lib/view-transition";

describe("page change direction", () => {
  it("tabs slide toward the tab you picked", () => {
    expect(navKind("/today", "/inbox")).toEqual({ kind: "tab", dir: 1 });
    expect(navKind("/more", "/calendar")).toEqual({ kind: "tab", dir: -1 });
  });
  it("drilling in pushes, going up pops", () => {
    expect(navKind("/courses", "/courses/abc")).toEqual({ kind: "push", dir: 1 });
    expect(navKind("/more", "/settings/notifications")).toEqual({ kind: "push", dir: 1 });
    expect(navKind("/courses/abc", "/courses")).toEqual({ kind: "pop", dir: -1 });
    expect(navKind("/courses/abc/grades", "/today")).toEqual({ kind: "pop", dir: -1 });
  });
  it("same-depth pages that aren't tabs crossfade", () => {
    expect(navKind("/grades", "/projects")).toEqual({ kind: "tab", dir: 1 });
  });
});

import { matchCourse, parseTask } from "@/lib/parse-task";
const courses = [
  { id: "bio", name: "Biology Honors - Block 2", courseCode: "BIO201" },
  { id: "his", name: "History 9 - World to 1500 A - Block 4", courseCode: "HIST101A" },
  { id: "spa", name: "Spanish 3A - Block 1", courseCode: "SPAN301A" },
];
describe("quick add finds the class", () => {
  it("matches a short or full word of one class", () => {
    expect(matchCourse("bio lab friday 3pm high", courses)?.id).toBe("bio");
    expect(matchCourse("history essay", courses)?.id).toBe("his");
    expect(matchCourse("span vocab", courses)?.id).toBe("spa");
  });
  it("ignores task words and course-name noise", () => {
    expect(matchCourse("lab report block", courses)).toBeNull();
    expect(matchCourse("read chapter 4", courses)).toBeNull();
  });
  it("still pulls date, time and priority", () => {
    const p = parseTask("bio lab friday 3pm high");
    expect(p.priority).toBe("high");
    expect(p.hasTime).toBe(true);
    expect(p.due?.weekday).toBe(5);
  });
});
