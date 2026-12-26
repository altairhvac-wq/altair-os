"use client";

import { useSyncExternalStore } from "react";
import { HVAC_LAB_APP_PATH } from "@/shared/lib/site/hvac-lab-path";
import { isLabAppHost, labAppOriginFor } from "@/shared/lib/site/lab-app-host";

/**
 * Where "get the Lab app" leads from the page the visitor is on (see shared/lib/site/lab-app-host.ts for why the Lab
 * app has its own address).
 *
 *   - On the Lab app's own address: its install page is right here, and a button may install in place.
 *   - On the main site: the install page is on the Lab app's address, so it is an ordinary link to another site.
 *   - On a preview deployment, which has no Lab address: everything stays in one place, as it was.
 *
 * The server always sends the plain path. It works on every host, because the request boundary forwards it. After the
 * page loads, the link is pointed straight at the Lab app's address to save that hop.
 */
export type LabInstallPlace = { readonly href: string; readonly here: boolean };

const ON_SERVER: LabInstallPlace = { href: HVAC_LAB_APP_PATH, here: false };
/** The same mark the analytics client keeps for a browser that is not counted (shared/lib/analytics/client.ts). */
const OPT_OUT_KEY = "altair_analytics_optout";

let known: LabInstallPlace | null = null;

function read(): LabInstallPlace {
  if (known) return known;
  const host = window.location.host;
  if (isLabAppHost(host)) return (known = { href: HVAC_LAB_APP_PATH, here: true });
  const origin = labAppOriginFor(host);
  if (!origin) return (known = { href: HVAC_LAB_APP_PATH, here: true });
  // The owner's own browsers are kept out of the visit counts on this address. The Lab app's address has its own
  // storage, so that choice is carried across in the link; otherwise the owner would be counted as a visitor there.
  let optedOut = false;
  try {
    optedOut = window.localStorage.getItem(OPT_OUT_KEY) === "1";
  } catch {
    optedOut = false;
  }
  return (known = { href: `${origin}${HVAC_LAB_APP_PATH}${optedOut ? "?altair_analytics=off" : ""}`, here: false });
}

const noWatch = () => () => {};

export function useLabInstallPlace(): LabInstallPlace {
  return useSyncExternalStore(noWatch, read, () => ON_SERVER);
}
