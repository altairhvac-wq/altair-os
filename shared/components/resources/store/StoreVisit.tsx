"use client";

import { useEffect } from "react";
import { trackEngagement } from "@/shared/lib/analytics/client";
import { STORE_BACK_LABEL, storeOpenLabel, storeSource, storeVisitLabel } from "@/shared/lib/store/analytics";

const DAY_KEY = "altair_store_day_v1";
const CAME_KEY = "altair_store_came_v1";

/**
 * Counts a visit to the store once per tab (where it came from), a return on a later day (only the day is kept, in this
 * browser), and a tool's page being opened. Draws nothing.
 */
export function StoreVisit({ tool }: { readonly tool?: string }) {
  useEffect(() => {
    if (tool) trackEngagement("calculator_used", storeOpenLabel(tool));
    try {
      if (window.sessionStorage.getItem(CAME_KEY)) return;
      window.sessionStorage.setItem(CAME_KEY, "1");
      // The page this tab was loaded on. If it isn't this one, they walked here through the site.
      const loaded = performance.getEntriesByType("navigation")[0]?.name;
      const first = loaded ? new URL(loaded).pathname : window.location.pathname;
      const from = first !== window.location.pathname ? first : null;
      trackEngagement(
        "calculator_used",
        storeVisitLabel(storeSource({ from, utm: new URLSearchParams(window.location.search).get("utm_source"), referrer: document.referrer, origin: window.location.origin })),
      );
      const now = new Date();
      const today = `${now.getFullYear()}-${now.getMonth() + 1}-${now.getDate()}`;
      const last = window.localStorage.getItem(DAY_KEY);
      if (last && last !== today) trackEngagement("calculator_used", STORE_BACK_LABEL);
      if (last !== today) window.localStorage.setItem(DAY_KEY, today);
    } catch {
      // Storage blocked: the visit is simply not counted.
    }
  }, [tool]);
  return null;
}
