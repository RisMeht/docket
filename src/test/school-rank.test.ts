import { describe, expect, it } from "vitest";
import { matches, rankSchools } from "@/lib/canvas/school-rank";

// What Canvas's public search returned for "providence" (2026-12-16).
const PROVIDENCE_SEARCH = [
  { name: "Providence Academy", domain: "providenceacademy.instructure.com" },
  { name: "Providence College", domain: "canvas.providence.edu" },
  { name: "Providence Day School", domain: "providenceday.instructure.com" },
  { name: "Providence Day School (Parents)", domain: "providenceday.instructure.com" },
];

describe("school search ranking", () => {
  it("puts the Canvas Providence students really use first", () => {
    const r = rankSchools({ query: "providence", listed: PROVIDENCE_SEARCH, probed: ["providence.instructure.com"], connected: [{ host: "providencepsd.instructure.com", count: 6 }] });
    expect(r[0]).toEqual({ name: "Providence Public School District", domain: "providencepsd.instructure.com", verified: true });
    expect(r[1].domain).toBe("providence.instructure.com");
    expect(new Set(r.map((x) => x.domain)).size).toBe(r.length);
  });

  it("knows the district even before anyone from it has connected", () => {
    const r = rankSchools({ query: "Providence", listed: PROVIDENCE_SEARCH, probed: ["providence.instructure.com"], connected: [] });
    expect(r[0].domain).toBe("providencepsd.instructure.com");
    const pub = rankSchools({ query: "providence public", listed: [], probed: [], connected: [] });
    expect(pub[0].domain).toBe("providencepsd.instructure.com");
  });

  it("ranks connected schools by how many students use them, and ignores one-offs", () => {
    const r = rankSchools({
      query: "north",
      listed: [{ name: "Northfield", domain: "northfield.instructure.com" }],
      probed: [],
      connected: [{ host: "northside.instructure.com", count: 3 }, { host: "northwood.instructure.com", count: 9 }, { host: "northpole.instructure.com", count: 1 }],
    });
    expect(r.map((x) => x.domain)).toEqual(["northwood.instructure.com", "northside.instructure.com", "northfield.instructure.com"]);
  });

  it("a connected school that doesn't match the words stays out", () => {
    const r = rankSchools({ query: "nueva", listed: [], probed: ["nueva.instructure.com"], connected: [{ host: "providencepsd.instructure.com", count: 6 }] });
    expect(r.map((x) => x.domain)).toEqual(["nueva.instructure.com"]);
  });

  it("keeps the old order otherwise: exact name, then a guess, then the rest", () => {
    const r = rankSchools({ query: "ucla", listed: [{ name: "UCLA Extension", domain: "uclaextension.instructure.com" }, { name: "UCLA", domain: "bruinlearn.ucla.edu" }], probed: ["ucla.instructure.com"], connected: [] });
    expect(r.map((x) => x.domain)).toEqual(["bruinlearn.ucla.edu", "uclaextension.instructure.com"]);
  });

  it("matches words in a name", () => {
    expect(matches("prov day", "Providence Day School", "providenceday.instructure.com")).toBe(true);
    expect(matches("day", "Providence Day School", "x.instructure.com")).toBe(true);
    expect(matches("zzz", "Providence Day School", "x.instructure.com")).toBe(false);
  });
});
