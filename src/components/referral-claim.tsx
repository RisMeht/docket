"use client";

import { useEffect } from "react";
import { toast } from "sonner";
import { forgetInviteCode, savedInviteCode } from "@/lib/invite-code";

/** After signing up through an invite link, link the new account to the
 * friend who invited it, once. Covers Google sign-in and anyone whose
 * account was made before the claim could happen at sign-up. */
export function ReferralClaim() {
  useEffect(() => {
    const code = savedInviteCode();
    const hint = document.cookie.split("; ").some((c) => c === "docket_ref_hint=1");
    if (!code && !hint) return;
    fetch("/api/referrals/claim", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(code ? { code } : {}) })
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { ok?: boolean; gems?: number | null } | null) => {
        if (!d) return;
        forgetInviteCode();
        if (d.ok) toast.success(`You joined with a friend's invite. Connect Canvas and use Docket for 3 days, and you both get ${d.gems ?? 300} gems.`, { duration: 8000 });
      })
      .catch(() => {});
  }, []);
  return null;
}
