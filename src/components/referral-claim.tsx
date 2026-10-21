"use client";

import { useEffect } from "react";
import { toast } from "sonner";

/** After signing up through an invite link, link the new account to the
 * friend who invited it (once; the server clears the cookie either way). */
export function ReferralClaim() {
  useEffect(() => {
    if (!document.cookie.split("; ").some((c) => c === "docket_ref_hint=1")) return;
    fetch("/api/referrals/claim", { method: "POST" })
      .then((r) => r.json())
      .then((d: { ok?: boolean }) => {
        if (d.ok) toast.success("You joined with a friend's invite. Connect Canvas and use Docket for 3 days, and you both get 300 gems.", { duration: 8000 });
      })
      .catch(() => {});
  }, []);
  return null;
}
