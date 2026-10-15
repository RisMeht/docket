import { describe, expect, it } from "vitest";
import { DEFAULT_NOTIFY, inQuietHours, notifyPrefsFromJson } from "./notify-prefs";

describe("notify prefs", () => {
  it("defaults to everything on, quiet hours off", () => {
    expect(notifyPrefsFromJson(null)).toEqual(DEFAULT_NOTIFY);
    expect(notifyPrefsFromJson("not json")).toEqual(DEFAULT_NOTIFY);
  });
  it("reads saved switches and ignores junk", () => {
    const p = notifyPrefsFromJson(JSON.stringify({ canvasReadOnly: true, notify: { grades: false, messages: "no", quietStart: 22, quietEnd: 7 } }));
    expect(p.grades).toBe(false);
    expect(p.messages).toBe(true);
    expect([p.quietStart, p.quietEnd]).toEqual([22, 7]);
  });
  it("needs both quiet hours to count", () => {
    expect(notifyPrefsFromJson(JSON.stringify({ notify: { quietStart: 22 } })).quietStart).toBeNull();
  });
  it("handles quiet hours that wrap midnight", () => {
    const p = { ...DEFAULT_NOTIFY, quietStart: 22, quietEnd: 7 };
    const at = (h: number) => new Date(Date.UTC(2026, 0, 15, h, 30));
    expect(inQuietHours(p, at(23), "UTC")).toBe(true);
    expect(inQuietHours(p, at(3), "UTC")).toBe(true);
    expect(inQuietHours(p, at(12), "UTC")).toBe(false);
    expect(inQuietHours({ ...DEFAULT_NOTIFY }, at(3), "UTC")).toBe(false);
  });
});
