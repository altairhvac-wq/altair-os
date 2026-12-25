"use client";

import { useEffect } from "react";
import { trackEngagement } from "@/shared/lib/analytics/client";
import { isStandaloneDisplayMode } from "./pwa-utils";

const APP_OPEN_KEY = "altair_app_open_counted";

export function PwaServiceWorkerRegistration() {
  // Each time the installed app is opened, count it once ("app-open"), so app use can be read apart from browser
  // use at Platform > Analytics. The manifest's start address marks the visit's sender as "app" as well; this count
  // also catches an app opened while a browser visit was still going.
  useEffect(() => {
    if (!isStandaloneDisplayMode()) return;
    try {
      if (window.sessionStorage.getItem(APP_OPEN_KEY)) return;
      window.sessionStorage.setItem(APP_OPEN_KEY, "1");
    } catch {
      // No storage: count it anyway; the tracker sends one per page view at most.
    }
    trackEngagement("calculator_used", "app-open");
  }, []);

  useEffect(() => {
    if (!("serviceWorker" in navigator)) {
      return;
    }
    // An embedded calculator inside another website has no use for the app's offline shell.
    if (window.self !== window.top) {
      return;
    }

    navigator.serviceWorker.register("/sw.js").catch(() => {
      // Install instructions still work if registration fails.
    });
  }, []);

  return null;
}
