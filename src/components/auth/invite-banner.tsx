"use client";

import { useEffect, useState } from "react";
import { motion } from "framer-motion";

/** On sign-up: "Maya invited you. You both get 300 gems." Reads the code
 * from ?ref= (set by docketplanner.me/r/CODE). */
export function InviteBanner() {
  const [name, setName] = useState<string | null>(null);
  useEffect(() => {
    const code = new URLSearchParams(window.location.search).get("ref");
    if (!code) return;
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
      className="mb-5 flex items-center gap-3 rounded-[18px] p-3.5 text-white shadow-[0_14px_30px_-16px_rgba(124,58,237,0.9)]"
      style={{ background: "linear-gradient(120deg, #7c3aed, #db2777 60%, #f59e0b)" }}
    >
      <span className="text-[28px]" aria-hidden>
        🎁
      </span>
      <span className="min-w-0">
        <span className="block text-[14.5px] font-semibold">{name} invited you to Docket</span>
        <span className="block text-[12.5px] text-white/90">Join, connect Canvas and use it for 3 days. You both get 300 gems.</span>
      </span>
    </motion.div>
  );
}
