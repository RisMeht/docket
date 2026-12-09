# Rewards audit (Dec 8, 2026)

## How it works now
- **XP** is derived from finished work by `lib/rewards/engine.ts`, never awarded by a click (undoing takes it back). Sources: assignments (Fair XP: each class-week shares a 45 XP pool by size, +4 floor, +10/25/40% for on time/1 day/3 days early, x0.75 late, half until Canvas confirms a turn-in), tasks (6 + steps + focus, 15+ min old, 5 a day, 30 XP a day), streak bonus (2/day of streak, up to 6), clear the day (10), clean week (40), quests (10 each, 20 for all three), one-time badges, a 100 XP welcome gift.
- **Levels**: level n starts at 60·(n−1)^1.6 XP. Titles at 1, 3, 6, 10, 15, 20, 30 (Rookie → Legend).
- **Gems** = XP earned + Gem Rush bonus − spent. Selling back pays 80% → 25%.
- **Focus time**: the timer logs wall-clock minutes from start to stop (`task/focus-timer.ts`, `focus/focus-room.tsx`); the server adds whatever number it is sent to the task.
- **Streaks**: weekdays with something finished; weekends, breaks and caught-up days hold it; freezes cover missed days.
- **Quests**: 3 a day from a pool, picked by date and student.
- **League**: weekly, groups of up to 100 per tier, top 33% (max 10) up, bottom 17% (max 5) down, ties broken by who got there first, settled lazily at next week's first visit. Placement: anyone active in 7 days with Canvas connected, in signup order.

## Flaws
1. Focus time counts a timer left running in a background tab or overnight; the API accepted any `addFocusMinutes` (one request could add 100,000 minutes and the 10-hour badge).
2. Students can't see where XP comes from or which daily caps they've hit (only the task cap is shown).
3. The level curve keeps getting steeper (726 XP per level at 30 and rising), so long-time students level slower and slower.
4. Quests could ask for the impossible ("finish a task" with no tasks, "beat the evening" at 8pm). Fixed in Phase 4 (`questsForDay`).
5. League groups of 100 mix someone with 3,000 XP and someone with 20; 10 of 100 moving up is a lottery for most, and the zones mean little.
6. Ties at the promotion line were broken by who refreshed first; inactive students sat in groups and were demoted silently.
7. Last week's result is a one-line strip, easy to miss.

## New design (from Monday Dec 14, 2026; nothing earned before then changes)
- **XP sources card** in Rewards: each source, what it pays, today's progress against its daily cap (tasks 30, focus 180 min, quests 50, streak bonus 12, clear the day 10; assignments are bounded by class pools, shown as "no daily cap"). `lib/rewards/xp-sources.ts`.
- **Level curve**: same as before until a level costs 600 XP (level 22), then every level costs 600. `levelStart` can only get smaller, so nobody's level goes down; some long-time students go up. Named tiers with "next tier at level N".
- **Honest focus**: only time with the tab visible and some input in the last 5 minutes counts (background, hidden or idle time doesn't). Server caps 180 min a day per student (kept in rewards prefs `focusLog`) and 120 per request.
- **League v2** (weeks from 2026-12-14): groups of 20, formed at the weekly rollover from students sorted by last week's league XP, so groups are similar in activity. Only students active in the last 7 days are placed. Top 5 up, bottom 5 down (a quarter each in groups under 15, none down under 8). Ties share a rank; everyone tied at the promotion line moves up, a tie straddling the drop line stays, 0 XP never promotes. Zones come from the server. A results screen opens once at the start of each week.
- **No exploits**: focus capped server-side; drop price stays above sell-back (Phase 4); task, quest and daily caps unchanged.
- **Migration**: XP, gems and levels are derived; all changes apply only to days/weeks from Dec 14 (XP) or only lower level thresholds, so balances can only stay or rise. Tests: `src/test/rewards-v2.test.ts`.
