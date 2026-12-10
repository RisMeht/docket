/* eslint-disable @next/next/no-img-element -- small static PNGs from /public; next/image adds nothing here */
import { cn } from "@/lib/utils";

/*
 * Item art from Microsoft's Fluent Emoji 3D set (MIT, github.com/microsoft/
 * fluentui-emoji; license in public/shop-art/LICENSE-fluentui-emoji.txt).
 * Files are 256 x 256 PNGs in public/shop-art, named by the emoji's name
 * in kebab case ("gem-stone").
 */
export function Fluent({ name, className, style, alt = "" }: { name: string; className?: string; style?: React.CSSProperties; alt?: string }) {
  return <img src={`/shop-art/${name.includes(".") ? name : `${name}.png`}`} alt={alt} aria-hidden={alt ? undefined : true} draggable={false} loading="lazy" decoding="async" className={cn("pointer-events-none select-none object-contain", className)} style={style} />;
}

/** Profile icons: the 3D object on each icon's gradient disc. */
export const ICON_ART: Record<string, string> = {
  // Candy cane, gingerbread, ornament, snow globe and wreath have no Fluent
  // match, so they keep their own drawings (holiday-art.tsx).
  "icon-folio": "notebook",
  "icon-cocoa": "hot-beverage", "icon-snowman": "snowman", "icon-advent-star": "star", "icon-giftbox": "wrapped-gift",
  "icon-botanical": "potted-plant", "icon-aperture": "camera-with-flash", "icon-lantern": "red-paper-lantern", "icon-atlas": "compass", "icon-summit": "mountain",
  "icon-satellite": "satellite", "icon-spark": "sparkles", "icon-flame": "fire", "icon-bolt": "high-voltage", "icon-moon": "crescent-moon", "icon-sun": "sun",
  "icon-leaf": "herb", "icon-wave": "water-wave", "icon-bloom": "cherry-blossom", "icon-orbit": "ringed-planet", "icon-target": "bullseye", "icon-idea": "light-bulb",
  "icon-grad": "graduation-cap", "icon-ember": "fire", "icon-gem": "gem-stone", "icon-frost": "snowflake", "icon-star": "star", "icon-heart": "red-heart",
  "icon-palette": "artist-palette", "icon-runner": "running-shoe", "icon-flag": "triangular-flag", "icon-camera": "camera", "icon-pin": "round-pushpin",
  "icon-palm": "palm-tree", "icon-pen": "fountain-pen", "icon-clock": "alarm-clock", "icon-guide": "glowing-star", "icon-rising": "chart-increasing",
  "icon-og": "crown", "icon-hof": "trophy", "icon-founder": "gem-stone", "icon-squad": "party-popper", "icon-plusone": "revolving-hearts",
  "icon-frostmoon": "crescent-moon", "icon-allnighter": "hot-beverage", "icon-midnightspark": "milky-way", "icon-snowline": "snow-capped-mountain",
  "icon-study": "open-book", "icon-flask": "test-tube", "icon-plane": "airplane", "icon-mic": "microphone", "icon-lotus": "hibiscus", "icon-arcade": "joystick",
  "icon-comet": "comet", "icon-glass": "crystal-ball",
  // Holiday event 2026 (the candy cane is drawn for the event).
  "icon-hd-badge": "sports-medal", "icon-hd-party": "party-popper",
  "icon-wb-snowflake": "snowflake", "icon-wb-cocoa": "hot-beverage", "icon-wb-sparkles": "sparkles", "icon-wb-penguin": "penguin",
  "icon-wb-candycane": "candy-cane.svg", "icon-wb-snowman": "snowman", "icon-wb-tree": "christmas-tree", "icon-wb-gift": "wrapped-gift",
  "icon-wb-lantern": "red-paper-lantern", "icon-wb-deer": "deer", "icon-wb-polarbear": "polar-bear",
};

/** Power-ups and other useful pieces. */
export const USEFUL_ART: Record<string, string> = {
  freeze: "ice", "freeze-3": "snowflake", "perk-stash": "card-file-box", "perk-vault": "locked", "perk-weekly": "calendar",
  "boost-hour": "high-voltage", "boost-rush": "rocket", "boost-marathon": "comet", mystery: "crystal-ball",
};

/** Companions: the animal, and a color shift for special editions. */
export const PET_ART: Record<string, { art: string; filter?: string }> = {
  "pet-sprout": { art: "seedling" }, "pet-mochi": { art: "hamster" }, "pet-owl": { art: "owl" }, "pet-fox": { art: "fox" }, "pet-dragon": { art: "dragon" },
  "pet-frostfox": { art: "fox", filter: "hue-rotate(175deg) saturate(0.8) brightness(1.1)" }, "pet-goldowl": { art: "owl", filter: "sepia(0.7) saturate(2.2) hue-rotate(-8deg) brightness(1.08)" },
  "pet-penguin": { art: "penguin" }, "pet-reindeer": { art: "deer" }, "pet-snowmochi": { art: "polar-bear" },
};

/** Sounds: the thing that makes the sound, so each one reads at a glance. */
export const SOUND_ART: Record<string, string> = {
  "sound-pop": "balloon", "sound-bubble": "bubbles", "sound-chime": "wind-chime", "sound-arcade": "joystick", "sound-harp": "violin",
  "sound-marimba": "musical-keyboard", "sound-zen": "lotus", "sound-levelup": "glowing-star", "sound-fanfare": "trumpet", "sound-boarding": "airplane",
  "sound-encore": "microphone", "sound-glass": "gem-stone", "sound-sleighbells": "bell", "sound-musicbox": "musical-notes",
};
