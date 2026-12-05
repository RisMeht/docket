import { NativeTabs } from "expo-router/native-tabs";
import { useStore, isDone } from "../../lib/store";
import { useInbox } from "../../lib/inbox";
import { useTheme } from "../../lib/theme";

/*
 * Five destinations, like the website's phone bar (Today, Calendar, Inbox,
 * Classes) with Assignments promoted to its own tab because it's the core
 * of Docket. You (rewards, themes, connections, settings) opens from the
 * profile button at the top of every tab. The bar is the system's: Liquid
 * Glass on iOS 26, minimising as you scroll.
 */
export default function TabsLayout() {
  const t = useTheme();
  const { assignments } = useStore();
  const missing = assignments.filter((a) => !a.hidden && (a.status === "missing" || a.status === "overdue") && !isDone(a)).length;
  const unread = useInbox().threads.filter((x) => x.workflowState === "unread").length;

  return (
    <NativeTabs tintColor={t.accent} minimizeBehavior="onScrollDown">
      <NativeTabs.Trigger name="today">
        <NativeTabs.Trigger.Icon sf={{ default: "sun.max", selected: "sun.max.fill" }} md="today" />
        <NativeTabs.Trigger.Label>Today</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="assignments">
        <NativeTabs.Trigger.Icon sf={{ default: "checklist", selected: "checklist" }} md="checklist" />
        <NativeTabs.Trigger.Label>Assignments</NativeTabs.Trigger.Label>
        {missing > 0 ? <NativeTabs.Trigger.Badge>{String(missing)}</NativeTabs.Trigger.Badge> : null}
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="calendar">
        <NativeTabs.Trigger.Icon sf={{ default: "calendar", selected: "calendar" }} md="calendar_month" />
        <NativeTabs.Trigger.Label>Calendar</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="classes">
        <NativeTabs.Trigger.Icon sf={{ default: "books.vertical", selected: "books.vertical.fill" }} md="school" />
        <NativeTabs.Trigger.Label>Classes</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="inbox">
        <NativeTabs.Trigger.Icon sf={{ default: "tray", selected: "tray.fill" }} md="inbox" />
        <NativeTabs.Trigger.Label>Inbox</NativeTabs.Trigger.Label>
        {unread > 0 ? <NativeTabs.Trigger.Badge>{String(unread)}</NativeTabs.Trigger.Badge> : null}
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
