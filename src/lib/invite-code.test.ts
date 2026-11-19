import { describe, expect, it } from "vitest";
import { parseInviteCode } from "@/lib/invite-code";

describe("parseInviteCode", () => {
  it("takes a bare code in any case", () => {
    expect(parseInviteCode("k7qm2p")).toBe("K7QM2P");
    expect(parseInviteCode("  K7QM2P ")).toBe("K7QM2P");
  });
  it("pulls the code out of a pasted link", () => {
    expect(parseInviteCode("https://docketplanner.me/r/k7qm2p")).toBe("K7QM2P");
    expect(parseInviteCode("docketplanner.me/signup?ref=K7QM2P")).toBe("K7QM2P");
  });
  it("rejects junk", () => {
    expect(parseInviteCode("")).toBeNull();
    expect(parseInviteCode("hello")).toBeNull();
    expect(parseInviteCode("K7QM2P1")).toBeNull();
    expect(parseInviteCode("https://docketplanner.me/today")).toBeNull();
  });
});
