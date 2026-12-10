import { describe, expect, it } from "vitest";
import { parseRollout, setEveryone } from "@/lib/rollouts";

describe("rollout flags", () => {
  it("reads missing or broken values as off", () => {
    expect(parseRollout(null)).toEqual({ everyone: false, emails: [] });
    expect(parseRollout("true")).toEqual({ everyone: false, emails: [] });
    expect(parseRollout("{oops")).toEqual({ everyone: false, emails: [] });
  });
  it("turns everyone on and off but keeps the listed emails", () => {
    const on = setEveryone('{"everyone":false,"emails":["A@school.org"]}', true);
    expect(JSON.parse(on)).toEqual({ everyone: true, emails: ["a@school.org"] });
    expect(JSON.parse(setEveryone(on, false))).toEqual({ everyone: false, emails: ["a@school.org"] });
    expect(JSON.parse(setEveryone(null, true))).toEqual({ everyone: true, emails: [] });
  });
});
