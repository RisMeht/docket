import { redirect } from "next/navigation";

/** Friends live in Rewards now (one place, not two). Old links land there. */
export default function FriendsPage() {
  redirect("/rewards?tab=invite");
}
