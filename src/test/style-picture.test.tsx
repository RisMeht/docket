import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { Customize } from "@/components/rewards/customize";
import type { R } from "@/components/rewards/item-card";
import { DEFAULT_AVATAR, type AvatarConfig } from "@/lib/rewards/avatar";

/** Just enough of useRewards() for Style > Edit look to draw. */
function rewards(p: { avatar?: AvatarConfig | null; mono?: string | null; avatarPic?: boolean; icon?: string | null }): R {
  const base = {
    avatar: p.avatar ?? null,
    mono: p.mono ?? null,
    avatarPic: p.avatarPic ?? false,
    equipped: { icon: p.icon ?? null, frame: null, effect: null, title: null, flame: null, glow: null, sound: null, banner: null, namestyle: null, pet: null },
    looks: [],
    state: null,
    progress: null,
    owns: () => false,
  };
  return new Proxy(base, { get: (t, k) => (k in t ? t[k as keyof typeof t] : async () => true) }) as unknown as R;
}

const draw = (r: R) => renderToStaticMarkup(<Customize r={r} name="Fresh Student" initials="FS" onShop={() => {}} />);
const pressed = (html: string, label: string) => new RegExp(`aria-pressed="true"[^>]*aria-label="${label}"|aria-label="${label}"[^>]*aria-pressed="true"`).test(html);

describe("Style > Edit look picture", () => {
  it("ticks the Blue initials for a fresh account, since that's what everyone sees", () => {
    const html = draw(rewards({}));
    expect(pressed(html, "Blue initials")).toBe(true);
    expect(html).toMatch(/aria-pressed="false"[^>]*>(?:(?!<\/button>).)*Character/);
    // Nothing to save until they pick something else.
    expect(html).toMatch(/> Saved<\/button>/);
  });
  it("ticks the character once one is saved and showing", () => {
    const html = draw(rewards({ avatar: DEFAULT_AVATAR, avatarPic: true }));
    expect(pressed(html, "Blue initials")).toBe(false);
    expect(html).toMatch(/aria-pressed="true"[^>]*>(?:(?!<\/button>).)*Character/);
  });
  it("ticks the initials colour they picked", () => {
    const html = draw(rewards({ avatar: DEFAULT_AVATAR, avatarPic: true, mono: "#5b5bd6" }));
    expect(pressed(html, "Indigo initials")).toBe(true);
    expect(pressed(html, "Blue initials")).toBe(false);
  });
  it("ticks Blue when a saved character is hidden and there's no icon (Blue is what shows)", () => {
    expect(pressed(draw(rewards({ avatar: DEFAULT_AVATAR, avatarPic: false })), "Blue initials")).toBe(true);
  });
});
