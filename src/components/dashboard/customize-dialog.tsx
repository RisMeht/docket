"use client";

import { memo, useRef, useState, type ReactNode } from "react";
import { DialogClose } from "@radix-ui/react-dialog";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { toast } from "sonner";
import { Check, ChevronDown, ImagePlus, Loader2, RefreshCw, X } from "@/components/icons";
import { SidebarSettings } from "@/components/app-shell/sidebar-editor";
import { MaterialControls } from "@/components/dashboard/material-controls";
import { ContentTransition } from "@/components/motion/content-transition";
import { useTheme, type Appearance, type Scene } from "@/components/theme-provider";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { Switch } from "@/components/ui/switch";
import { ACCENT_SWATCHES, getAccent, getStill, setAccent, setStill } from "@/lib/appearance-prefs";
import { useDashboardWidgets } from "@/lib/dashboard-widgets";
import { DEFAULT_DISPLAY, useDisplayPreferences, type DisplayPreferences } from "@/lib/display-prefs";
import { extractThemeFromImage } from "@/lib/image-theme";
import { MOTION, CALM_EASE, SPRING } from "@/lib/motion";
import { EARLIER_THEMES, SEASONAL_THEMES, THEMES, THEME_GROUPS, seasonalThemesVisible } from "@/lib/theme-catalog";
import { sceneAsset } from "@/lib/theme-scenes";
import { useRewards } from "@/lib/use-rewards";
import { useCourses, useMe } from "@/lib/hooks";
import { Style } from "@/components/rewards/style";
import "@/styles/rewards.css";
import { useChristmas } from "@/lib/use-christmas";
import { cn } from "@/lib/utils";

/*
 * Customize: a side panel (a bottom sheet on phones) with nothing dimmed
 * behind it, so every change lands on the real page as it's made. Four
 * places, in the order people reach for them: Theme (brightness, wallpaper,
 * accent), Effects (glow, check-off effect and sound, when Rewards are on),
 * Glass, Layout (Today's cards, spacing, corners) and Sidebar. Everything
 * about how Docket looks is here, free or bought with gems; Rewards' Style
 * is only about you (avatar, profile, companion).
 */

export type CustomizationSection = "appearance" | "effects" | "material" | "today" | "sidebar" | "display";
type Tab = "theme" | "effects" | "glass" | "layout" | "sidebar";
const TAB_FOR: Record<CustomizationSection | "widgets", Tab> = { appearance: "theme", effects: "effects", material: "glass", display: "layout", today: "layout", widgets: "layout", sidebar: "sidebar" };
const TABS: { value: Tab; label: string }[] = [
  { value: "theme", label: "Theme" },
  { value: "effects", label: "Effects" },
  { value: "glass", label: "Glass" },
  { value: "layout", label: "Layout" },
  { value: "sidebar", label: "Sidebar" },
];

export function CustomizeDashboardDialog({
  open,
  onOpenChange,
  initialTab = "appearance",
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialTab?: "widgets" | CustomizationSection;
}) {
  const [tab, setTab] = useState<Tab>(TAB_FOR[initialTab] ?? "theme");
  const [display, updateDisplay] = useDisplayPreferences();
  const { courses } = useCourses();
  const rewards = useRewards();
  const effects = rewards.enabled && !rewards.shared;
  const shownTab: Tab = tab === "effects" && !effects ? "theme" : tab;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent variant="panel" showClose={false} className="flex flex-col gap-0 p-0">
        <header className="shrink-0 px-5 pb-4 pt-5">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <DialogTitle className="t-title2">Customize</DialogTitle>
              <DialogDescription className="t-footnote mt-0.5">Changes show on the page as you make them.</DialogDescription>
            </div>
            <DialogClose aria-label="Close Customize" className="glass-control lg-hit flex size-8 shrink-0 items-center justify-center rounded-full text-foreground-subtle transition-colors hover:text-foreground">
              <X className="size-3.5" />
            </DialogClose>
          </div>
          <SegmentedControl fill label="Customize sections" className="mt-4" value={shownTab} onChange={setTab} options={effects ? TABS : TABS.filter((t) => t.value !== "effects")} />
        </header>

        <ContentTransition key={shownTab} id={shownTab} className="min-h-0 flex-1 overflow-y-auto overscroll-contain border-t border-[var(--lg-hairline)] px-5 pb-8 pt-5">
          {shownTab === "theme" && <ThemeTab />}
          {shownTab === "effects" && <EffectsTab rewards={rewards} />}
          {shownTab === "glass" && <GlassTab value={display} update={updateDisplay} />}
          {shownTab === "layout" && <LayoutTab value={display} update={updateDisplay} />}
          {shownTab === "sidebar" && <SidebarSettings courses={courses.filter((course) => course.isActive && !course.archived)} showRewards={rewards.enabled} />}
        </ContentTransition>

        <footer className="flex shrink-0 items-center justify-between gap-3 border-t border-[var(--lg-hairline)] px-5 py-3">
          <p className="t-footnote">Saved to your account</p>
          <button type="button" onClick={() => onOpenChange(false)} className="glass-tint rounded-full px-5 py-2 text-[13px] font-semibold text-accent-foreground">
            Done
          </button>
        </footer>
      </DialogContent>
    </Dialog>
  );
}

/* ─── Effects ───────────────────────────────────────────────────────── */

/** Glow, check-off effect and sound: the Style shelf, without its preview,
 * since the page behind this panel shows every change for real. */
function EffectsTab({ rewards }: { rewards: ReturnType<typeof useRewards> }) {
  const { data: me } = useMe();
  const name = me?.user?.name ?? "";
  const initials = (name || "?").split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join("");
  if (!rewards.progress || !rewards.state) return <div className="h-64 animate-pulse rounded-[20px] bg-overlay-hover" />;
  return (
    <div className="rw-root @container/rw">
      <Style r={rewards} name={name} initials={initials} section="collection" onSection={() => {}} embedded />
    </div>
  );
}

/* ─── Shared pieces ─────────────────────────────────────────────────── */

function Section({ title, hint, action, children }: { title: string; hint?: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-3">
      <div className="flex items-baseline justify-between gap-3">
        <div className="min-w-0">
          <h3 className="t-headline">{title}</h3>
          {hint && <p className="t-footnote mt-0.5">{hint}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

function Slider({ label, min, max, step, value, onChange, format }: { label: string; min: number; max: number; step: number; value: number; onChange: (v: number) => void; format: (v: number) => string }) {
  return (
    <label className="flex items-center gap-3">
      <span className="w-[84px] shrink-0 text-[13px] font-medium text-foreground">{label}</span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        aria-label={label}
        aria-valuetext={format(value)}
        onChange={(e) => onChange(Number(e.target.value))}
        className="docket-range h-1.5 min-w-0 flex-1 cursor-pointer"
        style={{ ["--fill" as string]: `${((value - min) / (max - min)) * 100}%` }}
      />
      <span className="t-num w-11 shrink-0 text-right text-[12px] text-foreground-muted">{format(value)}</span>
    </label>
  );
}

/** The small round check on a selected picture. */
function SelectedMark({ on }: { on: boolean }) {
  const reduced = useReducedMotion();
  return (
    <AnimatePresence initial={false}>
      {on && (
        <motion.span
          key="on"
          aria-hidden
          initial={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.5 }}
          animate={{ opacity: 1, scale: 1, transition: SPRING.snappy }}
          exit={{ opacity: 0, scale: 0.6, transition: { duration: MOTION.exit / 1000 } }}
          className="customize-check absolute right-1.5 top-1.5 flex size-[20px] items-center justify-center rounded-full"
        >
          <Check className="size-3" strokeWidth={3.2} />
        </motion.span>
      )}
    </AnimatePresence>
  );
}

/* ─── Theme ─────────────────────────────────────────────────────────── */

export function ThemeTab() {
  const { theme, scene: chosen, setScene } = useTheme();
  const rewards = useRewards();
  const xmas = useChristmas();
  // In Christmas mode Christmas Eve shows over whatever is picked, so it
  // reads as the current wallpaper, and picking another one turns it off.
  const scene: Scene = xmas.scene ? "village" : chosen;
  const pick = (id: Exclude<Scene, "custom">) => {
    if (id === "village" && xmas.on) return xmas.setScene(true);
    if (xmas.scene) xmas.setScene(false);
    setScene(id);
  };
  const [earlierOpen, setEarlierOpen] = useState(() => EARLIER_THEMES.some((t) => t.id === scene));
  // Bought before the collection changed: still theirs.
  const earlier = EARLIER_THEMES.filter((t) => scene === t.id || rewards.owns(`scene-${t.id}`));
  const seasonal = xmas.season || seasonalThemesVisible() || scene === "village" ? SEASONAL_THEMES : [];
  const current = THEMES.find((t) => t.id === scene);

  return (
    <div className="flex flex-col gap-8">
      <AppearancePicker />

      <Section title="Wallpaper" hint={xmas.scene ? "Christmas Eve is up for the holidays. Pick any wallpaper to switch." : current ? `${current.name}. ${current.blurb}.` : scene === "custom" ? "Your own photo." : scene === "classic" ? "Plain, no picture." : undefined}>
        <div data-tour="scenes" className="flex flex-col gap-6">
          {THEME_GROUPS.map((group) => (
            <div key={group.name} className="flex flex-col gap-2.5">
              <p className="t-caption flex items-baseline gap-1.5">
                <span className="font-semibold text-foreground-muted">{group.name}</span>
                <span>{group.note}</span>
              </p>
              <div className="grid grid-cols-3 gap-x-2.5 gap-y-3">
                {THEMES.filter((t) => t.group === group.name).map((t) => (
                  <WallpaperTile key={t.id} id={t.id} label={t.name} active={scene === t.id} mode={theme} onPick={() => pick(t.id)} />
                ))}
              </div>
            </div>
          ))}

          <div className="flex flex-col gap-2.5">
            <p className="t-caption flex items-baseline gap-1.5">
              <span className="font-semibold text-foreground-muted">Yours</span>
              <span>Plain, or a photo of your own</span>
            </p>
            <div className="grid grid-cols-3 gap-x-2.5 gap-y-3">
              <WallpaperTile id="classic" label="Plain" active={scene === "classic"} mode={theme} onPick={() => pick("classic")} />
              <PhotoTile onUse={() => xmas.scene && xmas.setScene(false)} />
              {seasonal.map((t) => (
                <WallpaperTile key={t.id} id={t.id} label={t.name} active={scene === t.id} mode={theme} onPick={() => pick(t.id)} />
              ))}
            </div>
            <PhotoSettings />
          </div>

          {earlier.length > 0 && (
            <div className="flex flex-col gap-2.5">
              <button type="button" aria-expanded={earlierOpen} onClick={() => setEarlierOpen((v) => !v)} className="t-caption -mx-1 flex items-center gap-1.5 self-start rounded-full px-1 py-0.5 hover:text-foreground">
                <span className="font-semibold text-foreground-muted">Earlier themes</span>
                <span>{earlier.length} you unlocked</span>
                <ChevronDown className={cn("size-3 transition-transform duration-200", earlierOpen && "rotate-180")} />
              </button>
              <div className={cn("grid transition-[grid-template-rows,opacity] duration-300 ease-[cubic-bezier(0.23,1,0.32,1)]", earlierOpen ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0")} inert={!earlierOpen}>
                <div className="min-h-0 overflow-hidden">
                  <div className="grid grid-cols-3 gap-x-2.5 gap-y-3 p-0.5">
                    {earlier.map((t) => (
                      <WallpaperTile key={t.id} id={t.id} label={t.name} active={scene === t.id} mode={theme} onPick={() => pick(t.id)} />
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </Section>

      <AccentPicker />
      <BackgroundSettings />
    </div>
  );
}

/** Light, Dark or Auto, each drawn as a small window over your wallpaper. */
function AppearancePicker() {
  const { appearance, setAppearance, scene, customTheme } = useTheme();
  const picture = (mode: "light" | "dark") =>
    scene === "custom" && customTheme && !customTheme.css ? `url(${customTheme.image})` : scene === "classic" || scene === "custom" ? undefined : `url(${sceneAsset(scene, mode)})`;
  const options: { value: Appearance; label: string }[] = [
    { value: "light", label: "Light" },
    { value: "dark", label: "Dark" },
    { value: "auto", label: "Auto" },
  ];
  return (
    <Section title="Appearance" hint={appearance === "auto" ? "Follows your device, light by day and dark at night." : undefined}>
      <div className="grid grid-cols-3 gap-2.5" role="radiogroup" aria-label="Appearance">
        {options.map((o) => {
          const on = appearance === o.value;
          return (
            <button key={o.value} type="button" role="radio" aria-checked={on} onClick={() => setAppearance(o.value)} className="customize-pick group flex flex-col items-center gap-2 text-center">
              <span className={cn("customize-frame relative block aspect-[4/3] w-full overflow-hidden rounded-[14px]", on && "is-on")}>
                {(o.value === "light" || o.value === "auto") && <AppearancePreview mode="light" picture={picture("light")} />}
                {(o.value === "dark" || o.value === "auto") && <AppearancePreview mode="dark" picture={picture("dark")} half={o.value === "auto"} />}
                <SelectedMark on={on} />
              </span>
              <span className={cn("text-[12px] font-medium", on ? "text-foreground" : "text-foreground-muted")}>{o.label}</span>
            </button>
          );
        })}
      </div>
    </Section>
  );
}

function AppearancePreview({ mode, picture, half }: { mode: "light" | "dark"; picture?: string; half?: boolean }) {
  const dark = mode === "dark";
  return (
    <span
      aria-hidden
      className="absolute inset-0 block bg-cover bg-center"
      style={{
        backgroundImage: picture,
        backgroundColor: dark ? "#16161a" : "#eef0f3",
        clipPath: half ? "polygon(62% 0, 100% 0, 100% 100%, 38% 100%)" : undefined,
      }}
    >
      <span className="absolute inset-y-[14%] left-[10%] w-[22%] rounded-[6px]" style={{ background: dark ? "rgb(30 30 36 / .72)" : "rgb(255 255 255 / .72)", boxShadow: dark ? "inset 0 0 0 .5px rgb(255 255 255 / .12)" : "inset 0 0 0 .5px rgb(255 255 255 / .9), 0 2px 6px -3px rgb(0 0 0 / .2)" }} />
      <span className="absolute left-[38%] right-[10%] top-[14%] flex flex-col gap-[5px] rounded-[6px] p-[7%]" style={{ background: dark ? "rgb(30 30 36 / .72)" : "rgb(255 255 255 / .72)", boxShadow: dark ? "inset 0 0 0 .5px rgb(255 255 255 / .12)" : "inset 0 0 0 .5px rgb(255 255 255 / .9), 0 2px 6px -3px rgb(0 0 0 / .2)" }}>
        <span className="h-[4px] w-[70%] rounded-full" style={{ background: dark ? "rgb(255 255 255 / .75)" : "rgb(0 0 0 / .6)" }} />
        <span className="h-[3px] w-[45%] rounded-full" style={{ background: dark ? "rgb(255 255 255 / .3)" : "rgb(0 0 0 / .2)" }} />
        <span className="mt-[3px] h-[6px] w-[34%] rounded-full bg-accent" />
      </span>
    </span>
  );
}

/** A wallpaper: its picture, and its name underneath. */
const WallpaperTile = memo(function WallpaperTile({ id, label, active, mode, onPick }: { id: Exclude<Scene, "custom">; label: string; active: boolean; mode: "light" | "dark"; onPick: () => void }) {
  return (
    <button type="button" onClick={onPick} aria-pressed={active} aria-label={label} className="customize-pick group flex min-w-0 flex-col gap-1.5 text-left">
      <span className={cn("customize-frame relative block aspect-[16/10] w-full overflow-hidden rounded-[12px]", active && "is-on")}>
        {id === "classic" ? (
          <span aria-hidden className="absolute inset-0 block" style={{ background: mode === "dark" ? "#121212" : "#eff1f4" }} />
        ) : (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={sceneAsset(id, mode)} alt="" draggable={false} loading="lazy" decoding="async" className="customize-picture absolute inset-0 size-full object-cover" />
        )}
        <SelectedMark on={active} />
      </span>
      <span className={cn("truncate px-0.5 text-[12px] font-medium transition-colors duration-200", active ? "text-foreground" : "text-foreground-muted")}>{label}</span>
    </button>
  );
});

/** Your own photo as the wallpaper. */
function PhotoTile({ onUse }: { onUse: () => void }) {
  const { scene, customTheme, setCustomTheme, setScene } = useTheme();
  const [reading, setReading] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const photo = customTheme && !customTheme.css ? customTheme : null;
  const active = scene === "custom" && !!customTheme;

  async function handleFile(file: File | undefined) {
    if (!file) return;
    if (!file.type.startsWith("image/")) return void toast.error("That isn't a picture. Try a JPG, PNG or HEIC.");
    setReading(true);
    try {
      setCustomTheme(await extractThemeFromImage(file));
      onUse();
    } catch {
      toast.error("Couldn't read that picture. Try a different one.");
    } finally {
      setReading(false);
    }
  }

  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <button
        type="button"
        aria-pressed={active}
        aria-label={photo ? (active ? "Change your photo" : "Use your photo") : "Choose a photo"}
        onClick={() => {
          if (photo && !active) {
            onUse();
            setScene("custom");
          } else input.current?.click();
        }}
        className="customize-pick group block w-full text-left"
      >
        <span className={cn("customize-frame relative flex aspect-[16/10] w-full items-center justify-center overflow-hidden rounded-[12px]", active && "is-on", !photo && "customize-empty")}>
          {photo && <span aria-hidden className="customize-picture absolute inset-0 bg-cover bg-center" style={{ backgroundImage: `url(${photo.image})` }} />}
          <span className={cn("relative flex size-7 items-center justify-center rounded-full", photo ? "bg-black/35 text-white backdrop-blur-sm" : "text-foreground-muted")}>
            {reading ? <Loader2 className="size-4 animate-spin" /> : photo ? <RefreshCw className="size-3.5" /> : <ImagePlus className="size-[18px]" />}
          </span>
          <SelectedMark on={active} />
        </span>
      </button>
      <input ref={input} type="file" accept="image/*" className="hidden" onChange={(e) => handleFile(e.target.files?.[0])} />
      <span className={cn("truncate px-0.5 text-[12px] font-medium", active ? "text-foreground" : "text-foreground-muted")}>{reading ? "Reading…" : photo ? "Your photo" : "Add a photo"}</span>
    </div>
  );
}

/** Softness, brightness and panel brightness for your own photo. */
function PhotoSettings() {
  const { scene, customTheme, setCustomTheme } = useTheme();
  const show = scene === "custom" && !!customTheme && !customTheme.css;
  return (
    <AnimatePresence initial={false}>
      {show && customTheme && (
        <motion.div key="photo" initial={{ "--lg-fade": 0, height: 0 }} animate={{ "--lg-fade": 1, height: "auto" }} exit={{ "--lg-fade": 0, height: 0 }} transition={{ duration: MOTION.content / 1000, ease: CALM_EASE }} className="lg-fade overflow-hidden">
          <div className="glass mt-1 flex flex-col gap-3.5 rounded-[16px] px-4 py-3.5">
            <Slider label="Softness" min={0} max={16} step={1} value={customTheme.blur ?? 3} onChange={(v) => setCustomTheme({ ...customTheme, blur: v })} format={(v) => (v === 0 ? "Sharp" : `${v}px`)} />
            <Slider label="Brightness" min={0.4} max={1.1} step={0.05} value={customTheme.dim ?? (customTheme.isDark ? 0.75 : 0.95)} onChange={(v) => setCustomTheme({ ...customTheme, dim: v })} format={(v) => `${Math.round(v * 100)}%`} />
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/** The accent: the wallpaper's own colour, or one you choose. */
function AccentPicker() {
  const [accent, setAccentState] = useState<string | null>(() => (typeof window === "undefined" ? null : getAccent()));
  const pick = (hex: string | null) => {
    setAccent(hex);
    setAccentState(hex);
  };
  const custom = !!accent && !ACCENT_SWATCHES.includes(accent.toLowerCase());
  return (
    <Section title="Accent" hint="Buttons, selection and highlights.">
      <div className="flex flex-wrap items-center gap-2" role="radiogroup" aria-label="Accent colour">
        <button
          type="button"
          role="radio"
          aria-checked={accent === null}
          onClick={() => pick(null)}
          className={cn("customize-swatch-pill flex h-8 items-center gap-2 rounded-full pl-1.5 pr-3 text-[12px] font-medium", accent === null ? "is-on text-foreground" : "text-foreground-muted")}
        >
          <span aria-hidden className="customize-wallpaper-dot size-5 rounded-full" />
          Wallpaper
        </button>
        {ACCENT_SWATCHES.map((hex) => (
          <button key={hex} type="button" role="radio" aria-checked={accent?.toLowerCase() === hex} aria-label={`Accent ${hex}`} onClick={() => pick(hex)} className={cn("customize-swatch size-8 rounded-full", accent?.toLowerCase() === hex && "is-on")} style={{ ["--swatch" as string]: hex }} />
        ))}
        <label className={cn("customize-swatch relative size-8 cursor-pointer overflow-hidden rounded-full", custom && "is-on")} title="Any colour" style={{ ["--swatch" as string]: custom ? accent! : "transparent" }}>
          {!custom && <span aria-hidden className="absolute inset-[3px] rounded-full" style={{ background: "conic-gradient(from 180deg, #ff5f57, #febc2e, #28c840, #31b0ff, #a970ff, #ff5fa2, #ff5f57)" }} />}
          <input type="color" aria-label="Pick any accent colour" value={accent ?? "#5856d6"} onChange={(e) => pick(e.target.value)} className="absolute inset-0 cursor-pointer opacity-0" />
        </label>
      </div>
    </Section>
  );
}

/** How strongly the wallpaper shows, and whether it moves. */
function BackgroundSettings() {
  const [display, update] = useDisplayPreferences();
  const [still, setStillState] = useState(() => (typeof window === "undefined" ? false : getStill()));
  return (
    <Section title="Background">
      <div className="glass flex flex-col rounded-[16px]">
        <div className="px-4 py-3.5">
          <Slider label="Strength" min={30} max={100} step={5} value={display.background} onChange={(background) => update({ background })} format={(v) => `${v}%`} />
        </div>
        <label className="flex cursor-pointer items-center justify-between gap-3 border-t border-[var(--lg-hairline)] px-4 py-3">
          <span className="flex min-w-0 flex-col">
            <span className="text-[13px] font-medium text-foreground">Gentle motion</span>
            <span className="t-footnote">The wallpaper drifts very slowly.</span>
          </span>
          <Switch
            checked={!still}
            onCheckedChange={(moving) => {
              setStill(!moving);
              setStillState(!moving);
            }}
          />
        </label>
      </div>
    </Section>
  );
}

/* ─── Glass ─────────────────────────────────────────────────────────── */

function GlassTab({ value, update }: { value: DisplayPreferences; update: (p: Partial<DisplayPreferences>) => void }) {
  return <MaterialControls value={value} update={update} />;
}

/* ─── Layout ────────────────────────────────────────────────────────── */

const WIDGET_ROWS: { key: "missingAlerts" | "starred" | "stats" | "progress" | "companion"; label: string; description: string }[] = [
  { key: "companion", label: "Companion", description: "Your companion beside What's next, with its perk and gems" },
  { key: "progress", label: "Progress", description: "Level, streak and daily quests" },
  { key: "stats", label: "Quick stats", description: "Due today, missing and done this week" },
  { key: "missingAlerts", label: "Missing work", description: "A note when something is overdue" },
  { key: "starred", label: "Starred", description: "Your starred assignments and tasks" },
];

function LayoutTab({ value, update }: { value: DisplayPreferences; update: (p: Partial<DisplayPreferences>) => void }) {
  const [widgets, updateWidgets] = useDashboardWidgets();
  const shown = WIDGET_ROWS.filter((r) => widgets[r.key]).length;
  const density = [
    { value: "compact" as const, label: "Compact", gap: 2, h: 13 },
    { value: "comfortable" as const, label: "Standard", gap: 4, h: 15 },
    { value: "spacious" as const, label: "Roomy", gap: 7, h: 16 },
  ];
  return (
    <div className="flex flex-col gap-8">
      <Section title="On Today" hint={`${shown} of ${WIDGET_ROWS.length} cards showing. Your week always stays.`}>
        <div className="glass flex flex-col rounded-[16px]">
          {WIDGET_ROWS.map((row, i) => (
            <label key={row.key} className={cn("flex cursor-pointer items-center gap-3 px-4 py-3", i > 0 && "border-t border-[var(--lg-hairline)]")}>
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="text-[13px] font-medium text-foreground">{row.label}</span>
                <span className="t-footnote">{row.description}</span>
              </span>
              <Switch checked={widgets[row.key]} onCheckedChange={(checked) => updateWidgets({ [row.key]: checked })} />
            </label>
          ))}
        </div>
      </Section>

      <Section title="Spacing" hint="How much room each assignment gets.">
        <div className="grid grid-cols-3 gap-2.5">
          {density.map((d) => (
            <PictureChoice key={d.value} on={value.density === d.value} label={d.label} onPick={() => update({ density: d.value })}>
              <MiniRows gap={d.gap} h={d.h} radius={value.corners === "soft" ? 4 : 7} />
            </PictureChoice>
          ))}
        </div>
      </Section>

      <Section title="Corners" hint="The shape of cards and rows.">
        <div className="grid grid-cols-2 gap-2.5">
          {([{ value: "rounded", label: "Rounded", r: 16 }, { value: "soft", label: "Soft square", r: 6 }] as const).map((c) => (
            <PictureChoice key={c.value} on={value.corners === c.value} label={c.label} onPick={() => update({ corners: c.value })}>
              <span className="mx-auto h-10 w-[72%] border-2 border-accent/55 bg-accent-soft" style={{ borderRadius: c.r }} />
            </PictureChoice>
          ))}
        </div>
      </Section>

      <button type="button" onClick={() => update({ density: DEFAULT_DISPLAY.density, corners: DEFAULT_DISPLAY.corners })} className="self-start rounded-full px-3 py-2 text-[13px] font-medium text-foreground-muted transition-colors hover:bg-overlay-hover">
        Reset spacing and corners
      </button>
    </div>
  );
}

/** A choice drawn as a small picture of what it does. */
function PictureChoice({ on, label, onPick, children }: { on: boolean; label: string; onPick: () => void; children: ReactNode }) {
  return (
    <button type="button" onClick={onPick} aria-pressed={on} className="customize-pick group flex flex-col items-center gap-2">
      <span className={cn("customize-frame customize-well relative flex h-[72px] w-full flex-col justify-center overflow-hidden rounded-[14px] px-3", on && "is-on")}>{children}</span>
      <span className={cn("text-[12px] font-medium", on ? "text-foreground" : "text-foreground-muted")}>{label}</span>
    </button>
  );
}

function MiniRows({ gap, h, radius }: { gap: number; h: number; radius: number }) {
  return (
    <span className="flex flex-col" style={{ gap }}>
      {[0.9, 0.7, 0.8].map((w, i) => (
        <span key={i} className="flex items-center gap-1.5 bg-[var(--lg-fill-platter)] px-1.5" style={{ height: h, borderRadius: radius }}>
          <span className="size-1.5 shrink-0 rounded-full bg-accent" />
          <span className="h-1 rounded-full bg-foreground/25" style={{ width: `${w * 100}%` }} />
        </span>
      ))}
    </span>
  );
}
