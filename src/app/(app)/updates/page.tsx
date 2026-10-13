import { redirect } from "next/navigation";

/** What's new lives in Settings now. */
export default function UpdatesPage() {
  redirect("/settings?tab=whatsnew");
}
