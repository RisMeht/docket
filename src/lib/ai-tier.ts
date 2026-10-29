/** Asks that deserve the stronger model: making something to study with,
 * explaining, or anything long. */
export function studyTier(text: string): "fast" | "deep" {
  const t = text.toLowerCase();
  if (t.length > 260) return "deep";
  return /\b(study (plan|guide|schedule)|practice (questions?|problems?|test|quiz)|quiz me|flash ?cards?|review (sheet|questions)|mock (test|exam)|explain|teach me|walk me through|step[- ]by[- ]step|outline|essay|thesis|feedback on|help me (study|understand|prepare|prep|review)|prepare for|prep for|study for|make (me )?(a |some )?(plan|questions|quiz))\b/.test(t) ? "deep" : "fast";
}
