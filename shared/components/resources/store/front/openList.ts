"use client";

import type { MouseEvent } from "react";
import { rememberStoreJob } from "@/shared/hooks/useOwnedTools";
import { trackEngagement } from "@/shared/lib/analytics/client";
import { storeJobLabel } from "@/shared/lib/store/analytics";

/** Where the short list for a kind of work is shown. */
export const PICKS_ID = "picks";

export const listHref = (job: string): string => `/tools?for=${job}#${PICKS_ID}`;

export function showPicks(): void {
  const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  document.getElementById(PICKS_ID)?.scrollIntoView({ block: "start", behavior: calm ? "auto" : "smooth" });
}

/**
 * Open one of the short lists on this page. The links are real addresses (/tools?for=electrical), so they work shared,
 * in a new tab and with no script; a plain tap changes the list in place. The address is written first, because the
 * list reads it (useStoreJob).
 */
export function openList(job: string, event?: MouseEvent): void {
  if (event && (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey)) return;
  event?.preventDefault();
  const url = new URL(window.location.href);
  url.searchParams.set("for", job);
  url.hash = "";
  window.history.replaceState(window.history.state, "", url);
  rememberStoreJob(job);
  trackEngagement("calculator_used", storeJobLabel(job));
  showPicks();
}
