import { Preloaded } from "@/components/preloaded";
import CalendarPage from "./page-client";

export default function Page() {
  return (
    <Preloaded urls={["/api/canvas/events", "/api/events", "/api/ics-calendars", "/api/calendar/hidden"]}>
      <CalendarPage />
    </Preloaded>
  );
}
