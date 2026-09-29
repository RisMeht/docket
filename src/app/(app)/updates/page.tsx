import { redirect } from "next/navigation";

/** Announcements now live in the unified Inbox. */
export default function UpdatesPage() {
  redirect("/inbox");
}
