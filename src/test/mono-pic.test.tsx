import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { RewardAvatar } from "@/components/rewards/parts";
import { DEFAULT_AVATAR, DEFAULT_MONO, shownAvatar } from "@/lib/rewards/avatar";
import { Monogram, initialsOf } from "@/components/app-shell/monogram";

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

describe("default picture", () => {
  it("is the solid Blue initials for a fresh account and for old or empty prefs", () => {
    for (const avatar of [null, undefined, shownAvatar(null), shownAvatar({}), shownAvatar({ mono: "#c0ffee" }), shownAvatar({ avatar: DEFAULT_AVATAR, avatarPic: false })]) {
      const html = renderToStaticMarkup(<RewardAvatar initials="FS" icon={null} frame={null} avatar={avatar} />);
      expect(html).toContain(`background:${DEFAULT_MONO}`);
      expect(html).toContain("text-white");
      expect(html).not.toContain("gradient");
    }
    expect(DEFAULT_MONO).toBe("#3b6fe0");
  });
  it("never covers a chosen picture", () => {
    expect(renderToStaticMarkup(<RewardAvatar initials="FS" icon={null} frame={null} avatar={shownAvatar({ mono: "#111113" })} />)).toContain("background:#111113");
    expect(renderToStaticMarkup(<RewardAvatar initials="FS" icon={null} frame={null} avatar={DEFAULT_AVATAR} />)).not.toContain(`background:${DEFAULT_MONO}`);
    expect(renderToStaticMarkup(<RewardAvatar initials="FS" icon="icon-folio" frame={null} avatar={null} />)).not.toContain(`background:${DEFAULT_MONO}`);
  });
  it("is what a person's monogram shows when no colour was picked", () => {
    const html = renderToStaticMarkup(<Monogram name="Gold Hash" />);
    expect(html).toContain(`background:${DEFAULT_MONO}`);
    expect(html).not.toContain("linear-gradient");
    expect(renderToStaticMarkup(<Monogram name="Team" shape="tile" />)).toContain("linear-gradient");
  });
});
