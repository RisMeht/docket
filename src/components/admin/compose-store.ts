"use client";

import { DEFAULT_DESIGN, type Design } from "@/lib/broadcast-design";
import { EMPTY_RULE, type AudienceRule } from "@/lib/audience-rules";
import type { DurationId, TemplateKind } from "@/lib/broadcast-templates";

/* What the composer is holding. Other views (Sent, Templates, Home, a
   student's profile) hand a draft over through here, then open Compose. */

export type ComposeKind = TemplateKind | "message";
export type AudMode = "quick" | "rule" | "picked";
export type StartPreset = "now" | "tonight" | "tomorrow" | "custom";

export type Draft = {
  kind: ComposeKind;
  title: string;
  body: string;
  ctaLabel: string;
  cta: string;
  audMode: AudMode;
  quick: string;
  rule: AudienceRule;
  picked: string[];
  start: StartPreset;
  customStart: string;
  duration: DurationId;
  push: boolean;
  multiplier: number;
  design: Design;
  /** Set when editing something already sent or scheduled. */
  editId?: string;
  editStatus?: string;
};

export const EMPTY_DRAFT: Draft = {
  kind: "note",
  title: "",
  body: "",
  ctaLabel: "",
  cta: "",
  audMode: "quick",
  quick: "all",
  rule: EMPTY_RULE,
  picked: [],
  start: "now",
  customStart: "",
  duration: "3d",
  push: false,
  multiplier: 2,
  design: DEFAULT_DESIGN,
};

let pending: Draft | null = null;
export function handOff(d: Partial<Draft>) {
  pending = { ...EMPTY_DRAFT, ...d, design: { ...DEFAULT_DESIGN, ...(d.design ?? {}) } };
}
export function takeHandOff(): Draft | null {
  const d = pending;
  pending = null;
  return d;
}

/** Turns a stored audience back into the composer's controls. */
export function audienceToDraft(spec: string): Pick<Draft, "audMode" | "quick" | "rule" | "picked"> {
  if (spec.startsWith("users:")) return { audMode: "picked", quick: "all", rule: EMPTY_RULE, picked: spec.slice(6).split(",").filter(Boolean) };
  if (spec.startsWith("rule:")) {
    try {
      return { audMode: "rule", quick: "all", rule: { ...EMPTY_RULE, ...JSON.parse(spec.slice(5)) }, picked: [] };
    } catch {}
  }
  return { audMode: "quick", quick: spec, rule: EMPTY_RULE, picked: [] };
}
