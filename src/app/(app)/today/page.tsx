import { preloadPage } from "@/lib/app-preload";
import { SwrFallback } from "@/components/swr-fallback";
import TodayPage from "./today-client";

/* Today renders with its data: the app layout already read the shell's
 * data (account, assignments, classes, tasks, rewards, plan, inbox); this
 * adds Today's own (group work), so the HTML is the finished page. */
export default async function Today() {
  const fallback = await preloadPage(["/api/shared?work=1"]);
  return (
    <SwrFallback fallback={fallback}>
      <TodayPage />
    </SwrFallback>
  );
}
