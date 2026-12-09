import { grid, TrackName } from "./beats";
import type { ShotEntry, VideoSpec } from "./Video";

/*
 * The 12 master videos. Shot lengths are in beats of the video's track, so every cut lands on a beat.
 * Footage timestamps (seconds into public/footage/<clip>.mp4) were picked from contact sheets (blue Frost footage, Dec 9):
 *   today-scroll 0.2 hero, 0.75 scroll, 3.7 scroll back up   checkoff 0.1 check at ~1.4   assignment 3.8 quest toast, 8 streak toast, 24.7 turn in
 *   calendar 1.5 month, 6.7 day sheet   inbox 1.5 list, 12.9 "spotted a to-do", 27.5 add (Added at ~29)   ask 3 typing, 5.3 answer streams, 7 full answer
 *   grades 11 classes then grades, 19.5 report card, 29.5 "where it's headed"   focus 3 timer (rain on)   rewards 2.3 level up, 36.2 league, 52.2 style then shop, 53.5 shop
 *   notecards 2.9 card front, 13.8 flip to answer
 */

const end = (track: TrackName, seconds = 3): ShotEntry => ({ kind: "end", beats: Math.ceil(seconds / grid(track).beat), sfx: ["whoosh"] });
const DARK = "#0f1d33"; // dark navy
const SLATE = "#3b4650";

export const videos: VideoSpec[] = [
  {
    id: "v01-pov-canvas",
    title: "POV: your school uses Canvas",
    track: "viral-trend",
    shots: [
      { kind: "chaos", variant: "assignments", beats: 3, cap: { text: "POV: your school\nuses Canvas", style: "native", y: 300, size: 84 } },
      { kind: "chaos", variant: "tabs", beats: 2, cap: { text: "6 tabs to find\n*one* due date", style: "box", y: 300 } },
      { kind: "chaos", variant: "missing", beats: 2, sfxAt: [{ at: 0.45, s: "error" }], cap: { text: "and then this", style: "red", y: 300 } },
      { kind: "type", text: "so I switched\nto Docket", beats: 2, sfx: ["thud"] },
      { kind: "phone", clip: "today-scroll", from: 0.2, beats: 3, enter: "rise", sfx: ["whoosh"], cap: { text: "everything due.\none list.", y: 210 } },
      { kind: "phone", clip: "checkoff", from: 0.1, beats: 2, zoom: { s: 1.35, x: 0.4, y: 0.12 }, sfxAt: [{ at: 0.6, s: "ding" }], cap: { text: "check it off", y: 230 } },
      { kind: "phone", clip: "assignment", from: 3.8, beats: 2, zoom: { s: 1.3, x: 0.5, y: 0.05 }, sfx: ["coins"], cap: { text: "XP for doing\nhomework??", y: 210 } },
      { kind: "phone", clip: "calendar", from: 1.5, beats: 2, cap: { text: "the whole month,\ncolor coded", y: 210 } },
      { kind: "phone", clip: "grades", from: 29.5, beats: 3, zoom: { s: 1.5, x: 0.5, y: 0.52 }, cap: { text: "where my grade\nis *headed*", y: 210 } },
      { kind: "phone", clip: "ask", from: 5.7, beats: 3, cap: { text: "and what to\ndo tonight", y: 210 } },
      end("viral-trend"),
    ],
  },
  {
    id: "v02-race",
    title: "Canvas vs Docket: find tonight's homework",
    track: "trap-beat",
    shots: [
      { kind: "split", beats: 10, left: { kind: "chaos", variant: "tabs" }, right: { kind: "phone", clip: "today-scroll", from: 0.2, width: 500, top: 560, enter: "none" }, labels: ["Canvas", "Docket"], cap: { text: "find what's due tonight", style: "native", y: 1330, size: 70 } },
      { kind: "split", beats: 8, left: { kind: "chaos", variant: "assignments" }, right: { kind: "phone", clip: "checkoff", from: 0.1, width: 500, top: 560, enter: "none" }, labels: ["Canvas", "Docket"], timers: ["0:05.9 ...", "0:00.7 ✓"], sfxAt: [{ at: 1.6, s: "ding" }], cap: { text: "still looking...", style: "native", y: 1330, size: 70 } },
      { kind: "type", text: "Docket\nwins.", sub: "everything due, in one list", beats: 4, sfx: ["thud"] },
      { kind: "phone", clip: "today-scroll", from: 0.75, rate: 1.5, beats: 4, sfx: ["whoosh"], cap: { text: "free. signs in\nwith your Canvas", y: 210 } },
      { kind: "phone", clip: "inbox", from: 12.9, beats: 4, zoom: { s: 1.4, x: 0.5, y: 0.3 }, cap: { text: "pulls to-dos out of\nannouncements", y: 210 } },
      { kind: "phone", clip: "assignment", from: 24.7, beats: 4, cap: { text: "turn it in\nright here", y: 210 } },
      end("trap-beat"),
    ],
  },
  {
    id: "v03-not-bad-at-school",
    title: "You're not bad at school",
    track: "lucky-girl",
    shots: [
      { kind: "chaos", variant: "assignments", beats: 3, cap: { text: "you're not bad\nat school.", style: "native", y: 320, size: 88 } },
      { kind: "chaos", variant: "tabs", beats: 2, cap: { text: "Canvas is just bad at\nshowing you what's due", style: "native", y: 320, size: 70 } },
      { kind: "type", text: "here's\nthe fix", beats: 2, sfx: ["thud"] },
      { kind: "phone", clip: "today-scroll", from: 0.2, beats: 3, enter: "rise", zoom: { s: 1.2, x: 0.5, y: 0.2 }, sfx: ["whoosh"], cap: { text: "one list of\neverything due", y: 210 } },
      { kind: "phone", clip: "today-scroll", from: 0.75, beats: 2, cap: { text: "sorted by day", y: 230 } },
      { kind: "phone", clip: "grades", from: 11, beats: 2, cap: { text: "your grade in\nevery class", y: 210 } },
      { kind: "phone", clip: "focus", from: 3, rate: 3, beats: 2, cap: { text: "a focus timer\nfor each one", y: 210 } },
      end("lucky-girl", 3.4),
    ],
  },
  {
    id: "v04-should-have",
    title: "4 things Canvas should've done",
    track: "rise-and-shine",
    shots: [
      { kind: "type", text: "4 things\nCanvas\nshould've\ndone", bg: SLATE, beats: 3, sfx: ["thud"], size: 140 },
      { kind: "phone", clip: "today-scroll", from: 0.2, beats: 4, enter: "rise", sfx: ["whoosh"], cap: { text: "1. one list of\neverything due", y: 210 } },
      { kind: "phone", clip: "inbox", from: 12.9, beats: 4, zoom: { s: 1.4, x: 0.5, y: 0.3 }, sfx: ["pop"], cap: { text: "2. find the to-dos in\nannouncements", y: 210 } },
      { kind: "phone", clip: "grades", from: 29.5, beats: 4, zoom: { s: 1.5, x: 0.5, y: 0.52 }, sfx: ["pop"], cap: { text: "3. show where your\ngrade is headed", y: 210 } },
      { kind: "phone", clip: "notecards", from: 2.9, beats: 4, sfx: ["pop"], cap: { text: "4. flashcards from\nyour notes", y: 210 } },
      { kind: "phone", clip: "notecards", from: 13.8, beats: 2 },
      { kind: "type", text: "Docket does\nall 4.", sub: "free, and it signs in\nwith your Canvas", beats: 3, sfx: ["thud"] },
      end("rise-and-shine"),
    ],
  },
  {
    id: "v05-delete-the-app",
    title: "Delete the Canvas app. Use this instead.",
    track: "synth-trap",
    shots: [
      { kind: "type", text: "delete the\nCanvas app.", bg: SLATE, beats: 2, sfx: ["thud"] },
      { kind: "type", text: "use this\ninstead", beats: 2, sfx: ["whoosh"] },
      { kind: "phone", clip: "today-scroll", from: 0.2, beats: 3, enter: "rise", cap: { text: "assignments", style: "white-box", y: 260 } },
      { kind: "phone", clip: "grades", from: 11, beats: 2, sfx: ["pop"], cap: { text: "grades", style: "white-box", y: 260 } },
      { kind: "phone", clip: "inbox", from: 1.5, beats: 2, sfx: ["pop"], cap: { text: "messages", style: "white-box", y: 260 } },
      { kind: "phone", clip: "assignment", from: 24.7, beats: 2, sfx: ["pop"], cap: { text: "turn in", style: "white-box", y: 260 } },
      { kind: "phone", clip: "calendar", from: 1.5, beats: 2, sfx: ["pop"], cap: { text: "calendar", style: "white-box", y: 260 } },
      { kind: "phone", clip: "ask", from: 5.7, beats: 3, sfx: ["pop"], cap: { text: "+ an AI that knows\nyour classes", y: 210 } },
      end("synth-trap"),
    ],
  },
  {
    id: "v06-notification-hell",
    title: "Canvas notifications vs Docket",
    track: "high-speed-phonk",
    shots: [
      { kind: "notifs", every: 3, beats: 8, cap: { text: "Canvas notifications\nbe like", style: "native", y: 200, size: 76 } },
      { kind: "phone", clip: "today-scroll", from: 3.7, beats: 4, enter: "rise", sfx: ["whoosh"], cap: { text: "Docket: just\nwhat's next", y: 210 } },
      { kind: "phone", clip: "today-scroll", from: 0.75, beats: 4, cap: { text: "everything due,\none calm list", y: 210 } },
      { kind: "phone", clip: "inbox", from: 1.5, beats: 3, cap: { text: "teacher messages,\none inbox", y: 210 } },
      { kind: "phone", clip: "inbox", from: 27.5, beats: 3, zoom: { s: 1.35, x: 0.5, y: 0.32 }, sfxAt: [{ at: 1.2, s: "ding" }], cap: { text: "it even adds the\nto-dos for you", y: 210 } },
      end("high-speed-phonk"),
    ],
  },
  {
    id: "v07-missing",
    title: "The worst word on Canvas",
    track: "darkside",
    shots: [
      { kind: "chaos", variant: "missing", beats: 6, sfxAt: [{ at: 0.75, s: "error" }], cap: { text: "when MISSING shows\nup out of nowhere", style: "native", y: 280, size: 74 } },
      { kind: "type", text: "I never\neven saw it", bg: DARK, beats: 4, sfx: ["thud"] },
      { kind: "phone", clip: "today-scroll", from: 0.2, beats: 6, enter: "rise", zoom: { s: 1.4, x: 0.5, y: 0.34 }, sfx: ["whoosh"], cap: { text: "Docket shows\nmissing work first", y: 210 } },
      { kind: "phone", clip: "grades", from: 29.5, beats: 6, zoom: { s: 1.5, x: 0.5, y: 0.52 }, cap: { text: "and what turning it in\ndoes to your grade", y: 210 } },
      { kind: "phone", clip: "assignment", from: 24.7, beats: 4, cap: { text: "turn it in\nfrom your phone", y: 210 } },
      { kind: "phone", clip: "checkoff", from: 0.1, beats: 4, zoom: { s: 1.35, x: 0.4, y: 0.12 }, sfxAt: [{ at: 1.6, s: "ding" }], cap: { text: "done.", y: 230 } },
      end("darkside"),
    ],
  },
  {
    id: "v08-three-seconds",
    title: "Everything due this week in 3 seconds",
    track: "indie-pop",
    shots: [
      { kind: "chaos", variant: "tabs", beats: 4, cap: { text: "finding what's due this\nweek on Canvas:", style: "native", y: 300, size: 72 } },
      { kind: "type", text: "3", beats: 2, sfx: ["tick"], size: 420, bg: INDIGO_DARK() },
      { kind: "type", text: "2", beats: 2, sfx: ["tick"], size: 420, bg: INDIGO_DARK() },
      { kind: "type", text: "1", beats: 2, sfx: ["tick"], size: 420, bg: INDIGO_DARK() },
      { kind: "phone", clip: "calendar", from: 1.5, beats: 4, enter: "rise", sfx: ["ding"], cap: { text: "done. Docket.", y: 230 } },
      { kind: "phone", clip: "calendar", from: 6.7, beats: 4, cap: { text: "tap a day,\nsee all of it", y: 210 } },
      { kind: "phone", clip: "today-scroll", from: 0.75, rate: 1.3, beats: 4, cap: { text: "or scroll\nthe week", y: 210 } },
      end("indie-pop"),
    ],
  },
  {
    id: "v09-speedrun",
    title: "8 things Docket does in 8 seconds",
    track: "brazilian-phonk",
    shots: [
      { kind: "type", text: "8 things\nDocket does\nin 8 seconds", beats: 4, sfx: ["thud"], size: 130 },
      { kind: "phone", clip: "ask", from: 6.1, beats: 2, sfx: ["whoosh"], cap: { text: "1. AI that knows your classes", y: 230, size: 54 } },
      { kind: "phone", clip: "grades", from: 30, beats: 2, zoom: { s: 1.4, x: 0.5, y: 0.52 }, cap: { text: "2. where your grade is headed", y: 230, size: 54 } },
      { kind: "phone", clip: "inbox", from: 13.3, beats: 2, cap: { text: "3. to-dos from announcements", y: 230, size: 54 } },
      { kind: "phone", clip: "focus", from: 4, rate: 3, beats: 2, cap: { text: "4. focus timer", y: 230, size: 54 } },
      { kind: "phone", clip: "notecards", from: 3.9, beats: 2, cap: { text: "5. flashcards", y: 230, size: 54 } },
      { kind: "phone", clip: "assignment", from: 8, beats: 2, zoom: { s: 1.3, x: 0.5, y: 0.05 }, cap: { text: "6. streaks", y: 230, size: 54 } },
      { kind: "phone", clip: "rewards", from: 2.7, beats: 2, sfx: ["coins"], cap: { text: "7. levels + gems", y: 230, size: 54 } },
      { kind: "phone", clip: "rewards", from: 36.5, beats: 2, cap: { text: "8. a weekly league", y: 230, size: 54 } },
      end("brazilian-phonk"),
    ],
  },
  {
    id: "v10-planner-pays-you",
    title: "Your planner pays you",
    track: "happy-hiphop",
    shots: [
      { kind: "type", text: "your planner\npays you", bg: DARK, color: "#ffe14d", beats: 3, sfx: ["thud"] },
      { kind: "phone", clip: "assignment", from: 3.8, beats: 3, enter: "rise", zoom: { s: 1.3, x: 0.5, y: 0.05 }, sfxAt: [{ at: 0.3, s: "coins" }], cap: { text: "finish homework,\nget XP", y: 210 } },
      { kind: "phone", clip: "assignment", from: 8, beats: 2, zoom: { s: 1.3, x: 0.5, y: 0.05 }, cap: { text: "keep a streak", y: 230 } },
      { kind: "phone", clip: "rewards", from: 2.3, beats: 3, sfx: ["riser"], cap: { text: "level up", y: 230 } },
      { kind: "phone", clip: "rewards", from: 36.2, beats: 2, cap: { text: "climb a weekly\nleague", y: 210 } },
      { kind: "phone", clip: "rewards", from: 52.2, beats: 3, sfx: ["coins"], cap: { text: "spend gems\nin the shop", y: 210 } },
      { kind: "phone", clip: "rewards", from: 53.5, beats: 2, cap: { text: "new drops\nevery week", y: 210 } },
      end("happy-hiphop"),
    ],
  },
  {
    id: "v11-ask-docket",
    title: "I asked my planner what to do tonight",
    track: "barcelona",
    shots: [
      { kind: "phone", clip: "ask", from: 3, beats: 4, enter: "none", cap: { text: "asking my planner\nwhat to do tonight", style: "native", y: 230, size: 70 } },
      { kind: "phone", clip: "ask", from: 5.3, beats: 4, zoom: { s: 1.25, x: 0.5, y: 0.35 }, sfx: ["pop"], cap: { text: "it reads my\nactual classes", y: 210 } },
      { kind: "phone", clip: "ask", from: 7, beats: 3, zoom: { s: 1.5, x: 0.5, y: 0.4 }, cap: { text: "and says what's\nworth the most", y: 210 } },
      { kind: "phone", clip: "today-scroll", from: 3.7, beats: 3, cap: { text: "the rest is\nalready in one list", y: 210 } },
      { kind: "phone", clip: "focus", from: 3, rate: 4, beats: 3, cap: { text: "then: focus mode", y: 230 } },
      end("barcelona"),
    ],
  },
  {
    id: "v12-finals",
    title: "Finals in 2 weeks and Canvas still has 6 tabs",
    track: "high-speed-phonk",
    shots: [
      { kind: "chaos", variant: "tabs", beats: 6, cap: { text: "finals in 2 weeks and\nCanvas still has 6 tabs", style: "native", y: 300, size: 72 } },
      { kind: "type", text: "finals plan\n(free):", beats: 2, sfx: ["thud"] },
      { kind: "phone", clip: "grades", from: 11, beats: 4, enter: "rise", sfx: ["whoosh"], cap: { text: "1. see which class\nneeds you", y: 210 } },
      { kind: "phone", clip: "grades", from: 19.5, beats: 3, zoom: { s: 1.4, x: 0.5, y: 0.1 }, cap: { text: "it warns you before\na grade drops", y: 210 } },
      { kind: "phone", clip: "notecards", from: 2.9, beats: 4, sfx: ["pop"], cap: { text: "2. flashcards from\nyour notes", y: 210 } },
      { kind: "phone", clip: "notecards", from: 13.8, beats: 2 },
      { kind: "phone", clip: "focus", from: 3, rate: 2, beats: 4, sfx: ["pop"], cap: { text: "3. focus timer\nwith rain sounds", y: 210 } },
      end("high-speed-phonk"),
    ],
  },
];

function INDIGO_DARK() {
  return "#0a4fa8"; // deep blue (was indigo)
}

/** Hook variants for the six strongest masters: replaces the first shot's hook text. */
export const hookVariants: Record<string, [string, string]> = {
  "v01-pov-canvas": ["Canvas has 6 tabs.\nI need one list.", "if your school\nuses Canvas, watch"],
  "v02-race": ["Canvas vs Docket:\ntonight's homework", "which one finds your\nhomework faster?"],
  "v06-notification-hell": ["14 Canvas notifications\nin 4 seconds", "your phone during\nfinals week"],
  "v07-missing": ["the worst word\non Canvas", "POV: you open Canvas\nand see this"],
  "v04-should-have": ["Canvas\ncould\nnever", "things Canvas\nshould have done\nyears ago"],
  "v12-finals": ["finals survival\nkit (free)", "2 weeks until finals.\ndo this tonight."],
};

export const extraHooks: Record<string, string> = {
  "v03-not-bad-at-school": "you're not lazy.\nCanvas is just\nconfusing.",
  "v05-delete-the-app": "the Canvas app\nis optional now",
  "v08-three-seconds": "can you find this week's\nhomework in 3 seconds?",
  "v09-speedrun": "the planner\nmy friends\nkeep asking\nabout",
  "v10-planner-pays-you": "homework\nbut it gives\nyou XP",
  "v11-ask-docket": "I asked AI what\nto do tonight and it\nknew my classes",
};

export function withHook(spec: VideoSpec, text: string, suffix: string): VideoSpec {
  const [first, ...rest] = spec.shots;
  const swapped: ShotEntry = first.kind === "type" ? { ...first, text } : { ...first, cap: { ...(first.cap ?? { text }), text } };
  return { ...spec, id: `${spec.id}-hook${suffix}`, title: `${spec.title} (hook ${suffix})`, shots: [swapped, ...rest] };
}

export const allVideos: VideoSpec[] = [
  ...videos,
  ...Object.entries(hookVariants).flatMap(([id, [b, c]]) => {
    const spec = videos.find((v) => v.id === id)!;
    return [withHook(spec, b, "B"), withHook(spec, c, "C")];
  }),
  // one extra hook each for the other six, so the 30-day plan never reposts the same file
  ...Object.entries(extraHooks).map(([id, b]) => withHook(videos.find((v) => v.id === id)!, b, "B")),
];
