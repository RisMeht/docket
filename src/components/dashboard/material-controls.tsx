"use client";

import { useState, type CSSProperties } from "react";
import { Check, ChevronDown } from "@/components/icons";
import { cn } from "@/lib/utils";
import { useTheme } from "@/components/theme-provider";
import { sceneAsset } from "@/lib/theme-scenes";
import { SlidingSegment } from "@/components/ui/sliding-segment";
import { DEFAULT_MATERIAL, MATERIAL_PRESETS, type DisplayPreferences } from "@/lib/display-settings";

const TINTS = [
  { value: "neutral", label: "Neutral", color: "#a2aab0" },
  { value: "warm", label: "Warm", color: "#bda987" },
  { value: "cool", label: "Cool", color: "#8baec4" },
  { value: "accent", label: "Accent", color: "var(--accent)" },
];

function RangeSetting({ label, description, value, min = 0, max = 100, onChange, format = (v) => `${v}%`, disabled = false }: { label: string; description?: string; value: number; min?: number; max?: number; onChange: (value: number) => void; format?: (value: number) => string; disabled?: boolean }) {
  return <label className="studio-setting">
    <span className="flex items-baseline justify-between gap-4">
      <span className="text-[13px] font-medium text-foreground">{label}</span>
      <output className="shrink-0 text-[12px] tabular-nums text-foreground-muted">{format(value)}</output>
    </span>
    <input className="studio-range docket-range" type="range" disabled={disabled} min={min} max={max} step={1} value={value} aria-label={label} aria-valuetext={format(value)} onChange={(event) => onChange(Number(event.target.value))} style={{ "--fill": `${((value - min) / (max - min)) * 100}%` } as CSSProperties} />
    {description && <span className="-mt-1 text-[12px] leading-relaxed text-foreground-subtle">{description}</span>}
  </label>;
}

const matchesPreset = (value: DisplayPreferences) => MATERIAL_PRESETS.some((preset) => Object.entries(preset.settings).every(([key, setting]) => value[key as keyof DisplayPreferences] === setting));

export function MaterialControls({ value, update }: { value: DisplayPreferences; update: (patch: Partial<DisplayPreferences>) => void }) {
  // Each finish is previewed over your own wallpaper.
  const { scene, theme, customTheme } = useTheme();
  const picture = scene === "custom" ? (customTheme && !customTheme.css ? `url(${customTheme.image})` : customTheme?.css) : scene === "classic" ? undefined : `url(${sceneAsset(scene, theme)})`;
  const isCustomTint = /^#[0-9a-f]{6}$/i.test(value.glassTint);
  const [fineTune, setFineTune] = useState(() => !matchesPreset(value));
  const activePreset = MATERIAL_PRESETS.find((preset) => Object.entries(preset.settings).every(([key, setting]) => value[key as keyof DisplayPreferences] === setting));
  return <div className="flex flex-col gap-7">
    <div>
      <div className="mb-4 flex items-start justify-between gap-3 pr-8">
        <p className="max-w-sm text-[13px] leading-relaxed text-foreground-muted">Pick a finish. Each one balances how much of your background shows through with how easy text is to read.</p>
        <span className="shrink-0 rounded-full bg-overlay-hover px-2.5 py-1 text-[11px] font-medium text-foreground-muted">{activePreset?.label ?? "Custom"}</span>
      </div>
      <div className="grid grid-cols-2 gap-2.5" role="group" aria-label="Glass presets">
        {MATERIAL_PRESETS.map((preset) => <button key={preset.id} type="button" aria-pressed={activePreset?.id === preset.id} onClick={() => update(preset.settings)} className="studio-preset min-w-0 rounded-[16px] p-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent">
          <span aria-hidden className="relative mb-3 flex h-[66px] items-center justify-center overflow-hidden rounded-[10px] bg-cover bg-center" style={{ backgroundColor: "var(--background)", backgroundImage: picture }}>
            <span className="relative flex w-[78%] flex-col gap-1.5 rounded-[9px] px-3 py-2.5" style={{ background: `rgb(var(--material-ground) / ${preset.settings.glassOpacity / 100})`, backdropFilter: `blur(${Math.min(8, preset.settings.glassBlur)}px)`, boxShadow: `inset 0 1px 0 rgb(255 255 255 / ${preset.settings.glassReflections / 100}), 0 5px 12px -6px rgb(25 35 40 / ${preset.settings.glassDepth / 100})` }}>
              <span className="text-[11px] font-semibold text-foreground">Today</span><span className="h-1 w-[70%] rounded-full bg-[#62726b]/25" />
            </span>
          </span>
          <span className="flex items-center justify-between gap-2 text-[13px] font-semibold">{preset.label}{activePreset?.id === preset.id && <Check className="size-3.5 shrink-0 text-accent" />}</span>
          <span className="mt-1 block text-[12px] leading-snug text-foreground-muted">{preset.description}</span>
        </button>)}
      </div>
    </div>
    {/* Presets cover most people; the individual controls are one step away. */}
    <button type="button" aria-expanded={fineTune} onClick={() => setFineTune(open => !open)} className="hover-surface -mx-2 flex items-center justify-between rounded-[12px] border-t border-border px-2 pb-1 pt-4 text-left">
      <span><span className="block text-[14px] font-semibold">Fine-tune</span><span className="mt-0.5 block text-[12px] text-foreground-muted">Transparency, blur, reflections, depth and tint</span></span>
      <ChevronDown className={cn("size-4 shrink-0 text-foreground-muted transition-transform duration-200", fineTune && "rotate-180")} />
    </button>
    <div className={cn("-mt-4 grid transition-[grid-template-rows,opacity] duration-300 ease-[cubic-bezier(0.32,0.72,0,1)]", fineTune ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0")} inert={!fineTune}>
      <div className="flex min-h-0 flex-col gap-7 overflow-hidden pt-4">
    <section className="flex flex-col gap-5 border-t border-border pt-5">
      <div><h4 className="text-[14px] font-semibold">Material</h4><p className="mt-1 text-[12px] leading-relaxed text-foreground-muted">Floating controls feel lighter. Reading panels keep a little more substance.</p></div>
      <SlidingSegment fill size="sm" value={value.panels} onChange={(panels) => update({ panels })} options={[{ value: "glass", label: "Liquid glass" }, { value: "frosted", label: "Frosted" }]} />
      <RangeSetting label="Transparency" disabled={value.panels === "frosted"} description={value.panels === "frosted" ? "Choose Liquid glass above to see more of your background." : "More transparency lets your background show through."} min={2} max={45} value={100 - value.glassOpacity} onChange={(transparency) => update({ glassOpacity: 100 - transparency })} />
      <RangeSetting label="Blur" disabled={value.panels === "frosted"} description="Softens what sits behind floating panels." max={28} value={value.glassBlur} onChange={(glassBlur) => update({ glassBlur })} format={(v) => v === 0 ? "None" : `${v}px`} />
    </section>
    <section className="flex flex-col gap-5 border-t border-border pt-5">
      <div><h4 className="text-[14px] font-semibold">Light & depth</h4><p className="mt-1 text-[12px] text-foreground-muted">Refine the edges and the space beneath each panel.</p></div>
      <RangeSetting label="Reflections" value={value.glassReflections} onChange={(glassReflections) => update({ glassReflections })} />
      <RangeSetting label="Shadow depth" value={value.glassDepth} onChange={(glassDepth) => update({ glassDepth })} />
    </section>
    <section className="flex flex-col gap-4 border-t border-border pt-5">
      <h4 className="text-[14px] font-semibold">Glass tint</h4>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Glass tint">
        {TINTS.map((tint) => <button key={tint.value} aria-pressed={value.glassTint === tint.value} onClick={() => update({ glassTint: tint.value })} className="studio-preset flex items-center gap-2 rounded-full px-3 py-2 text-[12px] font-medium"><span className="size-3 rounded-full" style={{ background: tint.color }} />{tint.label}</button>)}
        <label className="studio-preset relative flex cursor-pointer items-center gap-2 overflow-hidden rounded-full px-3 py-2 text-[12px] font-medium" style={isCustomTint ? { borderColor: "var(--accent)" } : undefined}>
          <span className="size-3 rounded-full" style={{ background: isCustomTint ? value.glassTint : "#a89db7" }} />Custom
          <input className="absolute inset-0 size-full cursor-pointer opacity-0" aria-label="Custom glass tint" type="color" value={isCustomTint ? value.glassTint : "#a89db7"} onChange={(event) => update({ glassTint: event.target.value })} />
        </label>
      </div>
      <RangeSetting label="Tint strength" max={18} value={value.glassTintStrength} onChange={(glassTintStrength) => update({ glassTintStrength })} />
    </section>
      </div>
    </div>
    <button type="button" onClick={() => update(DEFAULT_MATERIAL)} className="self-start rounded-full border border-border-strong px-4 py-2 text-[13px] font-medium text-foreground-muted transition-colors hover:bg-overlay-hover">Reset glass settings</button>
  </div>;
}
