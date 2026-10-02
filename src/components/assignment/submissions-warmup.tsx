"use client";

import { useAllSubmissions } from "@/lib/hooks";

/** Loads every assignment's submission and comments in the background, so
 * an assignment window opens with them already in place. */
export function SubmissionsWarmup() {
  useAllSubmissions();
  return null;
}
