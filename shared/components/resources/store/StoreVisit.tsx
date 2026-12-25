"use client";

import { useEffect } from "react";
import { trackEngagement } from "@/shared/lib/analytics/client";
import { STORE_BACK_LABEL, storeOpenLabel, storeSource, storeVisitLabel } from "@/shared/lib/store/analytics";

const DAY_KEY = "altair_store_day_v1";
const CAME_KEY = "altair_store_came_v1";

/** How long the page has to stay on screen before a visit with no touch, scroll or key counts as a person. */
const SIGN_OF_LIFE_MS = 10_000;
const SIGNS = ["pointerdown", "touchstart", "keydown", "scroll", "wheel"] as const;

/**
 * Counts a visit to the store once per tab (where it came from), a return on a later day (only the day is kept, in this
 * browser), and a tool's page being opened. Draws nothing.
 *
 * It waits for a sign of life first: a touch, a scroll, a key, or ten seconds with the page on screen. On 2026-12-25,
 * the hour the store link went into 57 YouTube descriptions, YouTube's link checker opened every one in a real browser.
 * Each load fired these counts, and because a count is "used something", all 29 showed as visitors who stayed. A
 * checker loads the page and leaves, so it never gets this far. Where the visit came from is still read at load.
 */
export function StoreVisit({ tool }: { readonly tool?: string }) {
  useEffect(() => {
    let source: ReturnType<typeof storeSource>;
    try {
      // The page this tab was loaded on. If it isn't this one, they walked here through the site.
      const loaded = performance.getEntriesByType("navigation")[0]?.name;
      const first = loaded ? new URL(loaded).pathname : window.location.pathname;
      const from = first !== window.location.pathname ? first : null;
      source = storeSource({ from, utm: new URLSearchParams(window.location.search).get("utm_source"), referrer: document.referrer, origin: window.location.origin });
    } catch {
      return;
    }

    let done = false;
    let timer: number | undefined;
    let visibleMs = 0;
    let since = document.visibilityState === "visible" ? Date.now() : 0;

    const count = () => {
      if (done) return;
      done = true;
      stop();
      if (tool) trackEngagement("calculator_used", storeOpenLabel(tool));
      try {
        if (window.sessionStorage.getItem(CAME_KEY)) return;
        window.sessionStorage.setItem(CAME_KEY, "1");
        trackEngagement("calculator_used", storeVisitLabel(source));
        const now = new Date();
        const today = `${now.getFullYear()}-${now.getMonth() + 1}-${now.getDate()}`;
        const last = window.localStorage.getItem(DAY_KEY);
        if (last && last !== today) trackEngagement("calculator_used", STORE_BACK_LABEL);
        if (last !== today) window.localStorage.setItem(DAY_KEY, today);
      } catch {
        // Storage blocked: the visit is simply not counted.
      }
    };

    // Only time with the page actually on screen counts toward the ten seconds.
    const arm = () => {
      window.clearTimeout(timer);
      if (document.visibilityState !== "visible") {
        if (since) visibleMs += Date.now() - since;
        since = 0;
        return;
      }
      since = Date.now();
      timer = window.setTimeout(count, Math.max(0, SIGN_OF_LIFE_MS - visibleMs));
    };

    const stop = () => {
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", arm);
      for (const sign of SIGNS) window.removeEventListener(sign, count);
    };

    for (const sign of SIGNS) window.addEventListener(sign, count, { passive: true, once: true });
    document.addEventListener("visibilitychange", arm);
    arm();
    return stop;
  }, [tool]);
  return null;
}
