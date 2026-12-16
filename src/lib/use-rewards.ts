"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useDeferredValue } from "react";
import useSWR from "swr";
import { toast } from "sonner";
import { fetcher } from "@/lib/types";
import { useAssignments, useMe, useTasks } from "@/lib/hooks";
import { HOLIDAY, adventDoors, adventGems, canes as canesFor, holidayDaysLeft, holidayOn, holidayOver, holidayGems } from "@/lib/rewards/holiday";
import { HOLIDAY_EVENT, eventDay, eventDaysLeft, eventExtraGems, eventOn, gamePaid, nextPlayIn, playsAllowed, playsLeft, playsUsed, seasonGems, type RunReport } from "@/lib/rewards/holiday-event";
import { giftsWaiting } from "@/lib/rewards/gifts";
import { holidayPreviewHost } from "@/lib/holiday-preview-client";
import { computeProgress, toRAssignment, toRTask, type Progress } from "@/lib/rewards/engine";
import { earnedPiece, monoColor, shownAvatar, subjectCountsSince, NO_EARN, type AvatarConfig, type EarnCtx, type SavedLook } from "@/lib/rewards/avatar";
import { applyShopConfig, type ShopConfig } from "@/lib/rewards/shop-config";
import { companionGems, logPet, moodFor, perkFor, perkLevel, perkLine, stageFor } from "@/lib/rewards/pets";
import { DateTime } from "luxon";
import { breaksWithSimple, modeFromPayload, type FunMode } from "@/lib/fun-mode";
import { PETS, DEFAULT_EQUIPPED, DEFAULT_PREFS, itemById, maxFreezesFor, type Equipped, type RewardPrefs, type Slot } from "@/lib/rewards/catalog";

export interface RewardsState {
  startedAt: string;
  spent: number;
  unlocked: string[];
  equipped: Equipped;
  prefs: RewardPrefs;
  freezes: number;
  frozenDays: string[];
  awarded: string[];
  celebratedLevel: number;
}

type Payload = { state: RewardsState | null; shared: boolean; shop?: ShopConfig; popular?: string[]; event?: boolean; mode?: FunMode };

async function post(body: unknown) {
  const res = await fetch("/api/rewards", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ?? "That didn't work");
  lastPrize = typeof data.prize === "string" ? data.prize : null;
  return data.state as RewardsState;
}
/** What the last mystery box gave (read right after a buy). */
let lastPrize: string | null = null;

/** A clock that ticks each minute so streaks and quests roll over at midnight. */
function useMinute() {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(t);
  }, []);
  return now;
}

/**
 * Everything Rewards: XP, level, streak, quests, badges (derived from the
 * assignments and tasks the app already loaded) plus what's been bought
 * (a tiny row on the server). See src/lib/rewards/engine.ts.
 */
export function useRewards() {
  const { assignments: liveAssignments, timezone, isLoading: loadingA } = useAssignments();
  const { tasks: liveTasks, isLoading: loadingT } = useTasks();
  // Deferred: a star or check-off updates the lists first, and the XP math
  // over every assignment re-runs in a background render that never holds
  // up the frame showing the tap (lib/quick-action.ts).
  const assignments = useDeferredValue(liveAssignments);
  const tasks = useDeferredValue(liveTasks);
  const { data, error, mutate } = useSWR<Payload>("/api/rewards", fetcher, { revalidateOnFocus: false, dedupingInterval: 30_000 });
  const minute = useMinute();
  const state = data?.state ?? null;
  const shared = data?.shared ?? false;
  // The admin's Shop setup (prices, windows, new pieces and collections),
  // layered onto the catalog before anything below reads it.
  if (data?.shop) applyShopConfig(data.shop);
  const started = useRef(false);

  // First open: start counting now and keep the theme they already use.
  useEffect(() => {
    if (!data || shared || state || started.current) return;
    started.current = true;
    let scene: string | null = null;
    try {
      scene = localStorage.getItem("docket-scene");
    } catch {}
    post({ type: "start", scene })
      .then((s) => mutate((cur) => ({ ...cur, state: s, shared: false }), { revalidate: false }))
      .catch(() => {
        started.current = false;
      });
  }, [data, shared, state, mutate]);

  const progress: Progress | null = useMemo(() => {
    if (!state || !timezone || loadingA || loadingT) return null;
    const p = computeProgress({
      assignments: assignments.map(toRAssignment),
      tasks: tasks.map(toRTask),
      state: { startedAt: state.startedAt, awarded: state.awarded, frozenDays: state.frozenDays, boosts: state.prefs.boosts ?? [], breaks: breaksWithSimple(state.prefs, DateTime.fromMillis(minute, { zone: timezone }).toISODate()!) },
      timezone,
      now: new Date(minute),
      seed: state.startedAt,
    });
    // Advent gem doors, and leftover canes once the season is over (the
    // server adds the same, see serverProgress).
    p.bonus += seasonGems(p.events, p.eventQuests, p.today, state.prefs.holiday, state.prefs.winter);
    // Companion perks (serverProgress adds the same).
    p.bonus += companionGems(p.events, { log: state.prefs.petLog, equipped: state.equipped.pet, adopted: state.prefs.pets, earned: p.earned, today: p.today }).total;
    return p;
  }, [assignments, tasks, state, timezone, minute, loadingA, loadingT]);

  // The companion that's out with you: how grown it is, what its perk does
  // and what it has paid. Null without one.
  const companion = useMemo(() => {
    const id = state?.equipped.pet ?? null;
    if (!state || !progress || !id || !PETS[id]) return null;
    const since = Math.max(0, progress.earned - (state.prefs.pets?.[id] ?? progress.earned));
    const grow = stageFor(since);
    const gems = companionGems(progress.events, { log: state.prefs.petLog, equipped: id, adopted: state.prefs.pets, earned: progress.earned, today: progress.today });
    return { id, since, ...grow, mood: moodFor(progress.streak, progress.streakAtRisk), perk: perkFor(id)!, perkLine: perkLine(id, grow.stage), level: perkLevel(grow.stage), gems };
  }, [state, progress]);

  // Holidays on Docket: on from Dec 1, earlier for admins and the test site.
  // Awards and class collections, for avatar pieces you earn by doing work.
  const earn: EarnCtx = useMemo(() => {
    if (!progress || !state) return NO_EARN;
    const items = assignments.map((a) => ({ course: `${a.course?.name ?? ""} ${a.course?.courseCode ?? ""}`, done: a.status === "completed", at: a.completedAt ?? a.submittedAt ?? null }));
    return { badges: new Set(progress.badges.filter((b) => b.earned).map((b) => b.id)), subjects: subjectCountsSince(items, state.startedAt) };
  }, [assignments, progress, state]);

  const { data: meData } = useMe();
  const preview = !!meData?.user?.isAdmin || holidayPreviewHost();
  const holiday = useMemo(() => {
    if (!state || !progress || !holidayOn(progress.today, preview)) return null;
    const wallet = canesFor(progress.events, progress.today, state.prefs.holiday, preview);
    return {
      ...wallet,
      /** Extra gems the season paid so far (finished days and advent doors), already in the balance. */
      gems: wallet.balance * HOLIDAY.rate + adventGems(state.prefs.holiday?.advent ?? []),
      gemsToday: wallet.today * HOLIDAY.rate,
      daysLeft: holidayDaysLeft(progress.today),
      over: holidayOver(progress.today),
      preview: preview && progress.today < "2026-12-01",
      doors: adventDoors(progress.today, new Set(progress.activeDays), state.prefs.holiday?.advent ?? [], preview),
    };
  }, [state, progress, preview]);

  // The Holiday event (lib/rewards/holiday-event.ts): on for everyone during
  // its dates, once the server has started their log.
  // Everything is gems.
  const event = useMemo(() => {
    const w = state?.prefs.winter;
    if (!data?.event || !w || !progress || !eventOn(progress.today)) return null;
    const t = progress.today;
    const bonus = holidayGems(progress.events, t, state.prefs.holiday);
    const extra = eventExtraGems(progress.eventQuests, t, w);
    return {
      /** Gems the event paid so far (holiday bonus, advent, event quests, Gift Rush). */
      earned: bonus + extra,
      today: eventDay(t, progress.events, progress.eventQuests, w, state.prefs.holiday),
      daysLeft: eventDaysLeft(t),
      quests: progress.eventQuests[t] ?? [],
      plays: { left: playsLeft(w.game, t, progress.todayDone), allowed: playsAllowed(progress.todayDone), used: playsUsed(w.game, t), next: nextPlayIn(progress.todayDone) },
      game: w.game,
      gameToday: gamePaid(w.game, t),
      caps: { bonus: HOLIDAY_EVENT.bonusCap, quests: 3 * HOLIDAY_EVENT.perEventQuest + HOLIDAY_EVENT.allEventQuests, game: HOLIDAY_EVENT.gameCap },
      bannerHidden: !!w.bannerHidden,
      welcomed: !!w.welcomed,
    };
  }, [data?.event, state, progress]);

  // Streak freezes cover a missed weekday on their own.
  const freezing = useRef("");
  useEffect(() => {
    if (!state || !progress || !progress.uncovered.length || state.freezes < progress.uncovered.length) return;
    const key = progress.uncovered.join(",");
    if (freezing.current === key) return;
    freezing.current = key;
    post({ type: "use-freeze", days: progress.uncovered })
      .then((s) => {
        mutate((cur) => ({ ...cur, state: s, shared: false }), { revalidate: false });
        toast.success("A streak freeze kept your streak alive");
      })
      .catch(() => {});
  }, [state, progress, mutate]);

  const run = useCallback(
    async (body: unknown, ok?: string) => {
      try {
        const s = await post(body);
        await mutate((cur) => ({ ...cur, state: s, shared: false }), { revalidate: false });
        if (ok) toast.success(ok);
        return true;
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "That didn't work");
        // Undo anything shown ahead of the save.
        void mutate();
        return false;
      }
    },
    [mutate]
  );
  // Settings and what you wear show the moment you change them; the save
  // follows (and is undone if it fails).
  const ahead = useCallback(
    (change: (s: NonNullable<typeof state>) => NonNullable<typeof state>) =>
      mutate((cur) => (cur?.state ? { ...cur, state: change(cur.state) } : cur), { revalidate: false }),
    [mutate]
  );

  return {
    ready: !!state && !!progress,
    error,
    retry: mutate,
    /** The server's answer has arrived (prefs below are real, not defaults). */
    loaded: !!data,
    shared,
    state,
    progress,
    companion,
    balance: state && progress ? Math.max(0, progress.earned + progress.bonus - state.spent) : 0,
    equipped: state?.equipped ?? DEFAULT_EQUIPPED,
    prefs: state?.prefs ?? DEFAULT_PREFS,
    /** Fun mode (lib/fun-mode.ts). Off (Simple) hides every piece of the feature. */
    enabled: modeFromPayload(data).fun,
    setPrefs: (prefs: Partial<Omit<RewardPrefs, "weeklyGrant">>) => {
      // A change of `enabled` is the Simple/Fun choice: remember it at once.
      const chosen = prefs.enabled === undefined ? {} : { modeChosen: new Date().toLocaleDateString("en-CA") };
      void ahead((s) => ({ ...s, prefs: { ...s.prefs, ...prefs, ...chosen } }));
      return run({ type: "prefs", prefs });
    },
    owns: (id: string) => {
      if (state?.unlocked.includes(id)) return true;
      // Earned pieces (an award, or classwork) are yours once you've done it.
      const i = itemById(id);
      return !!i && i.price === 0 && earnedPiece(i, earn);
    },
    earn,
    /** Your avatar (null until you make one) and whether it's your picture. */
    avatar: state?.prefs.avatar ?? null,
    avatarPic: state?.prefs.avatarPic !== false && !!state?.prefs.avatar,
    saveAvatar: (avatar: AvatarConfig, pic?: boolean) => {
      void ahead((s) => ({ ...s, prefs: { ...s.prefs, avatar, ...(pic === undefined ? {} : { avatarPic: pic }) } }));
      return run({ type: "avatar", avatar, ...(pic === undefined ? {} : { pic }) });
    },
    /** Saved looks (up to six whole outfits). */
    looks: state?.prefs.looks ?? [],
    saveLooks: (looks: SavedLook[], ok?: string) => {
      void ahead((s) => ({ ...s, prefs: { ...s.prefs, looks } }));
      return run({ type: "looks", looks }, ok);
    },
    /** The pieces most students own, most first. */
    popular: data?.popular ?? [],
    /** Shop config loaded for this session (admin-made pieces included). */
    shopVersion: data?.shop ? JSON.stringify(data.shop).length : 0,
        /** Initials instead of the character as your picture: a color, or null. */
    mono: monoColor(state?.prefs.mono),
    setMono: (mono: string | null) => {
      void ahead((s) => ({ ...s, prefs: { ...s.prefs, mono } }));
      return run({ type: "prefs", prefs: { mono } });
    },
    /** What others see as your picture (initials, character, or null). */
    picture: shownAvatar(state?.prefs),
    setAvatarPic: (pic: boolean) => {
      void ahead((s) => ({ ...s, prefs: { ...s.prefs, avatarPic: pic } }));
      return run({ type: "prefs", prefs: { avatarPic: pic } });
    },
    /** Rewards 3: levels with a gift waiting, oldest first. */
    giftsWaiting: state && progress ? giftsWaiting(progress.events, progress.level, state.prefs.gifts ?? []) : [],
    /** Opens a level's gift: a piece (its id) or, with no id, the gems. */
    openGift: (level: number, item: string | null, label: string) => run({ type: "level-gift", level, item }, label),
    /** Opens today's chest. Resolves to what it gave, or null. */
    openChest: async () => {
      try {
        const s = await post({ type: "chest" });
        await mutate((cur) => ({ ...cur, state: s, shared: false }), { revalidate: false });
        return s.prefs.chest ?? null;
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "That didn't work");
        void mutate();
        return null;
      }
    },
    maxFreezes: maxFreezesFor(state?.unlocked ?? []),
    /** Normal purchases expose success so previews only equip after acceptance. */
    purchase: (id: string, name: string) => run({ type: "buy", id }, `${name} is yours`),
    /** When a piece was bought (null for older purchases), for its sell-back price. */
    boughtAt: (id: string) => state?.prefs.bought?.[id] ?? null,
    /** Sells a piece back for part of its price (lib/rewards/sell.ts). */
    sell: (id: string, name: string, gems: number) => run({ type: "sell", id }, `Sold ${name} for ${gems.toLocaleString()} gems`),
    buy: async (id: string, name: string) => {
      const ok = await run({ type: "buy", id }, id === "mystery" ? undefined : `${name} is yours`);
      const prize = ok && id === "mystery" ? lastPrize : null;
      if (prize) toast.success(`The box had: ${itemById(prize)?.name ?? "something new"}`);
      return prize;
    },
    buyBundle: (id: string, name: string) => run({ type: "bundle", id }, `The ${name} set is yours`),
    gift: (id: string, to: string, name: string, who: string) => run({ type: "gift", id, to }, `${name} is on its way to ${who}`),
    buyPass: () => run({ type: "pass-buy" }, "Premium pass unlocked"),
    claimPass: (tier: number, lane: "free" | "paid") => run({ type: "pass-claim", tier, lane }, "Claimed"),
    setShowcase: (ids: string[]) => {
      void ahead((s) => ({ ...s, prefs: { ...s.prefs, showcase: ids } }));
      return run({ type: "showcase", ids });
    },
    wishlist: state?.prefs.wishlist ?? [],
    setWishlist: (ids: string[]) => {
      void ahead((s) => ({ ...s, prefs: { ...s.prefs, wishlist: ids } }));
      return run({ type: "wishlist", ids });
    },
    equip: (slot: Slot, id: string | null) => {
      void ahead((s) => ({ ...s, equipped: { ...s.equipped, [slot]: id }, ...(slot === "pet" ? { prefs: { ...s.prefs, petLog: logPet(s.prefs.petLog, s.equipped.pet, id, new Date().toISOString()) } } : {}) }));
      return run({ type: "equip", slot, id });
    },
    /** The holiday season's wallet and advent doors, or null when it's off. */
    holiday,
    holidayBuy: (id: string, name: string) => run({ type: "holiday-buy", id }, `${name} is yours`),
    openDoor: (door: number) => run({ type: "advent", door }),
    /** The Holiday event: gems so far, today's caps, event quests and Gift Rush, or null. */
    event,
    /** Starts a Gift Rush run on the server (uses a play). Resolves to its id. */
    eventStart: async (): Promise<string | null> => {
      try {
        const s = await post({ type: "event-start" });
        await mutate((cur) => ({ ...cur, state: s, shared: false }), { revalidate: false });
        return s.prefs.winter?.game.pending?.id ?? null;
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "That didn't work");
        return null;
      }
    },
    /** Sends a finished run. Resolves to the gems it paid (null if refused). */
    eventFinish: async (id: string, report: RunReport): Promise<{ gems: number; best: number } | null> => {
      const day = progress?.today ?? "";
      const g0 = state?.prefs.winter?.game;
      const before = g0 ? gamePaid(g0, day) : 0;
      try {
        const s = await post({ type: "event-finish", id, ...report });
        await mutate((cur) => ({ ...cur, state: s, shared: false }), { revalidate: false });
        const g = s.prefs.winter?.game;
        return { gems: Math.max(0, (g ? gamePaid(g, day) : before) - before), best: g?.best ?? report.score };
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "That run didn't count");
        void mutate();
        return null;
      }
    },
    eventSeen: (what: { welcomed?: boolean; banner?: boolean }) => {
      void ahead((s) => (s.prefs.winter ? { ...s, prefs: { ...s.prefs, winter: { ...s.prefs.winter, ...(what.welcomed ? { welcomed: true } : {}), ...(what.banner ? { bannerHidden: true } : {}) } } } : s));
      return run({ type: "event-seen", ...what });
    },
    /** The break you're on or have coming up, if any. */
    breakNow: (state?.prefs.breaks ?? []).filter((b) => !progress || b.end >= progress.today).at(-1) ?? null,
    setBreak: (start: string | null, end: string | null) => run({ type: "break", start, end }, start ? "Break mode is set" : "Break mode is off"),
    setSnow: (on: boolean) => {
      void ahead((s) => ({ ...s, prefs: { ...s.prefs, snow: on } }));
      return run({ type: "snow", on });
    },
    celebrate: (body: { level?: number; badges?: string[] }) => post({ type: "celebrate", ...body }).then((s) => mutate((cur) => ({ ...cur, state: s, shared: false }), { revalidate: false })).catch(() => {}),
  };
}
