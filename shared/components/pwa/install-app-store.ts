"use client";

import { useSyncExternalStore } from "react";
import { trackEngagement } from "@/shared/lib/analytics/client";
import { type BeforeInstallPromptEvent, isAndroidDevice, isIosDevice, isStandaloneDisplayMode } from "./pwa-utils";

/**
 * One place that knows whether this browser can install Altair as an app right now.
 *
 * Chrome and Edge (Windows, Mac, Chromebook, Android) hand the page an "install" event once, soon after it loads. It
 * is kept here so any Install button on the page can use it, whenever it is pressed. Safari and Firefox never send
 * one: there the answer is "manual" and the button leads to the steps at /app.
 *
 * Only public pages import this, so the signed-in app keeps the browser's own install behavior.
 */
export type InstallState = "ready" | "manual" | "installed";

let offer: BeforeInstallPromptEvent | null = null;
let installed = false;
const watchers = new Set<() => void>();
const tell = () => watchers.forEach((watcher) => watcher());

if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    offer = event as BeforeInstallPromptEvent;
    tell();
  });
  window.addEventListener("appinstalled", () => {
    offer = null;
    installed = true;
    trackEngagement("calculator_used", "install-app-done");
    tell();
  });
}

const subscribe = (watcher: () => void) => {
  watchers.add(watcher);
  return () => void watchers.delete(watcher);
};
const read = (): InstallState => (installed || isStandaloneDisplayMode() ? "installed" : offer ? "ready" : "manual");

/** "ready": one press installs it. "manual": this browser needs the steps. "installed": already running as the app. */
export function useInstallState(): InstallState {
  return useSyncExternalStore(subscribe, read, () => "manual");
}

/** Shows the browser's own install box. Resolves true when the visitor said yes. Call only when the state is "ready". */
export async function installApp(place: string): Promise<boolean> {
  const event = offer;
  if (!event) return false;
  trackEngagement("calculator_used", `install-app-${place}`.slice(0, 64), { repeat: true });
  try {
    await event.prompt();
    const { outcome } = await event.userChoice;
    // The browser lets each offer be used once.
    offer = null;
    tell();
    return outcome === "accepted";
  } catch {
    return false;
  }
}

export type InstallDevice = "windows" | "mac" | "iphone" | "android" | "other";

/** Which set of steps to show first. Read after the page has loaded, never on the server. */
export function installDevice(): InstallDevice {
  if (typeof navigator === "undefined") return "other";
  if (isIosDevice()) return "iphone";
  if (isAndroidDevice()) return "android";
  const ua = navigator.userAgent;
  if (/Windows|CrOS/.test(ua)) return "windows";
  if (/Macintosh|Mac OS X/.test(ua)) return "mac";
  return "other";
}

/** Firefox on a computer cannot install a website as an app at all. */
export const isDesktopFirefox = (): boolean => typeof navigator !== "undefined" && /Firefox\//.test(navigator.userAgent) && !isAndroidDevice() && !isIosDevice();
