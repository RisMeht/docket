"use client";

import { useState } from "react";

/**
 * Keeps showing the last non-null value after it goes null. For dialogs
 * driven by `open={!!item}`: without it the content vanishes the instant
 * the item is cleared, and the dialog animates out as an empty sliver.
 */
export function useLastDefined<T>(value: T | null | undefined): T | null | undefined {
  const [last, setLast] = useState(value);
  if (value != null && value !== last) setLast(value);
  return value ?? last;
}
