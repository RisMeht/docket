/*
 * Avatar pieces the current art doesn't draw. Owners get their gems back
 * once (see refundRetired in server.ts); the number is what's refunded.
 *
 * Nov 2026: the earlier outfits, a few hats and extras (Adventurer art).
 * Dec 2026: Docket's own characters replaced Adventurer (near-duplicate
 * hairstyles left), then Avataaars replaced those, so every piece sold for
 * either is refunded. Later in Dec 2026 KayKit's 3D characters replaced
 * Avataaars; its pieces are refunded too (backdrops kept their ids). Saved avatars switch to the closest free style
 * (upgradeAvatar in avatar.ts).
 */
export const RETIRED_AVATAR: Record<string, number> = {
  // Dec 2026: KayKit characters replaced Avataaars, so every Avataaars piece (backdrops stay).
  ...{ "aa-hair-shaggy": 100, "aa-hair-frizzle": 100, "aa-hair-sweep": 300, "aa-hair-sharpbob": 300, "aa-hair-strand": 300, "aa-hair-curvy": 300, "aa-hair-twists": 300, "aa-hair-dreads": 300, "aa-hair-bighair": 300, "aa-hair-mullet": 800, "aa-hair-froband": 800, "aa-hair-frida": 2400, "aa-hat-fedora": 800, "aa-hat-catbeanie": 800, "aa-glasses-wayfarers": 300, "aa-glasses-bigframes": 300, "aa-glasses-aviators": 800, "aa-fit-collar": 300, "aa-fit-overalls": 300, "aa-fit-blazer": 800, "aa-fit-blazersweater": 800, "aa-tee-pizza": 100, "aa-tee-hola": 100, "aa-tee-bear": 100, "aa-tee-deer": 300, "aa-tee-bat": 300, "aa-tee-skullline": 300, "aa-tee-skull": 300, "aa-eyes-wow": 100, "aa-eyes-roll": 300, "aa-eyes-wacky": 300, "aa-mouth-tongue": 100, "aa-mouth-snack": 100, "aa-mouth-disbelief": 300, "aa-mouth-grimace": 300, "aa-mouth-gasp": 300, "aa-hat-pombeanie": 300, "aa-hat-earflap": 300, "aa-hat-santa": 300, "aa-tee-diamond": 800 },
  // Dec 2026: Avataaars replaced Docket's own drawings, so every piece sold for those.
  ...{ "av-hair-afro": 300, "av-hair-curly": 300, "av-hair-wavy": 300, "av-hair-locs": 300, "av-hair-braids": 300, "av-hair-boxbraids": 300, "av-hair-dreadlocs": 300, "av-hair-spacebuns": 300, "av-hair-messybun": 300, "av-hair-highpony": 300, "av-hair-curtain": 300, "av-hair-pixie": 100, "av-hair-undercut": 300, "av-hair-spiky": 300, "av-hair-mohawk": 800, "av-hair-topknot": 300, "av-hair-flower": 300, "av-face-blush": 100, "av-face-tongue": 100, "av-face-side": 100, "av-face-focused": 300, "av-fit-denim": 300, "av-fit-varsity": 800, "av-fit-buttonup": 100, "av-fit-overalls": 300, "av-fit-turtleneck": 100, "av-fit-puffer": 300, "av-fit-blazer": 800, "av-fit-starry": 800, "av-fit-astronaut": 2400, "av-hat-beanie": 100, "av-hat-cap": 100, "av-hat-bucket": 300, "av-hat-flowers": 300, "av-hat-headphones": 300, "av-hat-wizard": 800, "av-hat-catears": 300, "av-hat-bandana": 100, "av-acc-roundglasses": 100, "av-acc-wayfarers": 300, "av-acc-sunglasses": 300, "av-acc-prescription": 100, "av-acc-kurt": 300, "av-acc-heartshades": 300, "av-acc-starshades": 800, "av-acc-earrings": 100, "av-acc-hoops": 300, "av-acc-freckles": 100, "av-acc-blush": 100, "av-acc-birthmark": 100, "av-acc-moustache": 300, "av-acc-bandaid": 100, "av-acc-star": 100, "av-bg-notebook": 100, "av-bg-confetti": 100, "av-bg-sunset": 300, "av-bg-galaxy": 800, "av-bg-aurora": 800, "av-bg-library": 300, "av-bg-beach": 300, "av-bg-city": 300, "av-fit-holiday": 800, "av-fit-peacoat": 300, "av-hat-santa": 300, "av-hat-earmuffs": 100, "av-hat-antlers": 300, "av-bg-snow": 100, "av-fit-finals": 800, "av-acc-snowflake": 300, "av-fit-sequin": 800, "av-hat-party": 300 },
  "av-outfit-sweater": 180, "av-outfit-overalls": 180, "av-outfit-denim": 200, "av-outfit-varsity": 350, "av-outfit-xmas": 300, "av-outfit-suit": 650,
  "av-outfit-astronaut": 1200, "av-outfit-puffer": 280, "av-outfit-band": 200, "av-outfit-pizza": 160, "av-outfit-bear": 160, "av-outfit-bat": 180, "av-outfit-diamond": 240,
  "av-hat-fedora": 260, "av-hat-earflap": 220, "av-hat-cozy": 160, "av-hat-catbeanie": 280, "av-acc-beard": 180, "av-acc-scarf": 140, "av-acc-bubble": 160,
  "av-hair-frizzle": 300, "av-hair-shortcurly": 300, "av-hair-shortround": 100, "av-hair-bighair": 300, "av-hair-twists": 300, "av-hair-shortlocs": 300,
  "av-hair-sleek": 300, "av-hair-shoulder": 300, "av-hair-blunt": 300, "av-hair-swoop": 300, "av-hair-choppy": 300, "av-hair-tousled": 100,
  "av-hair-flowerbangs": 300, "av-hair-sidebob": 300, "av-hair-meadow": 300, "av-hair-fluffybob": 300, "av-hair-swept": 300, "av-hair-twinbuns": 300, "av-hair-sidepart": 100,
};
