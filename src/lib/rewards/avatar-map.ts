/*
 * How a Docket avatar maps onto the Adventurer art (by Lisa Wischofsky,
 * CC BY 4.0, via DiceBear; credited in the avatar studio). Adventurer draws
 * the head: hair, eyes, eyebrows, mouth, glasses, earrings, freckles, blush
 * and a moustache. Docket adds its own hats and overlays on top, a 3D pin in
 * the corner, and the background behind. Ids stay Docket's, so saved avatars
 * and owned items keep working; this file only says how each one is drawn.
 */

/** Hair: Docket id to Adventurer hair. */
export const HAIR_ART: Record<string, string> = {
  // free
  short: "short01", long: "long07", bun: "long11", bob: "long01", buzz: "short04", ponytail: "long19",
  pigtails: "long14", curlytop: "short03", sideswoop: "short08", bald: "short19",
  // shop
  "av-hair-curly": "long22", "av-hair-wavy": "long06", "av-hair-pixie": "short09", "av-hair-sidepart": "short10", "av-hair-braids": "long16",
  "av-hair-afro": "long24", "av-hair-spacebuns": "long13", "av-hair-mohawk": "short15", "av-hair-locs": "long17", "av-hair-undercut": "short13",
  "av-hair-shaggy": "short17", "av-hair-frizzle": "short18", "av-hair-shortcurly": "short07", "av-hair-shortround": "short11", "av-hair-bighair": "long09",
  "av-hair-twists": "long15", "av-hair-shortlocs": "short05", "av-hair-sleek": "long21", "av-hair-shoulder": "long05", "av-hair-blunt": "long26",
  "av-hair-spiky": "short16", "av-hair-topknot": "short12", "av-hair-swoop": "short06", "av-hair-choppy": "short02", "av-hair-tousled": "short14",
  "av-hair-curtain": "long20", "av-hair-flower": "long18", "av-hair-highpony": "long10", "av-hair-messybun": "long12", "av-hair-flowerbangs": "long08",
  "av-hair-sidebob": "long04", "av-hair-meadow": "long03", "av-hair-fluffybob": "long02", "av-hair-swept": "long25", "av-hair-twinbuns": "long23",
};

/** Expressions: eyes, eyebrows and mouth (Adventurer variants). */
export const FACE_PARTS: Record<string, { eyes: string; eyebrows: string; mouth: string; blush?: boolean }> = {
  smile: { eyes: "variant01", eyebrows: "variant10", mouth: "variant30" },
  grin: { eyes: "variant26", eyebrows: "variant10", mouth: "variant23" },
  calm: { eyes: "variant20", eyebrows: "variant12", mouth: "variant29" },
  wink: { eyes: "variant21", eyebrows: "variant10", mouth: "variant27" },
  surprised: { eyes: "variant05", eyebrows: "variant08", mouth: "variant18" },
  cool: { eyes: "variant15", eyebrows: "variant13", mouth: "variant19" },
  "av-face-starry": { eyes: "variant06", eyebrows: "variant10", mouth: "variant26" },
  "av-face-blush": { eyes: "variant19", eyebrows: "variant12", mouth: "variant28", blush: true },
  "av-face-tongue": { eyes: "variant21", eyebrows: "variant03", mouth: "variant16" },
  "av-face-side": { eyes: "variant09", eyebrows: "variant05", mouth: "variant19" },
  "av-face-focused": { eyes: "variant14", eyebrows: "variant02", mouth: "variant21" },
};

/** Extras Adventurer draws itself. */
export const ACC_GLASSES: Record<string, string> = {
  "av-acc-roundglasses": "variant01", "av-acc-sunglasses": "variant02", "av-acc-wayfarers": "variant03", "av-acc-prescription": "variant04", "av-acc-kurt": "variant05",
};
export const ACC_FEATURE: Record<string, string> = { "av-acc-freckles": "freckles", "av-acc-blush": "blush", "av-acc-birthmark": "birthmark", "av-acc-moustache": "mustache" };
export const ACC_EARRINGS: Record<string, string> = { "av-acc-earrings": "variant02", "av-acc-hoops": "variant05" };

/** Pins: a 3D sticker (Fluent Emoji) in the avatar's corner. */
export const ACC_PIN: Record<string, string> = {
  "av-acc-pipin": "bullseye", "av-acc-whistle": "sports-medal", "av-acc-rosette": "1st-place-medal",
  "av-outfit-labcoat": "test-tube", "av-outfit-smock": "artist-palette", "av-outfit-mathtee": "light-bulb", "av-outfit-cardigan": "open-book", "av-outfit-jersey": "running-shoe",
};

/** Pieces from the earlier art that this one can't draw. Owners get their
 * gems back once (see refundRetired in server.ts); the price is what's refunded. */
export const RETIRED_AVATAR: Record<string, number> = {
  "av-outfit-sweater": 180, "av-outfit-overalls": 180, "av-outfit-denim": 200, "av-outfit-varsity": 350, "av-outfit-xmas": 300, "av-outfit-suit": 650,
  "av-outfit-astronaut": 1200, "av-outfit-puffer": 280, "av-outfit-band": 200, "av-outfit-pizza": 160, "av-outfit-bear": 160, "av-outfit-bat": 180, "av-outfit-diamond": 240,
  "av-hat-fedora": 260, "av-hat-earflap": 220, "av-hat-cozy": 160, "av-hat-catbeanie": 280, "av-acc-beard": 180, "av-acc-scarf": 140, "av-acc-bubble": 160,
};

/** The fine-tune lists: every eye, eyebrow and mouth Adventurer has. */
const v = (n: number) => Array.from({ length: n }, (_, i) => `variant${String(i + 1).padStart(2, "0")}`);
export const EYE_IDS = v(26);
export const BROW_IDS = v(15);
export const MOUTH_IDS = v(30);

const hex = (c: string) => c.replace("#", "").toLowerCase();

/** The Adventurer options for a Docket avatar. */
export function adventurerOptions(a: { skin: string; hairColor: string; hair: string; face: string; acc: string | null; eyes?: string | null; brows?: string | null; mouth?: string | null }) {
  const face = FACE_PARTS[a.face] ?? FACE_PARTS.smile;
  const glasses = a.acc ? ACC_GLASSES[a.acc] : undefined;
  const feature = a.acc ? ACC_FEATURE[a.acc] : undefined;
  const earrings = a.acc ? ACC_EARRINGS[a.acc] : undefined;
  // Adventurer shows one feature at a time: the extra you wear wins over an expression's blush.
  const shown = feature ?? (face.blush ? "blush" : undefined);
  const hair = HAIR_ART[a.hair] ?? "short01";
  return {
    seed: "docket",
    skinColor: [hex(a.skin)],
    hairColor: [hex(a.hairColor)],
    hair: [hair],
    hairProbability: 100,
    eyes: [a.eyes && EYE_IDS.includes(a.eyes) ? a.eyes : face.eyes],
    eyebrows: [a.brows && BROW_IDS.includes(a.brows) ? a.brows : face.eyebrows],
    mouth: [a.mouth && MOUTH_IDS.includes(a.mouth) ? a.mouth : face.mouth],
    glasses: [glasses ?? "variant01"],
    glassesProbability: glasses ? 100 : 0,
    earrings: [earrings ?? "variant01"],
    earringsProbability: earrings ? 100 : 0,
    features: [shown ?? "blush"],
    featuresProbability: shown ? 100 : 0,
  };
}
