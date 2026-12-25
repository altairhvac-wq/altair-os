"use client";

import { useSyncExternalStore } from "react";
import { trackEngagement } from "@/shared/lib/analytics/client";
import { HVAC_LAB_APP_PATH, HVAC_LAB_MANIFEST_PATH } from "@/shared/lib/site/hvac-lab-path";
import type { InstallDevice } from "@/shared/lib/site/install-steps";
import { LAB_APP_INSTALLED_LABEL, LAB_APP_PREFIX } from "@/shared/lib/hvac-lab/analytics";
import { type BeforeInstallPromptEvent, isAndroidDevice, isIosDevice } from "./pwa-utils";
import { type AltairApp, runningApp } from "./running-app";

export type { AltairApp };

/**
 * One place that knows which of Altair's two apps this browser can install right now.
 *
 * ============ TWO APPS (owner, 2026-12-25) ============
 * "We need to have two different types of install. One for the business software and one for the HVAC Lab."
 *   - "software": Altair Operating System. The site's own manifest (app/manifest.ts). Opens on the dashboard.
 *   - "lab": the HVAC Lab. Its own manifest (app/hvac-lab.webmanifest/route.ts), name and gold icon. Opens on the Lab.
 * A page offers exactly one of them: the one whose manifest it links. Lab pages link the Lab's; every other page
 * links the software's. So a button for the Lab can install in place only on a Lab page; anywhere else it leads to
 * the Lab's own install page.
 *
 * Chrome and Edge (Windows, Mac, Chromebook, Android) hand the page an "install" event once, soon after it loads. It
 * is kept here so any Install button can use it whenever it is pressed. Safari and Firefox never send one: there the
 * answer is "manual" and the button leads to the steps.
 *
 * Only public pages import the buttons, so the signed-in app keeps the browser's own install behavior.
 */
export type InstallState = "ready" | "manual" | "installed";

export const APP_PAGES: Readonly<Record<AltairApp, string>> = { software: "/app", lab: HVAC_LAB_APP_PATH };

/** Which app this page offers: read from the manifest it links. */
export function pageApp(): AltairApp {
  if (typeof document === "undefined") return "software";
  const href = document.querySelector('link[rel="manifest"]')?.getAttribute("href") ?? "";
  return href.includes(HVAC_LAB_MANIFEST_PATH) ? "lab" : "software";
}

/** The names the counts go by at Platform > Analytics. The Lab's start with "lab-app-", so they land on the HVAC Lab tab. */
const LABELS: Readonly<Record<AltairApp, { readonly press: (place: string) => string; readonly done: string }>> = {
  lab: { press: (place) => `${LAB_APP_PREFIX}press-${place}`, done: LAB_APP_INSTALLED_LABEL },
  software: { press: (place) => `install-software-${place}`, done: "install-software-done" },
};

let offer: BeforeInstallPromptEvent | null = null;
let justInstalled: AltairApp | null = null;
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
    justInstalled = pageApp();
    trackEngagement("calculator_used", LABELS[justInstalled].done);
    tell();
  });
}

const subscribe = (watcher: () => void) => {
  watchers.add(watcher);
  return () => void watchers.delete(watcher);
};
const read = (app: AltairApp): InstallState => (justInstalled === app || runningApp() === app ? "installed" : offer && pageApp() === app ? "ready" : "manual");
const READERS: Readonly<Record<AltairApp, () => InstallState>> = { software: () => read("software"), lab: () => read("lab") };
const onServer = (): InstallState => "manual";

/** For one app. "ready": one press installs it here. "manual": this page or browser needs the steps. "installed": this window is that app. */
export function useInstallState(app: AltairApp): InstallState {
  return useSyncExternalStore(subscribe, READERS[app], onServer);
}

/** Shows the browser's own install box. Resolves true when the visitor said yes. Call only when that app's state is "ready". */
export async function installApp(app: AltairApp, place: string): Promise<boolean> {
  const event = offer;
  if (!event || pageApp() !== app) return false;
  trackEngagement("calculator_used", LABELS[app].press(place).slice(0, 64), { repeat: true });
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
