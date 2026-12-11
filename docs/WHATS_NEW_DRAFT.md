# What's new: draft (not published)

Everything on `test` that isn't on `main` yet, written for `src/lib/changelog.ts`.
Not added there: another session is writing 3.13.0 (Reconnect Canvas) in that file
right now. When this ships, paste it at the top of `RELEASES` as the next
version after whatever is on top (3.14.0 if 3.13.0 ships first) and bump
`VERSION` in `src/lib/version.ts` to match.

```ts
  {
    version: "3.14.0",
    date: "2026-12-11",
    title: "Scan your homework, and everything for everyone",
    summary: "A real document scanner for turning in work, a one-tap plan for tonight, and every Docket feature on for every student.",
    highlights: [
      { icon: "file", title: "Scan homework", text: "Point your camera at your work: Docket finds the page, takes the picture by itself and turns every page into one clean PDF. Rename it, then turn it in to Canvas or save it to your notes." },
      { icon: "sparkles", title: "Plan my night", text: "In Plan tonight, one tap picks what's most pressing and fits before bedtime, breaks included, and shows when you'll be done." },
      { icon: "rewards", title: "Everything, for everyone", text: "Group projects, the Holiday event and Canvas emails are on for every student, new and old. Nothing to switch on." },
    ],
    items: [
      "Scan homework from the assignment window (next to Turn in), the + menu or a Today row. On iPhone you can also use the iPhone's own scanner, and if the camera is blocked you can add photos instead.",
      "Your picture is the blue initials until you pick one. If you chose a picture or a character, nothing changes.",
      "Settings shows your own picture.",
      "Calendar's Week view on a phone: busy days no longer run into each other.",
      "The Shop opens faster, especially on phones.",
      "Switching between Today's tabs is quicker the first time, too.",
    ],
  },
```

Notes for whoever publishes:
- The scanner needs `NEXT_PUBLIC_SCANNER_LICENSE` in Vercel first (see `docs/SCANNER_OPTIONS.md`). The scanner is being reworked in another session; update the scanner lines to match what ships.
- Per the memory rule, every shipped change gets a release + VERSION bump.
