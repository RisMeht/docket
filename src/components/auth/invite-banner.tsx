"use client";

import { Gift } from "@/components/icons";

import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { parseInviteCode, saveInviteCode } from "@/lib/invite-code";
import { useInviteGems } from "@/lib/use-invite-gems";

/** On sign-up: "Maya invited you. You both get 300 gems" (or more in a campaign). Reads the code
 * from ?ref= (set by docketplanner.me/r/CODE). */
export function InviteBanner() {
  const inviteGems = useInviteGems().gems;
  const [name, setName] = useState<string | null>(null);
  useEffect(() => {
    const code = parseInviteCode(new URLSearchParams(window.location.search).get("ref") ?? "");
    if (!code) return;
    // Kept on this device so the invite still counts after Google sign-in.
    saveInviteCode(code);
    let dead = false;
    fetch(`/api/referrals/lookup?code=${encodeURIComponent(code)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { name?: string | null } | null) => !dead && d?.name && setName(d.name))
      .catch(() => {});
    return () => {
      dead = true;
    };
  }, []);
  if (!name) return null;
  return (
    <motion.div
      initial={{ opacity: 0, y: -6, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      className="mb-5 flex items-center gap-3 rounded-[18px] bg-[#1d5fb8] p-3.5 text-white"
    >
      <Gift className="size-7 shrink-0" />
      <span className="min-w-0">
        <span className="block text-[15px] font-semibold">{name} invited you to Docket</span>
        <span className="block text-[13px] text-white/90">Join, connect Canvas and use it for 3 days. You both get {inviteGems} gems.</span>
      </span>
    </motion.div>
  );
}
