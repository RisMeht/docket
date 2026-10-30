/**
 * The Mac and iPhone apps (native/ in this repo) load Docket in a web view
 * and add `window.DocketNative` before any of Docket's scripts run. They
 * also mark `<html data-native="mac|ios">` and count as installed.
 */
export interface DocketNative {
  platform: "mac" | "ios";
  version: string;
  /** Opens the school's Canvas in an app window that makes Docket's key
   * once the student signs in, then calls `window.__docketNativeCanvas`. */
  connectCanvas: (host: string) => void;
}

declare global {
  interface Window {
    DocketNative?: DocketNative;
    /** Set while a page can take a Canvas key from the app. Returns true
     * when it did. */
    __docketNativeCanvas?: (params: Record<string, string>) => boolean;
    /** Lets the app's menus move between pages without a reload. */
    __docketNavigate?: (path: string) => void;
  }
}

export function nativeApp(): DocketNative | null {
  if (typeof window === "undefined") return null;
  return window.DocketNative ?? null;
}
