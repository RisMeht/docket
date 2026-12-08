"use client";

import { createContext, useContext, type ReactNode } from "react";

/** Whether this account still has to accept the Terms. Onboarding folds
 * that into its Welcome step (one line under Get started) instead of the
 * Terms window, so setup has no extra step. */
const Ctx = createContext(false);

export function SetupTermsProvider({ needsTerms, children }: { needsTerms: boolean; children: ReactNode }) {
  return <Ctx.Provider value={needsTerms}>{children}</Ctx.Provider>;
}

export function useSetupNeedsTerms() {
  return useContext(Ctx);
}
