"use client";
import { SidebarSettings } from "@/components/app-shell/sidebar-editor";
import { SlidingPill } from "@/components/motion/sliding-pill";
import { MaterialControls } from "@/components/dashboard/material-controls";
import { ContentTransition } from "@/components/motion/content-transition";
import { MOTION, CALM_EASE } from "@/lib/motion";

import { memo, useRef, useState } from "react";
import { Check, X, BarChart3, AlertTriangle, Star, Sun, Moon, ImagePlus, Loader2, RefreshCw, Lock, Sparkles } from "@/components/icons";
import { toast } from "sonner";
import { DialogClose } from "@radix-ui/react-dialog";
import { AnimatePresence, motion } from "framer-motion";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import { sceneAsset, RETIRED_SCENES } from "@/lib/theme-scenes";
import { useTheme, SCENES, type Scene } from "@/components/theme-provider";
import { useAssignments, useCourses } from "@/lib/hooks";
import { useRewards } from "@/lib/use-rewards";
import { SCENE_PRICES } from "@/lib/rewards/catalog";
import { extractThemeFromImage, customBackgroundStyle, BLENDS } from "@/lib/image-theme";
import { DEFAULT_DISPLAY, useDisplayPreferences } from "@/lib/display-prefs";
import { useDashboardWidgets } from "@/lib/dashboard-widgets";
import { cn } from "@/lib/utils";
import { SlidingSegment } from "@/components/ui/sliding-segment";
import { ACCENT_SWATCHES, getAccent, getStill, setAccent, setStill } from "@/lib/appearance-prefs";

const SCENE_GROUPS = [
  { name: "Minimal", note: "Quiet textures and open space." },
  { name: "Landscapes", note: "Soft layers, water and changing light." },
  { name: "Detailed", note: "Small worlds with room for your work." },
  { name: "Quiet", note: "Soft landscapes and changing light." },
  { name: "Cinematic", note: "Deep colour, city light, and scale." },
  { name: "Living", note: "Organic forms and brighter colour." },
].map((group) => ({ ...group, scenes: SCENES.filter((scene) => scene.group === group.name && !RETIRED_SCENES.has(scene.id)) }));

const WIDGET_ROWS: { key: "missingAlerts" | "starred" | "stats" | "progress"; label: string; description: string }[] = [
  { key: "progress", label: "Progress", description: "Level, streak and daily quests (Rewards)" },
  { key: "stats", label: "Quick stats", description: "Due today, missing, and completed-this-week counts" },
  { key: "missingAlerts", label: "Missing work", description: "Banner listing overdue submissions" },
  { key: "starred", label: "Starred", description: "Your starred assignments and tasks" },
];

/** Pre-rendered scene pictures (scripts/scene-thumbs.mjs). Live SVG scenes
 * here meant every theme click re-drew 17 detailed scenes inside the
 * window, which Chrome showed half-drawn (the white flashes). */
const sceneImage = (id: string, mode: "light" | "dark", tall = false) => sceneAsset(id, mode, tall ? "-tall" : "");

/** A scene tile: a picture of the real scene. */
const SceneTile = memo(function SceneTile({ id, label, active, mode, onPick, price }: { id: Exclude<Scene, "custom">; label: string; active: boolean; mode: "light" | "dark"; onPick: () => void; price?: number }) {
  return (
    <button
      onClick={onPick}
      aria-pressed={active}
      aria-label={`${label}${price !== undefined ? `, ${price} gems` : ""}`}
      data-scene={id}
      className={cn(
        "scene-tile group relative isolate aspect-[16/10] overflow-hidden rounded-[18px] text-left transition-[transform,box-shadow] duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] active:scale-[0.985] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2",
        active
          ? "ring-2 ring-accent ring-offset-2 ring-offset-background shadow-[0_8px_20px_-14px_rgba(15,23,42,0.5)]"
          : "shadow-[0_5px_16px_-12px_rgba(15,23,42,0.45)] hover:shadow-[0_12px_26px_-14px_rgba(15,23,42,0.5)]"
      )}
      style={id === "classic" ? { background: "linear-gradient(160deg, var(--background-elevated), var(--surface-2))" } : undefined}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {id !== "classic" && <img src={sceneImage(id, mode)} alt="" draggable={false} loading="lazy" decoding="async" className="absolute inset-0 size-full object-cover" />}
      {id === "classic" && (
        <span aria-hidden className="absolute inset-3 flex flex-col gap-1.5 rounded-[10px] bg-surface/80 p-2 shadow-sm">
          <span className="h-1.5 w-10 rounded-full bg-foreground/50" />
          <span className="h-1 w-14 rounded-full bg-foreground/20" />
          <span className="mt-auto h-3 w-8 rounded-full bg-accent" />
        </span>
      )}
      <span aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-black/65 via-black/15 to-transparent" />
      <span className="absolute inset-x-2.5 bottom-2 flex items-center justify-between gap-2 text-left text-[13px] font-semibold tracking-[-0.01em] text-white drop-shadow-[0_1px_3px_rgba(0,0,0,0.6)]">
        <span className="truncate">{label}</span>
        {active && <span className="flex size-[18px] shrink-0 items-center justify-center rounded-full border border-white/70 bg-white text-black shadow-sm">
          <Check className="size-2.5" strokeWidth={3.5} />
        </span>}
      </span>
      {price !== undefined && <span className="absolute left-2 top-2 flex items-center gap-1 rounded-full bg-black/60 px-2 py-0.5 text-[11px] font-semibold tabular-nums text-white"><Lock className="size-2.5" weight="bold" /> {price} gems</span>}
    </button>
  );
});

/** "Make your own": a photo (with softness and brightness), or one tap on
 * a colour blend. */
function CustomMaker() {
  const { scene, customTheme, setCustomTheme, setScene } = useTheme();
  const [analyzing, setAnalyzing] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const active = scene === "custom" && !!customTheme;
  const isPhoto = active && !customTheme?.css;

  async function handleFile(file: File | undefined) {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast.error("That's not an image file");
      return;
    }
    setAnalyzing(true);
    try {
      const extracted = await extractThemeFromImage(file);
      setCustomTheme(extracted);
      toast.success("Your photo is now your background");
    } catch {
      toast.error("Couldn't read that image. Try a different one.");
    } finally {
      setAnalyzing(false);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-[1.3fr_2fr] gap-3">
        <button
          onClick={() => (customTheme && !customTheme.css && scene !== "custom" ? setScene("custom") : inputRef.current?.click())}
          className={cn(
            "group relative flex aspect-[16/11] flex-col items-center justify-center gap-1.5 overflow-hidden rounded-[16px] text-[13px] font-semibold transition-[transform,box-shadow] duration-300 active:scale-[0.97]",
            isPhoto
              ? "text-white ring-2 ring-accent ring-offset-2 ring-offset-background"
              : "border-2 border-dashed border-border-strong bg-overlay-hover text-foreground-muted hover:border-accent hover:text-accent"
          )}
          style={customTheme && !customTheme.css ? { backgroundImage: `url(${customTheme.image})`, backgroundSize: "cover", backgroundPosition: "center" } : undefined}
        >
          <input ref={inputRef} type="file" accept="image/*" className="hidden" onChange={(e) => handleFile(e.target.files?.[0])} />
          {customTheme && !customTheme.css && <span aria-hidden className="absolute inset-0 bg-black/25" />}
          <span className="relative flex flex-col items-center gap-1.5">
            {analyzing ? <Loader2 className="size-6 animate-spin" /> : customTheme && !customTheme.css ? <RefreshCw className="size-5" /> : <ImagePlus className="size-6" />}
            {analyzing ? "Reading colours…" : customTheme && !customTheme.css ? (scene === "custom" ? "Change photo" : "Use my photo") : "Upload a photo"}
          </span>
        </button>
        <div className="grid grid-cols-4 gap-2">
          {BLENDS.map((b) => {
            const on = active && customTheme?.css === b.css;
            return (
              <button
                key={b.name}
                title={b.name}
                aria-label={`${b.name} colour blend`}
                aria-pressed={on}
                onClick={() => setCustomTheme({ image: "", css: b.css, accent: b.accent, accentHover: b.accentHover, isDark: b.isDark })}
                className={cn(
                  "relative rounded-[12px] transition-[transform,box-shadow] duration-300 active:scale-[0.98]",
                  on ? "ring-2 ring-foreground ring-offset-2 ring-offset-background" : "shadow-[inset_0_0_0_1px_rgba(0,0,0,0.08)]"
                )}
                style={{ background: b.css }}
              >
                {on && <Check className="absolute inset-0 m-auto size-4 drop-shadow" style={{ color: b.isDark ? "#fff" : "#111" }} strokeWidth={3} />}
              </button>
            );
          })}
        </div>
      </div>
      <AnimatePresence initial={false}>
        {isPhoto && customTheme && (
          <motion.div
            key="sliders"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: MOTION.content / 1000, ease: CALM_EASE }}
            className="overflow-hidden"
          >
            <div className="glass-control grid gap-3 rounded-[16px] px-4 py-3.5">
              <Slider label="Softness" min={0} max={16} step={1} value={customTheme.blur ?? 3} onChange={(v) => setCustomTheme({ ...customTheme, blur: v })} format={(v) => (v === 0 ? "Sharp" : `${v}px`)} />
              <Slider label="Brightness" min={0.4} max={1.1} step={0.05} value={customTheme.dim ?? (customTheme.isDark ? 0.75 : 0.95)} onChange={(v) => setCustomTheme({ ...customTheme, dim: v })} format={(v) => `${Math.round(v * 100)}%`} />
              <div className="flex items-center justify-between">
                <span className="text-[13px] font-medium text-foreground-muted">Panels</span>
                <SlidingSegment
                  value={customTheme.isDark ? "dark" : "light"}
                  onChange={(v) => setCustomTheme({ ...customTheme, isDark: v === "dark" })}
                  options={[
                    { value: "light" as const, label: <span className="px-1 text-[12px]">Light</span> },
                    { value: "dark" as const, label: <span className="px-1 text-[12px]">Dark</span> },
                  ]}
                />
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function Slider({ label, min, max, step, value, onChange, format }: { label: string; min: number; max: number; step: number; value: number; onChange: (v: number) => void; format: (v: number) => string }) {
  return (
    <label className="flex items-center gap-3">
      <span className="w-20 shrink-0 text-[13px] font-medium text-foreground-muted">{label}</span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="docket-range h-1.5 min-w-0 flex-1 cursor-pointer"
        style={{ ["--fill" as string]: `${((value - min) / (max - min)) * 100}%` }}
      />
      <span className="w-12 shrink-0 text-right text-[12px] tabular-nums text-foreground-subtle">{format(value)}</span>
    </label>
  );
}

export type CustomizationSection = "appearance" | "material" | "today" | "sidebar" | "display";
type Section = CustomizationSection;

const WIDGET_ICONS = { stats: BarChart3, missingAlerts: AlertTriangle, starred: Star, progress: Sparkles } as const;

/** The preview's picture: a new scene settles in over the old one (a soft
 * zoom and fade on the compositor), then the old one is dropped. */
function PreviewPictures({ src }: { src: string | null }) {
  const [shown, setShown] = useState<{ src: string | null; key: number; settled: boolean }[]>(() => [{ src, key: 0, settled: true }]);
  const last = shown[shown.length - 1];
  if (last.src !== src) setShown(src && last.src ? [...shown, { src, key: last.key + 1, settled: false }] : [{ src, key: last.key + 1, settled: true }]);
  return (
    <>
      {shown.map((p) =>
        p.src ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            key={p.key}
            src={p.src}
            alt=""
            draggable={false}
            className={cn("absolute inset-0 size-full object-cover", !p.settled && "preview-settle")}
            onAnimationEnd={() => setShown((s) => {
              const index = s.findIndex((layer)=>layer.key===p.key);
              return index<0 ? s : [{...s[index],settled:true},...s.slice(index+1)];
            })}
          />
        ) : null
      )}
    </>
  );
}

/** A miniature Today page in the chosen scene — every change shows here first. */
function LivePreview({ compact = false }: { compact?: boolean }) {
  const { scene, customTheme, theme } = useTheme();
  const [widgets] = useDashboardWidgets();
  const { assignments } = useAssignments();
  const next = assignments.filter(a=>!a.hidden && a.status!=="completed" && a.status!=="excused").slice(0,3);
  const missing = assignments.filter(a=>!a.hidden && (a.status==="missing" || a.status==="overdue")).length;
  const bg = scene === "custom" && customTheme ? customBackgroundStyle(customTheme) : scene === "classic" ? { background: "var(--background-elevated)" } : undefined;
  return (
    <div className="studio-preview relative isolate flex min-h-0 flex-1 flex-col overflow-hidden rounded-[20px] shadow-[0_12px_32px_-14px_rgba(0,0,0,0.45)]">
      <span aria-hidden className="absolute inset-0 -z-10 overflow-hidden" style={bg}>
        <PreviewPictures src={scene !== "custom" && scene !== "classic" ? sceneImage(scene, theme, true) : null} />
      </span>
      <div className={cn("relative", compact ? "grid grid-cols-[.8fr_1.2fr] gap-2 p-2" : "flex flex-col gap-3 p-3")}>
        <div className="glass relative rounded-[14px] p-3">
          <p className="text-[11px] text-foreground-muted">Your workspace</p>
          <p className="mt-1 text-[24px] font-semibold tracking-tight text-foreground">Today</p>
          {widgets.stats && !compact && <p className="mt-2 text-[11px] text-foreground-muted">{assignments.length} assignments · {missing} missing</p>}
        </div>
        <div className="glass relative flex flex-col gap-3 rounded-[14px] p-3">
          <p className="text-[12px] font-semibold text-foreground">Your assignments</p>
          {next.length ? next.slice(0, compact ? 2 : 3).map(a=><div key={a.id} className="flex items-center gap-2"><span className="size-3 shrink-0 rounded-full border border-foreground-subtle" /><span className="min-w-0 truncate text-[11px] text-foreground-muted">{a.name}</span></div>) : <p className="text-[11px] text-foreground-muted">Your next assignment will appear here.</p>}
          {!compact && <span className="self-start rounded-full bg-accent px-3 py-1.5 text-[11px] font-semibold text-accent-foreground">New task</span>}
        </div>
        {!compact && widgets.starred && <div className="glass relative flex items-center gap-2 rounded-[14px] p-3"><Star className="size-3.5 text-warning"/><span className="text-[11px] text-foreground-muted">Starred work</span></div>}
      </div>
      {!compact && <span className="relative mt-auto m-3 self-start rounded-full border border-white/25 bg-black/25 px-3 py-1 text-[12px] font-semibold text-white backdrop-blur-md">
        {scene === "custom" ? "Your photo" : (SCENES.find((x) => x.id === scene)?.label ?? "Classic")} · {theme === "dark" ? "Dark" : "Light"}
      </span>}
    </div>
  );
}

const SECTION_GROUPS = [
  { label: "Everywhere", items: [
    { value: "appearance", label: "Background", hint: "Theme, light or dark, accent" },
    { value: "material", label: "Glass", hint: "How see-through panels are" },
    { value: "display", label: "Text & spacing", hint: "Room between tasks, corners" },
  ] },
  { label: "Pages", items: [
    { value: "today", label: "Today", hint: "Cards beside your week" },
    { value: "sidebar", label: "Sidebar", hint: "Shortcuts and class order" },
  ] },
] as const satisfies readonly { label: string; items: readonly { value: CustomizationSection; label: string; hint: string }[] }[];
const SECTION_META: Record<CustomizationSection, { label: string; scope: string }> = {
  appearance: { label: "Background", scope: "Everywhere in Docket" },
  material: { label: "Glass", scope: "Everywhere in Docket" },
  display: { label: "Text & spacing", scope: "Everywhere in Docket" },
  today: { label: "Today page", scope: "Only the Today page" },
  sidebar: { label: "Sidebar", scope: "The sidebar on computers" },
};

export function CustomizeDashboardDialog({
  open,
  onOpenChange,
  initialTab = "widgets",
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialTab?: "widgets" | CustomizationSection;
}) {
  const { theme, setTheme, scene, setScene } = useTheme();
  // Cinematic scenes are bought with XP; one you already use is yours.
  const rewards = useRewards();
  const [unlock, setUnlock] = useState<{ id: Exclude<Scene, "custom">; label: string; price: number } | null>(null);
  const [unlocking, setUnlocking] = useState(false);
  const [unlockError, setUnlockError] = useState<string | null>(null);
  const purchasePending = useRef(false);
  const lockedPrice = (id: string) => {
    const price = SCENE_PRICES[id];
    if (price === undefined || rewards.shared || !rewards.enabled || scene === id || rewards.owns(`scene-${id}`)) return undefined;
    return price;
  };
  function pickScene(id: Exclude<Scene, "custom">, label: string) {
    if (purchasePending.current) return;
    setUnlockError(null);
    const price = lockedPrice(id);
    if (price !== undefined && !rewards.ready) return toast("Loading your gem balance…");
    if (price === undefined) { setUnlock(null); return setScene(id); }
    setUnlock({ id, label, price });
  }
  async function unlockScene() {
    if (!unlock || purchasePending.current || rewards.balance < unlock.price) return;
    purchasePending.current = true;
    setUnlocking(true);
    setUnlockError(null);
    try {
      if (await rewards.purchase(`scene-${unlock.id}`, unlock.label)) {
        setScene(unlock.id);
        setUnlock(null);
      } else setUnlockError("Couldn't confirm the unlock. Check your connection and try again.");
    } finally {
      purchasePending.current = false;
      setUnlocking(false);
    }
  }
  // Tiles load as they approach the scroll viewport. Opening the studio
  // must not download every full-size theme in both brightness modes.
  const [widgets, updateWidgets] = useDashboardWidgets();
  const [query, setQuery] = useState("");
  const [display, updateDisplay] = useDisplayPreferences();
  const [section, setSection] = useState<Section>(initialTab === "widgets" ? "today" : initialTab ?? "appearance");
  const { courses } = useCourses();
  const shownWidgets = WIDGET_ROWS.filter((r) => widgets[r.key]).length;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {/* A two-pane studio: a live preview on the left, the controls on the
          right. One fixed size, so switching sections never moves it. */}
      <DialogContent showClose={false} className="material-studio flex h-[min(740px,calc(100dvh-2rem))] max-w-5xl flex-col gap-0 overflow-hidden p-0 md:flex-row">
        <aside className="flex shrink-0 flex-col gap-4 border-b border-border bg-overlay-hover/40 p-4 md:w-[270px] lg:w-[320px] md:border-b-0 md:border-r md:p-5">
          <div>
            <DialogTitle className="text-[20px] font-semibold tracking-tight">Customize Docket</DialogTitle>
            <p className="mt-0.5 text-[13px] text-foreground-muted">Changes show right away and save on this browser.</p>
          </div>
          {/* Grouped by what a change touches, so it's clear before you
              change it: the whole app, or one page. */}
          <nav aria-label="Customization sections" className="pill-host flex gap-1.5 overflow-x-auto [scrollbar-width:none] md:flex-col md:gap-4 md:overflow-visible">
            <SlidingPill watch={section} className="rounded-[12px]" />
            {SECTION_GROUPS.map(group => <div key={group.label} className="contents md:flex md:flex-col md:gap-1">
              <p className="hidden px-3 text-[11px] font-semibold uppercase tracking-[0.06em] text-foreground-subtle md:block">{group.label}</p>
              {group.items.map(item => <button key={item.value} type="button" aria-current={section === item.value ? "page" : undefined} onClick={() => setSection(item.value)} className={cn("nav-row min-w-0 shrink-0 rounded-[12px] px-3 py-2 text-left", section === item.value ? "text-foreground" : "text-foreground-muted hover:text-foreground")}>
                <span className="block whitespace-nowrap text-[13px] font-semibold">{item.label}</span><span className="mt-0.5 hidden text-[11px] text-foreground-muted md:block">{item.hint}</span>
              </button>)}
            </div>)}
          </nav>
          {section === "material" && <div className="flex h-[104px] shrink-0 flex-col md:hidden"><LivePreview compact /></div>}
          <div className="hidden min-h-0 flex-1 md:flex md:flex-col">
            <LivePreview />
          </div>
        </aside>

        <div className="relative flex min-h-0 flex-1 flex-col">
          {/* Inline position: the glass material's own rule would beat "absolute". */}
          <DialogClose style={{ position: "absolute" }} aria-label="Close customization" className="glass-control right-4 top-4 z-10 flex size-8 items-center justify-center rounded-full text-foreground-subtle transition-colors hover:text-foreground">
            <X className="size-3.5" />
          </DialogClose>
          <ContentTransition key={section} id={section} className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-6 pt-5 md:px-7">
            <div className="mb-6 pr-10">
              <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-foreground-subtle">{SECTION_META[section].scope}</p>
              <h2 className="mt-1 text-[20px] font-semibold tracking-tight text-foreground">{SECTION_META[section].label}</h2>
            </div>
            {section === "sidebar" ? <SidebarSettings courses={courses.filter(course => course.isActive && !course.archived)} showRewards={rewards.enabled} /> : section === "appearance" ? (
              <div className="flex flex-col gap-7">
                <Group title="Panel brightness">
                  <SlidingSegment fill value={theme} onChange={setTheme} options={[
                    {value:"light" as const,label:<span className="flex items-center gap-2"><Sun className="size-4" />Light</span>},
                    {value:"dark" as const,label:<span className="flex items-center gap-2"><Moon className="size-4" />Dark</span>},
                  ]} />
                </Group>

                {SCENES.some((s)=>RETIRED_SCENES.has(s.id) && (scene===s.id || rewards.owns(`scene-${s.id}`))) && <Group title="Previous unlocks" hint="Your earlier themes are still yours."><div className="grid grid-cols-2 gap-3">{SCENES.filter((s)=>RETIRED_SCENES.has(s.id) && (scene===s.id || rewards.owns(`scene-${s.id}`))).map(({id,label})=><SceneTile key={id} id={id} label={label} active={scene===id} mode={theme} onPick={()=>setScene(id)} />)}</div></Group>}

                <Group title="Theme collection" hint="Original artwork and familiar landscapes. Select a theme to use it.">
                  <input value={query} onChange={(event) => setQuery(event.target.value)} aria-label="Find a theme" placeholder="Find a theme…" className="glass-field mb-4 h-10 w-full rounded-full px-4 text-[14px] outline-none focus-visible:ring-2 focus-visible:ring-accent" />
                  <div data-tour="scenes" className="flex flex-col gap-5">
                    {SCENE_GROUPS.filter((g) => g.scenes.some((s) => s.label.toLowerCase().includes(query.toLowerCase()))).map((g) => (
                      // Padding keeps the active ring inside the group's paint clip.
                      <div key={g.name} className="scene-group -m-2 p-2">
                        <div className="mb-2 flex items-baseline justify-between gap-2">
                          <p className="text-[12px] font-semibold text-foreground-subtle">{g.name}</p>
                          <p className="text-[11px] text-foreground-subtle">{g.note}</p>
                        </div>
                        <div className="grid grid-cols-2 gap-3">
                          {g.scenes.filter((s) => s.label.toLowerCase().includes(query.toLowerCase())).map(({ id, label }) => (
                            <SceneTile key={id} id={id} label={label} active={scene === id} mode={theme} price={lockedPrice(id)} onPick={() => pickScene(id, label)} />
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </Group>

                  {!SCENE_GROUPS.some((g)=>g.scenes.some((s)=>s.label.toLowerCase().includes(query.toLowerCase()))) && <p className="py-4 text-[13px] text-foreground-muted">No themes match that name. Try another search.</p>}

                <Group title="Make your own" hint="Your photo, or a colour blend.">
                  <CustomMaker />
                </Group>

                <AccentAndMotion />
              </div>
            ) : section === "material" ? (
              <MaterialControls value={display} update={updateDisplay} />
            ) : section === "display" ? (
              <DisplayControls value={display} update={updateDisplay} />
            ) : (
              <div className="flex flex-col gap-7">
                <Group title="Cards beside your week" hint={`${shownWidgets} of ${WIDGET_ROWS.length} showing`}>
                  <div className="flex flex-col gap-2.5">
                    {WIDGET_ROWS.map((row) => {
                      const Icon = WIDGET_ICONS[row.key];
                      const on = widgets[row.key];
                      return (
                        <label
                          key={row.key}
                          className={cn(
                            "flex cursor-pointer items-center gap-3.5 rounded-[18px] px-4 py-3.5 transition-[box-shadow,opacity] duration-300",
                            on ? "glass-control" : "glass-control opacity-70"
                          )}
                        >
                          <Icon className={cn("size-[18px] shrink-0 transition-colors duration-200", on ? "text-accent" : "text-foreground-subtle")} />
                          <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                            <span className="text-[14px] font-semibold text-foreground">{row.label}</span>
                            <span className="text-[13px] text-foreground-muted">{row.description}</span>
                          </span>
                          <Switch checked={on} onCheckedChange={(checked) => updateWidgets({ [row.key]: checked })} />
                        </label>
                      );
                    })}
                  </div>
                </Group>
                <p className="text-[13px] text-foreground-subtle md:hidden">Your week list and the tabs always stay.</p>
              </div>
            )}
          </ContentTransition>
          <footer className="flex shrink-0 flex-col gap-3 border-t border-border px-5 py-3 md:px-7">
            {unlock && <div className="flex flex-wrap items-center justify-between gap-2" role="status" aria-live="polite">
              <div className="min-w-0"><p className="text-[13px] font-semibold">{unlock.label} · {unlock.price} gems</p><p className="text-[12px] text-foreground-muted">{rewards.balance < unlock.price ? `${unlock.price - rewards.balance} more gems needed. Keep making progress.` : `Your balance: ${rewards.balance.toLocaleString()} gems`}</p></div>
              <div className="flex items-center gap-2"><button disabled={unlocking} onClick={()=>{setUnlock(null);setUnlockError(null)}} className="rounded-full px-3 py-2 text-[12px] font-medium text-foreground-muted">Cancel</button><button disabled={unlocking || rewards.balance < unlock.price} onClick={()=>void unlockScene()} className="glass-tint rounded-full px-4 py-2 text-[13px] font-semibold text-accent-foreground disabled:opacity-50">{unlocking ? "Unlocking…" : "Unlock"}</button></div>
            </div>}
            {unlockError && <p role="alert" className="text-[12px] text-danger">{unlockError}</p>}
            <div className="flex items-center justify-between gap-3"><p className="text-[12px] text-foreground-subtle">Saved on this browser</p><button onClick={() => onOpenChange(false)} className="glass-tint rounded-full px-5 py-2 text-[13px] font-semibold text-accent-foreground">Done</button></div>
          </footer>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function Group({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <section>
      <div className="mb-3 flex flex-col gap-1 pr-10 sm:flex-row sm:items-baseline sm:gap-2">
        <h3 className="shrink-0 text-[15px] font-semibold tracking-tight text-foreground">{title}</h3>
        {hint && <span className="text-[12px] text-foreground-subtle">{hint}</span>}
      </div>
      {children}
    </section>
  );
}

/** Accent color (preset swatches + any custom color) and a pause switch
 * for the animated background. */
function AccentAndMotion() {
  const [accent, setAccentState] = useState<string | null>(() => (typeof window === "undefined" ? null : getAccent()));
  const [still, setStillState] = useState(() => (typeof window === "undefined" ? false : getStill()));
  const pick = (hex: string | null) => {
    setAccent(hex);
    setAccentState(hex);
  };
  return (
    <>
      <Group title="Accent color" hint="Buttons, highlights and the selection pill.">
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            onClick={() => pick(null)}
            className={cn(
              "flex h-9 items-center rounded-full px-3.5 text-[13px] font-semibold transition-[box-shadow] duration-200",
              accent === null ? "glass-tint text-accent-foreground" : "glass-control text-foreground-muted hover:text-foreground"
            )}
          >
            Theme default
          </button>
          {ACCENT_SWATCHES.map((hex) => (
            <button
              key={hex}
              onClick={() => pick(hex)}
              aria-label={`Accent ${hex}`}
              className="relative size-9 rounded-full transition-transform duration-200 active:scale-[0.98]"
              style={{
                background: `radial-gradient(circle at 30% 25%, color-mix(in srgb, ${hex} 55%, white), ${hex} 70%)`,
                boxShadow: accent?.toLowerCase() === hex ? "0 0 0 2px var(--background), 0 0 0 3px var(--foreground)" : "inset 0 1px 0 rgba(255,255,255,0.4)",
              }}
            >
              {accent?.toLowerCase() === hex && <Check className="absolute inset-0 m-auto size-4 text-white drop-shadow" strokeWidth={3} />}
            </button>
          ))}
          <label
            className="glass-control relative flex size-9 cursor-pointer items-center justify-center overflow-hidden rounded-full"
            title="Pick any color"
            style={accent && !ACCENT_SWATCHES.includes(accent.toLowerCase()) ? { boxShadow: "0 0 0 2px var(--background), 0 0 0 3px var(--foreground)" } : undefined}
          >
            <span className="size-5 rounded-full" style={{ background: "conic-gradient(red, orange, yellow, lime, cyan, blue, magenta, red)" }} />
            <input type="color" value={accent ?? "#2383e2"} onChange={(e) => pick(e.target.value)} className="absolute inset-0 cursor-pointer opacity-0" />
          </label>
        </div>
      </Group>

      <label className="glass-control flex cursor-pointer items-center justify-between gap-3 rounded-[18px] px-4 py-3.5">
        <span className="flex flex-col gap-0.5">
          <span className="text-[14px] font-semibold text-foreground">Pause background</span>
          <span className="text-[12px] text-foreground-subtle">Keep the scene, but freeze its motion so it&apos;s not distracting.</span>
        </span>
        <Switch
          checked={still}
          onCheckedChange={(v) => {
            setStill(v);
            setStillState(v);
          }}
        />
      </label>
    </>
  );
}

function DisplayControls({ value, update }: { value: import('@/lib/display-prefs').DisplayPreferences; update: (p: Partial<import('@/lib/display-prefs').DisplayPreferences>) => void }) {
  return <div className="flex flex-col gap-7 pr-5">
    <Group title="Space between tasks" hint="Choose how much room each assignment and task gets.">
      <SlidingSegment fill value={value.density} onChange={(density)=>update({density})} options={[{value:'compact',label:'Compact'},{value:'comfortable',label:'Standard'},{value:'spacious',label:'Roomy'}]} />
    </Group>
    <Group title="Corners">
      <SlidingSegment fill value={value.corners} onChange={(corners)=>update({corners})} options={[{value:'rounded',label:'Rounded'},{value:'soft',label:'Soft square'}]} />
    </Group>
    <Group title="Background strength" hint="Turn it down to make your work stand out more.">
      <Slider label="Colour" min={30} max={100} step={5} value={value.background} onChange={(background)=>update({background})} format={(v)=>`${v}%`} />
    </Group>
    <button onClick={()=>update({density:DEFAULT_DISPLAY.density,corners:DEFAULT_DISPLAY.corners,background:DEFAULT_DISPLAY.background})} className="self-start rounded-full border border-border-strong px-4 py-2 text-[13px] font-medium text-foreground-muted transition-colors hover:bg-overlay-hover">Reset display settings</button>
  </div>;
}
