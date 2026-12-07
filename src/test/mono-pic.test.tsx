import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { RewardAvatar } from "@/components/rewards/parts";
import { DEFAULT_AVATAR } from "@/lib/rewards/avatar";
import { initialsOf } from "@/components/app-shell/monogram";

describe("initials picture", () => {
  it("draws white initials on the picked color in the avatar's spot", () => {
    const html = renderToStaticMarkup(<RewardAvatar initials={initialsOf("Maya R.")} icon={null} frame="frame-crown" avatar={{ ...DEFAULT_AVATAR, mono: "#111113" }} className="size-9" />);
    expect(html).toContain("MR");
    expect(html).toContain("background:#111113");
    expect(html).toContain("text-white");
    expect(html).toContain("frame-crown");
    expect(html).toContain("rounded-full");
  });
  it("draws the character when no initials are picked", () => {
    const html = renderToStaticMarkup(<RewardAvatar initials="MR" icon={null} frame={null} avatar={DEFAULT_AVATAR} />);
    expect(html).not.toContain("background:#111113");
  });
});
