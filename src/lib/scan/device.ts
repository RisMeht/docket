"use client";
import { useSyncExternalStore } from "react";
import { deviceKind } from "@/lib/ua-kind";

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
/** False on the server and on laptops. */
export function useScanDevice(): boolean {
  return useSyncExternalStore(noSubscribe, read, () => false);
}
