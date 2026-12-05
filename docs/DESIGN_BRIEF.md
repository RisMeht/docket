# Native iOS design brief

Taken from 7 inspiration images (not kept in the repo). Translate everything into system SwiftUI and Liquid Glass; never copy a hand-built control.

## 1. Stoic journal (black, monochrome; 3 screens)
- Take: centred large bold greeting with grey date line; 7-day strip with the current day in a rounded outline; small tracked all-caps grey section labels; flat cards 16pt radius, 20pt side margin, 12pt gaps; timeline cards = icon + caps kind label + bold title + time top right.
- Screens: Today header and section labels; Inbox feed cards; Calendar day strip; Rewards/Grades trend (one thick accent line, big headline number).

## 2. TaskMind AI assistant (pale gradient, light)
- Take: very soft wallpaper wash; one iridescent orb; light-weight greeting + medium-weight question (30pt); tappable suggestion chips in wrapping rows; composer card pinned at the bottom with mode chips and a square send button.
- Screens: Ask Docket sheet (greeting, suggestion chips, bottom composer with glassProminent send); empty states.

## 3. Dark header + white sheet task app (3 screens)
- Take: 2x2 glass stat tiles (icon in circle, grey label, big number) over a dark art header; content rises as a rounded (32pt) panel; detail screen = 28pt bold title, description, 2x2 fact tiles (icon, grey label, value); pastel time blocks with start-end time on a calendar day view.
- Screens: Today stat tiles (due today, missing, work left); Assignment and Task detail fact tiles; Calendar Day view blocks tinted by class colour.

## 4. Soft blue planner (3 screens)
- Take: calm airy spacing (24pt between sections); white cards with soft shadow; section title 20pt semibold with "See all" trailing; month and date strip with the picked day a filled accent pill; form = bold field label above a roomy rounded field; segmented control at top; real art in empty states.
- Screens: New task sheet (labelled grouped fields); Calendar date strip; section headers everywhere; Classes shortcuts; ContentUnavailableView art.

## 5. Red liquid-glass notes (3 screens)
- Take: saturated one-colour gradient behind translucent glass; filter capsules with count badge; bento grid of mixed-size glass tiles; grouped glass action capsule where the primary is solid white; huge 44pt document title.
- Screens: Christmas mode (red wallpaper, glass); Today filter row (Week / Next / All / Missing / Done) and bento panels; grouped toolbar actions via GlassEffectContainer; Notes.

## 6. Serenly meditation (dark photo; 3 screens)
- Take: full-bleed photo wallpaper fading to dark; centred title over a scrim; glass capsules and cards over imagery; horizontal rail of tall image cards; system-style floating glass tab bar.
- Screens: Sign in (wallpaper, wordmark, stacked full-width glass buttons, small legal line); Focus timer; wallpaper treatment on every screen in dark mode.

## 7. Projects gradient task app (white; 3 screens)
- Take: big textured gradient hero cards (28pt radius, 34pt heavy title, "8/10 tasks" progress); round check circles 28pt with hairline dividers, completed section collapsed with strikethrough; New Task = close button, 32pt title, Today/Tomorrow chips (picked = solid), small caps PROJECTS chips row, title field, one full-width solid Create button.
- Screens: Classes cards and class page header (class colour gradient + progress); every task row and the check-off animation; New task sheet (title first, date chips, class chips, one Add button).

## System rules
- Type: system font (SF). Greeting .largeTitle bold; section label .caption semibold, tracked, uppercase; row title .body medium; meta .footnote secondary.
- Spacing: 8pt rhythm; 16pt screen margin; 12pt between cards; 24pt between sections; card radius 24 (continuous).
- Colour: one accent from the theme (Bloom default, red at Christmas); class colours only as small dots and chips; red text only for missing/overdue.
- Glass: all text sits on glass or a system material. One GlassEffectContainer per group, no glass inside glass; inner chips use fills. Rows in long lists share one material panel, not one glass per row.
