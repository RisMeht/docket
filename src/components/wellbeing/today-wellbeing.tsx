"use client";
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Heart, X } from "@/components/icons";
import { useAssignments, useMe, useTasks } from "@/lib/hooks";
import { useWellbeing, type Mood } from "@/lib/wellbeing-prefs";
import { dayKey, moodReply, nudgeIsCurrent, pickNudge, wallClockIn, type NudgeKind } from "@/lib/wellbeing";
import { useBootEnv } from "@/components/boot-provider";
import { focusRunMinutes } from "@/lib/focus-run";
import { askDocket, openUi } from "@/lib/ui-bus";
import { BreakTimer } from "@/components/wellbeing/break-timer";
import { ExtensionEmail, type DueItem } from "@/components/wellbeing/extension-email";
import { CALM_TRANSITION } from "@/lib/motion";
import { useBannerTurn } from "@/lib/today-banners";

const DAY_MS = 86_400_000;

const noSub = () => () => {};
const deviceZone = () => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || null; } catch { return null; } };

/** The time zone "now" is read in. In the browser: the device's own zone (the
 * student's real local time). On the server: the zone that device reported
 * last visit (boot cookie), then the account's. Never the server's own clock
 * zone (UTC on Vercel), and never a guessed default. */
function useStudentZone(account: string | undefined): string | null {
  const reported = useBootEnv().tz;
  return useSyncExternalStore(noSub, deviceZone, () => reported ?? account ?? null);
}
const MOODS: { mood: Mood; emoji: string; label: string }[] = [
  { mood: 1, emoji: "😞", label: "Rough" },
  { mood: 2, emoji: "😕", label: "Meh" },
  { mood: 3, emoji: "😐", label: "Okay" },
  { mood: 4, emoji: "🙂", label: "Good" },
  { mood: 5, emoji: "😄", label: "Great" },
];

/** Things not done yet that are due in the next 24 hours. */
function useDueSoon(now: number): DueItem[] {
  const { assignments } = useAssignments();
  const { tasks } = useTasks();
  return useMemo(() => {
    const soon = (iso: string | null) => !!iso && Date.parse(iso) > now && Date.parse(iso) - now <= DAY_MS;
    const a = assignments.filter((x) => x.status !== "completed" && x.status !== "excused" && !x.hidden && soon(x.dueAt)).map((x) => ({ id: x.id, name: x.name, course: x.course?.courseCode ?? x.course?.name ?? null, dueAt: x.dueAt!, kind: "a" as const }));
    const t = tasks.filter((x) => !x.completed && soon(x.dueAt)).map((x) => ({ id: x.id, name: x.title, course: null, dueAt: x.dueAt!, kind: "t" as const }));
    return [...a, ...t].sort((x, y) => x.dueAt.localeCompare(y.dueAt));
  }, [assignments, tasks, now]);
}

/**
 * Today's one calm wellbeing card: at most one nudge a day (a long focus
 * run, a late school night, a pile-up, a run of late nights), and the
 * optional evening check-in. Everything is dismissible and stays on device.
 */
export function TodayWellbeing() {
  const [prefs, set] = useWellbeing();
  const [now, setNow] = useState(() => Date.now());
  const [breakOpen, setBreakOpen] = useState(false);
  const [emailOpen, setEmailOpen] = useState(false);
  const [moodPicked, setMoodPicked] = useState<Mood | null>(null);
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(id);
  }, []);
  const due = useDueSoon(now);
  const assignmentsDue = due.filter((d) => (d as DueItem & { kind: string }).kind === "a");
  const { data: me } = useMe();
  const zone = useStudentZone(me?.user?.timezone);
  const clock = wallClockIn(now, zone);
  const date = clock ?? new Date(now);
  const today = dayKey(date);

  // Pick today's nudge once; it then stays until dismissed or until it stops
  // being true (a late-night note ends at 5 AM, a break note after 2 hours),
  // checked again on every load and every minute. It's picked in the browser
  // (focus time lives there), so a newly picked nudge shows from the next
  // time Today opens: whatever is on the card was already decided when the
  // page was drawn, and nothing slides in above the list. With no known
  // time zone nothing time-based is picked or shown.
  const [atOpen] = useState(() => (prefs.nudgeDay === today && prefs.nudge ? prefs.nudge.kind : null));
  const fresh = !clock || prefs.nudgeDay === today ? null : pickNudge({ now: date, prefs, focusMinutes: focusRunMinutes(now), dueSoon: due.length });
  useEffect(() => {
    if (fresh) set({ nudgeDay: today, nudge: { ...fresh, done: false, at: now } });
  }, [fresh?.kind, today]); // eslint-disable-line react-hooks/exhaustive-deps
  const nudge = clock && prefs.nudgeDay === today && prefs.nudge && prefs.nudge.kind === atOpen && !prefs.nudge.done && prefs[prefs.nudge.kind as NudgeKind] && nudgeIsCurrent(prefs.nudge, date, now) ? prefs.nudge : null;
  const dismiss = () => set((cur) => ({ nudge: cur.nudge ? { ...cur.nudge, done: true } : null }));

  const evening = !!clock && (date.getHours() >= 19 || date.getHours() < 2);
  const checkedIn = prefs.moods.some((m) => m.day === today);
  const showMood = prefs.mood && evening && (!checkedIn || moodPicked !== null);

  const turn = useBannerTurn("wellbeing", !!nudge || showMood);
  const kind = nudge?.kind as NudgeKind | undefined;
  return (
    <>
      <AnimatePresence initial={false}>
        {turn && nudge && (
          <motion.section key="nudge" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4, transition: { duration: 0.15 } }} transition={CALM_TRANSITION} className="glass relative mt-3 rounded-[var(--r-xl)] p-4 pr-12 sm:p-5 sm:pr-14" aria-label="A gentle note">
            <button type="button" onClick={dismiss} aria-label="Dismiss" className="absolute right-2 top-2 grid size-11 place-items-center rounded-full text-foreground-subtle transition-colors hover:bg-overlay-hover hover:text-foreground"><X className="size-4" /></button>
            <p className="flex items-center gap-1.5 text-[15px] font-semibold text-foreground"><Heart className="size-4 text-rose-500" />{nudge.title}</p>
            <p className="mt-1 text-[14px] leading-relaxed text-foreground-muted">{nudge.body}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              {kind === "focusBreak" && <Primary onClick={() => { dismiss(); setBreakOpen(true); }}>Start a 10-min break</Primary>}
              {kind === "overload" && (
                <>
                  <Primary onClick={() => { dismiss(); askDocket(`I have ${due.length} things due in the next 24 hours and I'm feeling behind. Help me make a calm plan: what to do first, how long each takes, and where a short break fits.`); }}>Help me plan this</Primary>
                  {assignmentsDue.length > 0 && <Secondary onClick={() => setEmailOpen(true)}>Ask for more time</Secondary>}
                </>
              )}
              {kind === "lateNight" && <Primary onClick={() => { dismiss(); openUi("plan-tomorrow"); }}>Plan tomorrow instead</Primary>}
              {kind === "lateWeek" && <Primary onClick={() => { dismiss(); openUi("plan-tonight"); }}>Plan tonight</Primary>}
              <Secondary onClick={dismiss}>Not now</Secondary>
            </div>
          </motion.section>
        )}
        {turn && showMood && (
          <motion.section key="mood" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, transition: { duration: 0.15 } }} transition={CALM_TRANSITION} className="glass relative mt-3 rounded-[var(--r-xl)] p-4 sm:p-5" aria-label="Evening check-in">
            {moodPicked === null ? (
              <>
                <p className="text-[15px] font-semibold text-foreground">How was today?</p>
                <div className="mt-2.5 flex gap-1.5" role="group" aria-label="Pick how today felt">
                  {MOODS.map((m) => (
                    <button key={m.mood} type="button" aria-label={m.label} title={m.label} onClick={() => {
                      setMoodPicked(m.mood);
                      set((cur) => ({ moods: [...cur.moods.filter((x) => x.day !== today), { day: today, mood: m.mood }].filter((x) => Date.parse(`${x.day}T12:00:00Z`) > now - 7 * DAY_MS) }));
                    }} className="grid size-12 place-items-center rounded-2xl text-[26px] transition-transform hover:bg-overlay-hover active:scale-90">{m.emoji}</button>
                  ))}
                </div>
                <p className="mt-2 text-[12px] text-foreground-subtle">Only you see this. It stays on this device for 7 days.</p>
              </>
            ) : (
              <>
                <p className="text-[15px] leading-relaxed text-foreground">{moodReply(moodPicked).text}</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {moodReply(moodPicked).offerPlan && <Primary onClick={() => { setMoodPicked(null); openUi("plan-tomorrow"); }}>Plan tomorrow</Primary>}
                  <Secondary onClick={() => setMoodPicked(null)}>Close</Secondary>
                </div>
              </>
            )}
          </motion.section>
        )}
      </AnimatePresence>
      <BreakTimer open={breakOpen} onOpenChange={setBreakOpen} />
      {assignmentsDue.length > 0 && <ExtensionEmail open={emailOpen} onOpenChange={(v) => { setEmailOpen(v); if (!v) dismiss(); }} items={assignmentsDue} />}
    </>
  );
}

const Primary = ({ onClick, children }: { onClick: () => void; children: React.ReactNode }) => (
  <button type="button" onClick={onClick} className="h-11 rounded-full bg-accent px-4 text-[14px] font-semibold text-accent-foreground transition-transform active:scale-95">{children}</button>
);
const Secondary = ({ onClick, children }: { onClick: () => void; children: React.ReactNode }) => (
  <button type="button" onClick={onClick} className="h-11 rounded-full px-4 text-[14px] font-semibold text-foreground-muted transition-colors hover:bg-overlay-hover hover:text-foreground">{children}</button>
);
