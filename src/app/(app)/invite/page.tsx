import { redirect } from "next/navigation";

/** Inviting friends lives in Rewards now. Old links land there. */
export default function InvitePage() {
  redirect("/rewards?tab=refer");
}
