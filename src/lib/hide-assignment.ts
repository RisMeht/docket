import { toast } from "sonner";

/**
 * Hides or unhides an assignment and says so, with an Undo. A hidden
 * assignment leaves every list, the calendar, counts and reminders; it
 * lives on the Hidden page (More, Hidden) until it's brought back.
 */
export function setAssignmentHidden(id: string, name: string, hidden: boolean, update: (id: string, patch: { hidden: boolean }) => unknown) {
  void update(id, { hidden });
  const short = name.length > 40 ? `${name.slice(0, 38)}…` : name;
  toast.success(hidden ? `Hid “${short}”` : `“${short}” is back`, {
    description: hidden ? "Find it under More, Hidden." : undefined,
    action: { label: "Undo", onClick: () => void update(id, { hidden: !hidden }) },
  });
}
