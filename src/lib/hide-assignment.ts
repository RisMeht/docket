import { toast } from "sonner";

/**
 * Hides or unhides an assignment and says so, with an Undo. Hidden only
 * means "not on Today": it still shows in its class, the calendar and
 * Missing, and the Hidden page (More, Hidden) lists them all.
 */
export function setAssignmentHidden(id: string, name: string, hidden: boolean, update: (id: string, patch: { hidden: boolean }) => unknown) {
  void update(id, { hidden });
  const short = name.length > 40 ? `${name.slice(0, 38)}…` : name;
  toast.success(hidden ? `Hid “${short}” from Today` : `“${short}” is back on Today`, {
    description: hidden ? "It's still in its class. Unhide it there or under More, Hidden." : undefined,
    action: { label: "Undo", onClick: () => void update(id, { hidden: !hidden }) },
  });
}
