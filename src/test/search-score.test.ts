import { describe, expect, it } from "vitest";
import { searchScore } from "@/lib/search-score";

const best = (q: string, titles: string[]) => [...titles].map((t) => ({ t, s: searchScore(t, q) })).filter((x) => x.s > 0).sort((a, b) => b.s - a.s).map((x) => x.t);

describe("search ranking", () => {
  it("matches exact titles and phrases first", () => {
    expect(best("oedipus", ["Oedipus Rex shareout", "Midterm essay", "Antigone reading"])).toEqual(["Oedipus Rex shareout"]);
    expect(searchScore("Midterm essay", "midterm essay")).toBe(130);
  });
  it("keeps numbers apart", () => {
    expect(best("unit 3", ["Unit 3 test", "Unit 4 test", "Unit 30 review"])).toEqual(["Unit 3 test"]);
    expect(best("chapter 2", ["Chapter 2 reading", "Chapter 12 reading"])).toEqual(["Chapter 2 reading"]);
  });
  it("understands short forms", () => {
    expect(best("hw 3", ["Homework 3", "Homework 4", "Lab 3"])).toEqual(["Homework 3"]);
    expect(best("chem lab", ["Chemistry lab report", "Biology lab"])[0]).toBe("Chemistry lab report");
  });
  it("doesn't match short words inside other words", () => {
    expect(searchScore("Classes syllabus", "lab")).toBe(0);
    expect(best("ps 7", ["Problem Set 7", "Problem Set 6"])).toEqual(["Problem Set 7"]);
  });
  it("forgives a small typo", () => {
    expect(best("calculs", ["AP Calculus BC", "Statistics"])).toEqual(["AP Calculus BC"]);
    expect(best("chemsitry", ["Chemistry 101"])).toEqual(["Chemistry 101"]);
  });
  it("ignores filler words and accents", () => {
    expect(best("where is my spanish homework", ["Spanish homework 5", "English homework"])[0]).toBe("Spanish homework 5");
    expect(searchScore("Café discussion", "cafe")).toBeGreaterThan(0);
  });
  it("finds nothing for unrelated words", () => {
    expect(best("volcano", ["Unit 3 test", "Homework 3"])).toEqual([]);
  });
});
