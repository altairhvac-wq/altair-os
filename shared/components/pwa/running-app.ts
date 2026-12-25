import { LAB_APP_LAUNCH_LABEL } from "@/shared/lib/hvac-lab/analytics";
import { HVAC_LAB_PATH } from "@/shared/lib/site/hvac-lab-path";
import { isStandaloneDisplayMode } from "./pwa-utils";

/**
 * Which of Altair's two installed apps this window is. Kept apart from install-app-store.ts on purpose: that file
 * takes over the browser's install offer, which only public pages should do, while this one is read on every page
 * (the root layout counts app openings, and the Lab marks its steps when it runs as the app).
 */
export type AltairApp = "software" | "lab";

const RUNNING_KEY = "altair_running_app";
/**
 * Which installed app this window is, or null in an ordinary browser tab. An app window always opens on its own start
 * address, so the first page it shows says which app it is; that answer is kept for the life of the window.
 */
export function runningApp(): AltairApp | null {
  if (typeof window === "undefined" || !isStandaloneDisplayMode()) return null;
  try {
    const kept = window.sessionStorage.getItem(RUNNING_KEY);
    if (kept === "lab" || kept === "software") return kept;
    const now: AltairApp = window.location.pathname.startsWith(HVAC_LAB_PATH) ? "lab" : "software";
    window.sessionStorage.setItem(RUNNING_KEY, now);
    return now;
  } catch {
    return window.location.pathname.startsWith(HVAC_LAB_PATH) ? "lab" : "software";
  }
}

/** The count sent once each time an app window opens. The Lab's lands on the HVAC Lab tab at Platform > Analytics. */
export const appOpenLabel = (app: AltairApp): string => (app === "lab" ? LAB_APP_LAUNCH_LABEL : "app-open-software");
