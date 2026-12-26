"use client";

import { trackEngagement } from "@/shared/lib/analytics/client";
import { type LabAction, labActionLabel } from "@/shared/lib/hvac-lab/analytics";
import { HVAC_LAB_PATH } from "@/shared/lib/site/hvac-lab-path";
import { isLabAppHost, mainSiteOriginFor } from "@/shared/lib/site/lab-app-host";

/**
 * Two small things the Lab's page, its bench and the game's front all use, kept apart from the screens that use them
 * so the web page never loads a screen for them.
 */

/** A link to the Lab that works for anyone: the website's address, never the installed app's own. */
export function labLink(query: Readonly<Record<string, string | number>> = {}): string {
  const host = window.location.host;
  const origin = isLabAppHost(host) ? mainSiteOriginFor(host) : window.location.origin;
  const search = new URLSearchParams(Object.entries(query).map(([k, v]) => [k, String(v)])).toString();
  return `${origin}${HVAC_LAB_PATH}${search ? `?${search}` : ""}`;
}

/** Counts a thing done around the calls (fixed names only). */
export function countAction(action: LabAction, repeat = true) {
  trackEngagement("calculator_used", labActionLabel(action), { repeat });
}
