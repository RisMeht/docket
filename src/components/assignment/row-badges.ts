"use client";

import { createContext, useContext } from "react";

/** Small notes on assignment rows, by assignment id ("Graded 9/10", "New
 * comment"), until the assignment is opened. Today provides them from what's
 * new from teachers; other lists show none. */
export const RowBadges = createContext<ReadonlyMap<string, string>>(new Map());
export const useRowBadge = (id: string) => useContext(RowBadges).get(id);
