/*
 * Avatar pieces the current art doesn't draw. Owners get their gems back
 * once (see refundRetired in server.ts); the number is what's refunded.
 *
 * Nov 2026: the earlier outfits, a few hats and extras (Adventurer art).
 * Dec 2026: Docket's own characters replaced Adventurer. Hairstyles that
 * were near-duplicates there left; saved avatars switch to the nearest free
 * style (HAIR_FALLBACK in avatar.ts).
 */
export const RETIRED_AVATAR: Record<string, number> = {
  "av-outfit-sweater": 180, "av-outfit-overalls": 180, "av-outfit-denim": 200, "av-outfit-varsity": 350, "av-outfit-xmas": 300, "av-outfit-suit": 650,
  "av-outfit-astronaut": 1200, "av-outfit-puffer": 280, "av-outfit-band": 200, "av-outfit-pizza": 160, "av-outfit-bear": 160, "av-outfit-bat": 180, "av-outfit-diamond": 240,
  "av-hat-fedora": 260, "av-hat-earflap": 220, "av-hat-cozy": 160, "av-hat-catbeanie": 280, "av-acc-beard": 180, "av-acc-scarf": 140, "av-acc-bubble": 160,
  "av-hair-frizzle": 300, "av-hair-shortcurly": 300, "av-hair-shortround": 100, "av-hair-bighair": 300, "av-hair-twists": 300, "av-hair-shortlocs": 300,
  "av-hair-sleek": 300, "av-hair-shoulder": 300, "av-hair-blunt": 300, "av-hair-swoop": 300, "av-hair-choppy": 300, "av-hair-tousled": 100,
  "av-hair-flowerbangs": 300, "av-hair-sidebob": 300, "av-hair-meadow": 300, "av-hair-fluffybob": 300, "av-hair-swept": 300, "av-hair-twinbuns": 300, "av-hair-sidepart": 100,
};
