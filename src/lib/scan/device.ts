"use client";
import { useSyncExternalStore } from "react";
import { deviceKind } from "@/lib/ua-kind";
import { useBootEnv } from "@/components/boot-provider";

/*
 * Scanning homework is for devices with a good back camera: phones and
 * tablets. Laptops (Mac, Windows, Linux, Chromebooks) only have a webcam
 * facing you, so Scan isn't offered there (Dec 11); students upload files.
 */
export function scanDevice(ua: string, touchPoints: number): boolean {
  const kind = deviceKind(ua, touchPoints);
  return kind === "iphone" || kind === "ipad" || kind === "android";
}

const noSubscribe = () => () => {};
const read = () => scanDevice(navigator.userAgent, navigator.maxTouchPoints || 0);
/** False on laptops. On the server, a phone user agent counts (BootEnv), so
 * Scan buttons are in the first paint on phones instead of appearing after
 * and pushing the page down; an iPad (which looks like a Mac) still gets
 * them right after. */
export function useScanDevice(): boolean {
  const phone = useBootEnv().phone;
  return useSyncExternalStore(noSubscribe, read, () => phone);
}
