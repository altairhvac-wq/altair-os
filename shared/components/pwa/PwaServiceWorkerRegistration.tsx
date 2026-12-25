"use client";

import { useEffect } from "react";
import { trackEngagement } from "@/shared/lib/analytics/client";
import { appOpenLabel, runningApp } from "./running-app";

const APP_OPEN_KEY = "altair_app_open_counted";

export function PwaServiceWorkerRegistration() {
  // Each time one of the two installed apps is opened, count it once (the Lab app as "lab-app-launch", the business
  // software's as "app-open-software"), so app use can be read apart from browser use at Platform > Analytics. Each
  // manifest's start address marks the visit's sender as well ("lab-app", "software-app"); this count also catches an
  // app opened while a browser visit was still going.
  useEffect(() => {
    const app = runningApp();
    if (!app) return;
    try {
      if (window.sessionStorage.getItem(APP_OPEN_KEY)) return;
      window.sessionStorage.setItem(APP_OPEN_KEY, "1");
    } catch {
      // No storage: count it anyway; the tracker sends one per page view at most.
    }
    trackEngagement("calculator_used", appOpenLabel(app));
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
