/*
 * How a Docket avatar maps onto the Avataaars art (DiceBear's port of Pablo
 * Stanley's Avataaars, free for personal and commercial use). Avataaars
 * draws the face, hair, glasses, facial hair, clothes and some hats; Docket
 * layers its own pieces (crowns, halos, chest pins, special outfits,
 * backgrounds) on top. Ids stay Docket's so saved avatars and owned items
 * keep working; this file only says how each one is drawn.
 */

/** Hair: Docket id to Avataaars `top`. */
export const HAIR_TOP: Record<string, string> = {
  short: "shortFlat",
  long: "straight01",
  bun: "bun",
  bob: "bob",
  buzz: "theCaesar",
  ponytail: "straightAndStrand",
  hijab: "hijab",
  turban: "turban",
  "av-hair-curly": "curly",
  "av-hair-wavy": "curvy",
  "av-hair-pixie": "shortWaved",
  "av-hair-sidepart": "theCaesarAndSidePart",
  "av-hair-braids": "frida",
  "av-hair-afro": "fro",
  "av-hair-spacebuns": "froBand",
  "av-hair-mohawk": "shaggyMullet",
  "av-hair-locs": "dreads",
  "av-hair-undercut": "shavedSides",
  "av-hair-shaggy": "shaggy",
  "av-hair-frizzle": "frizzle",
  "av-hair-shortcurly": "shortCurly",
  "av-hair-shortround": "shortRound",
  "av-hair-bighair": "bigHair",
  "av-hair-twists": "dreads02",
  "av-hair-shortlocs": "dreads01",
  "av-hair-sleek": "straight02",
  "av-hair-shoulder": "longButNotTooLong",
  "av-hair-blunt": "miaWallace",
};

/** Faces: eyes, eyebrows and mouth. */
export const FACE_PARTS: Record<string, { eyes: string; eyebrows: string; mouth: string }> = {
  smile: { eyes: "default", eyebrows: "defaultNatural", mouth: "smile" },
  grin: { eyes: "happy", eyebrows: "raisedExcitedNatural", mouth: "smile" },
  calm: { eyes: "closed", eyebrows: "defaultNatural", mouth: "twinkle" },
  wink: { eyes: "wink", eyebrows: "upDownNatural", mouth: "twinkle" },
  surprised: { eyes: "surprised", eyebrows: "raisedExcitedNatural", mouth: "disbelief" },
  cool: { eyes: "squint", eyebrows: "flatNatural", mouth: "serious" },
  "av-face-starry": { eyes: "hearts", eyebrows: "raisedExcitedNatural", mouth: "smile" },
  "av-face-blush": { eyes: "happy", eyebrows: "defaultNatural", mouth: "twinkle" },
  "av-face-tongue": { eyes: "winkWacky", eyebrows: "raisedExcited", mouth: "tongue" },
  "av-face-side": { eyes: "side", eyebrows: "upDownNatural", mouth: "default" },
  "av-face-focused": { eyes: "default", eyebrows: "flatNatural", mouth: "serious" },
};

/** Outfits drawn by Avataaars (the rest are Docket's own, drawn on top of a crew-neck). */
export const OUTFIT_CLOTHES: Record<string, { clothing: string; graphic?: string; color?: string }> = {
  tee: { clothing: "shirtCrewNeck" },
  hoodie: { clothing: "hoodie" },
  "av-outfit-sweater": { clothing: "collarAndSweater" },
  "av-outfit-overalls": { clothing: "overall" },
  "av-outfit-denim": { clothing: "shirtVNeck" },
  "av-outfit-varsity": { clothing: "shirtScoopNeck" },
  "av-outfit-suit": { clothing: "blazerAndShirt" },
  "av-outfit-cardigan": { clothing: "blazerAndSweater" },
  "av-outfit-band": { clothing: "graphicShirt", graphic: "skull" },
  "av-outfit-xmas": { clothing: "graphicShirt", graphic: "deer", color: "c8242f" },
  "av-outfit-pizza": { clothing: "graphicShirt", graphic: "pizza" },
  "av-outfit-bear": { clothing: "graphicShirt", graphic: "bear" },
  "av-outfit-bat": { clothing: "graphicShirt", graphic: "bat" },
  "av-outfit-diamond": { clothing: "graphicShirt", graphic: "diamond" },
};

/** Hats Avataaars draws itself (they replace the hair, as real winter hats do). */
export const HAT_TOP: Record<string, { top: string; color?: string }> = {
  "av-hat-beanie": { top: "winterHat03", color: "e5484d" },
  "av-hat-fedora": { top: "hat", color: "3c4f5c" },
  "av-hat-earflap": { top: "winterHat1", color: "5199e4" },
  "av-hat-cozy": { top: "winterHat02", color: "a7ffc4" },
  "av-hat-catbeanie": { top: "winterHat04", color: "ff488e" },
};

/** Extras Avataaars draws: glasses (accessories) and facial hair. */
export const ACC_GLASSES: Record<string, string> = {
  "av-acc-roundglasses": "round",
  "av-acc-sunglasses": "sunglasses",
  "av-acc-wayfarers": "wayfarers",
  "av-acc-prescription": "prescription02",
  "av-acc-kurt": "kurt",
};
export const ACC_BEARD: Record<string, string> = {
  "av-acc-beard": "beardLight",
  "av-acc-moustache": "moustacheFancy",
};

const hex = (c: string) => c.replace("#", "").toLowerCase();

/** The Avataaars options for a Docket avatar. */
export function avataaarsOptions(a: { skin: string; hairColor: string; hair: string; face: string; outfit: string; outfitColor: string; hat: string | null; acc: string | null; eyes?: string | null; brows?: string | null; mouth?: string | null }) {
  const face = FACE_PARTS[a.face] ?? FACE_PARTS.smile;
  const clothes = OUTFIT_CLOTHES[a.outfit] ?? { clothing: "shirtCrewNeck" };
  const hat = a.hat ? HAT_TOP[a.hat] : undefined;
  const glasses = a.acc ? ACC_GLASSES[a.acc] : undefined;
  const beard = a.acc ? ACC_BEARD[a.acc] : undefined;
  return {
    seed: "docket",
    skinColor: [hex(a.skin)],
    hairColor: [hex(a.hairColor)],
    facialHairColor: [hex(a.hairColor)],
    top: [hat?.top ?? HAIR_TOP[a.hair] ?? "shortFlat"],
    topProbability: 100,
    hatColor: [hat?.color ?? "262e33"],
    eyes: [a.eyes ?? face.eyes],
    eyebrows: [a.brows ?? face.eyebrows],
    mouth: [a.mouth ?? face.mouth],
    clothing: [clothes.clothing],
    clothingGraphic: [clothes.graphic ?? "diamond"],
    clothesColor: [clothes.color ?? hex(a.outfitColor)],
    accessories: [glasses ?? "round"],
    accessoriesProbability: glasses ? 100 : 0,
    accessoriesColor: ["262e33"],
    facialHair: [beard ?? "beardLight"],
    facialHairProbability: beard ? 100 : 0,
  };
}

/* ---------------------------------------------------------- face shapes
   Avataaars draws one head. Docket swaps its outline (skull, ears, jaw,
   neck and shoulders are one path) for one of five shapes: the face's width
   at the cheeks and the curve of the jaw change; the skull top, ears, neck
   and shoulders stay where the hair and clothes expect them. */

/** The outline Avataaars ships (the round face). */
export const BASE_HEAD = "M132 36a56 56 0 0 0-56 56v6.17A12 12 0 0 0 66 110v14a12 12 0 0 0 10.3 11.88 56.04 56.04 0 0 0 31.7 44.73v18.4h-4a72 72 0 0 0-72 72v9h200v-9a72 72 0 0 0-72-72h-4v-18.39a56.04 56.04 0 0 0 31.7-44.73A12 12 0 0 0 198 124v-14a12 12 0 0 0-10-11.83V92a56 56 0 0 0-56-56Z";

export const SHAPES: Record<string, string> = { round: "Round", oval: "Oval", square: "Square", heart: "Heart", wide: "Wide" };

/** The head outline for a shape (the round one is Avataaars' own). */
export function headPath(shape: string | null | undefined): string {
  // L: the face's left edge at the cheeks (the right is mirrored about x 132).
  // jaw: the left jaw's two control points and where it meets the neck.
  const spec: Record<string, { L: number; c1: [number, number]; c2: [number, number]; chin: number }> = {
    oval: { L: 80, c1: [82, 166], c2: [96, 183], chin: 184 },
    square: { L: 75, c1: [75, 172], c2: [94, 181], chin: 180.61 },
    heart: { L: 77, c1: [84, 156], c2: [99, 178], chin: 185.5 },
    wide: { L: 71, c1: [72, 164], c2: [92, 179], chin: 180.61 },
  };
  const s = shape ? spec[shape] : undefined;
  if (!s) return BASE_HEAD;
  const { L, c1, c2, chin } = s;
  const R = 264 - L;
  const m = (x: number) => +(264 - x).toFixed(2);
  return [
    `M132 36A${132 - L} 56 0 0 0 ${L} 92V98.17A12 12 0 0 0 66 110v14A12 12 0 0 0 ${L + 0.3} 135.88`,
    `C${c1[0]} ${c1[1]} ${c2[0]} ${c2[1]} 108 ${chin}V199.01h-4a72 72 0 0 0-72 72v9h200v-9a72 72 0 0 0-72-72h-4V${chin}`,
    `C${m(c2[0])} ${c2[1]} ${m(c1[0])} ${c1[1]} ${R - 0.3} 135.88A12 12 0 0 0 198 124v-14A12 12 0 0 0 ${R} 98.17V92A${132 - L} 56 0 0 0 132 36Z`,
  ].join("");
}
