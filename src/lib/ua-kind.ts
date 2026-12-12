/*
 * The kind of device and browser, from a user agent, for the connect funnel
 * (which way works where). Coarse on purpose: no versions, no model names.
 */
export type DeviceKind = "chromebook" | "iphone" | "ipad" | "android" | "mac" | "windows" | "linux" | "other";
export type BrowserKind = "chrome" | "edge" | "safari" | "firefox" | "samsung" | "other";

export function deviceKind(ua: string, touchPoints = 0): DeviceKind {
  if (/CrOS/.test(ua)) return "chromebook";
  if (/iPhone|iPod/.test(ua)) return "iphone";
  if (/iPad/.test(ua) || (/Macintosh/.test(ua) && touchPoints > 1)) return "ipad";
  if (/Android/.test(ua)) return "android";
  if (/Macintosh|Mac OS X/.test(ua)) return "mac";
  if (/Windows/.test(ua)) return "windows";
  if (/Linux/.test(ua)) return "linux";
  return "other";
}

export function browserKind(ua: string): BrowserKind {
  if (/Edg\//.test(ua)) return "edge";
  if (/SamsungBrowser\//.test(ua)) return "samsung";
  if (/Firefox\/|FxiOS\//.test(ua)) return "firefox";
  if (/Chrome\/|CriOS\/|CrOS/.test(ua)) return "chrome";
  if (/Safari\//.test(ua)) return "safari";
  return "other";
}
