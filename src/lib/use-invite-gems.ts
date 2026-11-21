"use client";

import useSWR from "swr";
import { REFERRAL_GEMS } from "@/lib/referral-tiers";

type InviteGems = { base: number; multiplier: number; gems: number; endsAt: string | null };
const get = (url: string) => fetch(url).then((r) => (r.ok ? (r.json() as Promise<InviteGems>) : Promise.reject(new Error(String(r.status)))));

/** Gems each side gets for an invite right now (campaigns included). */
export function useInviteGems(): InviteGems {
  const { data } = useSWR<InviteGems>("/api/referrals/gems", get, { revalidateOnFocus: false, dedupingInterval: 60_000 });
  return data ?? { base: REFERRAL_GEMS, multiplier: 1, gems: REFERRAL_GEMS, endsAt: null };
}
