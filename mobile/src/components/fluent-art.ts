/*
 * Item art from Microsoft's Fluent Emoji 3D set (MIT; license in the
 * website's public/shop-art). The same names the website uses
 * (components/rewards/fluent.tsx), served from docketplanner.me/shop-art.
 */
import { DOCKET_URL } from "../lib/api";

export const fluentUrl = (name: string) => `${DOCKET_URL}/shop-art/${name}.png`;

export const ICON_ART: Record<string, string> = {
  "icon-folio": "notebook", "icon-candycane": "candy", "icon-gingerbread": "cookie", "icon-ornament": "christmas-tree", "icon-snowglobe": "snowman",
  "icon-cocoa": "hot-beverage", "icon-snowman": "snowman", "icon-wreath": "christmas-tree", "icon-advent-star": "star", "icon-giftbox": "wrapped-gift",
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
};

export const USEFUL_ART: Record<string, string> = {
  freeze: "ice", "freeze-3": "snowflake", "perk-stash": "card-file-box", "perk-vault": "locked", "perk-weekly": "calendar",
  "boost-hour": "high-voltage", "boost-rush": "rocket", "boost-marathon": "comet", mystery: "crystal-ball",
};

export const PET_ART: Record<string, { art: string; filter?: string }> = {
  "pet-sprout": { art: "seedling" }, "pet-mochi": { art: "hamster" }, "pet-owl": { art: "owl" }, "pet-fox": { art: "fox" }, "pet-dragon": { art: "dragon" },
  "pet-frostfox": { art: "fox", filter: "hue-rotate(175deg) saturate(0.8) brightness(1.1)" }, "pet-goldowl": { art: "owl", filter: "sepia(0.7) saturate(2.2) hue-rotate(-8deg) brightness(1.08)" },
  "pet-penguin": { art: "penguin" }, "pet-reindeer": { art: "deer" }, "pet-snowmochi": { art: "polar-bear" },
};

export const SOUND_ART: Record<string, string> = {
  "sound-pop": "balloon", "sound-bubble": "bubbles", "sound-chime": "wind-chime", "sound-arcade": "joystick", "sound-harp": "violin",
  "sound-marimba": "musical-keyboard", "sound-zen": "lotus", "sound-levelup": "glowing-star", "sound-fanfare": "trumpet", "sound-boarding": "airplane",
  "sound-encore": "microphone", "sound-glass": "gem-stone", "sound-sleighbells": "bell", "sound-musicbox": "musical-notes",
};

/** Effects: the thing each one throws, so it reads at a glance. */
export const EFFECT_ART: Record<string, string> = {
  "fx-gold": "glowing-star", "fx-petals": "cherry-blossom", "fx-rainbow": "sparkles", "fx-stars": "star", "fx-confetti": "party-popper", "fx-fireworks": "sparkles",
  "fx-cosmic": "ringed-planet", "fx-ice": "ice", "fx-matrix": "joystick", "fx-lava": "fire", "fx-pastel": "balloon", "fx-guide": "glowing-star", "fx-rising": "rocket",
  "fx-og": "crown", "fx-supernova": "comet", "fx-party": "party-popper", "fx-pages": "open-book", "fx-atoms": "test-tube", "fx-spotlight": "microphone",
  "fx-pixel": "joystick", "fx-glass": "bubbles", "fx-snowfall": "snowflake", "fx-giftburst": "wrapped-gift",
};
