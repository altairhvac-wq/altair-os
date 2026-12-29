"use client";

import { Instrument_Serif } from "next/font/google";
import { type ReactNode, useEffect, useState, useSyncExternalStore } from "react";
import { runningApp } from "@/shared/components/pwa/running-app";
import { cleanRoomKey, isRoomKey } from "@/shared/lib/hvac-lab/room";
import styles from "./LabApp.module.css";

/**
 * The first thing an installed Lab app window shows, and how the page knows it is the app. Kept small and apart from
 * the app's front (LabAppShell.tsx) because the Lab's web page loads this for every visitor, and the front only for
 * someone who is in the app.
 */

const display = Instrument_Serif({ weight: "400", subsets: ["latin"], display: "swap" });

// ------------------------------------------------------------------ is this the app?
const PREVIEW_KEY = "altair_lab_app_preview";
/** The screen the front should open on, when the web page sent the player to one (their card, a room). */
const START_KEY = "altair_lab_app_start";
const listeners = new Set<() => void>();
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => void listeners.delete(l);
};
const changed = () => {
  for (const l of listeners) l();
};
/**
 * The installed Lab app, or a browser tab asked to preview it: /hvac-lab?view=app turns the preview on for that tab
 * (so the app's front can be looked at without installing anything) and ?view=web turns it back off.
 */
function inLabApp(): boolean {
  if (runningApp() === "lab") return true;
  try {
    const query = new URLSearchParams(window.location.search);
    const view = query.get("view");
    // A link into someone's room opens the game's front too: that is where the room is.
    if (view === "app" || isRoomKey(cleanRoomKey(query.get("join") ?? ""))) window.sessionStorage.setItem(PREVIEW_KEY, "1");
    else if (view === "web") window.sessionStorage.removeItem(PREVIEW_KEY);
    return window.sessionStorage.getItem(PREVIEW_KEY) === "1";
  } catch {
    return false;
  }
}
export const useInLabApp = (): boolean => useSyncExternalStore(subscribe, inLabApp, () => false);

export type FrontStart = "board" | "player" | "room";
/**
 * Opens the game's front in this browser tab, from the Lab's web page (2026-12-26: the player's card and playing a call
 * together were only in the installed app). It stays open for the tab until the player goes back to the website.
 */
export function openGameFront(start: FrontStart = "board") {
  try {
    window.sessionStorage.setItem(PREVIEW_KEY, "1");
    window.sessionStorage.setItem(START_KEY, start);
  } catch {
    return; // no storage: the page stays the page
  }
  changed();
}
/** Back to the website, from a browser tab. (The installed app has no website to go back to.) */
export function closeGameFront() {
  try {
    window.sessionStorage.removeItem(PREVIEW_KEY);
    window.sessionStorage.removeItem(START_KEY);
    // A link that opened the front (a room's, or ?view=app) would open it again: the address goes back to the page's.
    const url = new URL(window.location.href);
    url.searchParams.delete("view");
    url.searchParams.delete("join");
    window.history.replaceState(window.history.state, "", `${url.pathname}${url.search}`);
  } catch {
    // Nothing to put back.
  }
  changed();
}
/** The screen the web page asked for, once. */
export function takeFrontStart(): FrontStart | null {
  try {
    const s = window.sessionStorage.getItem(START_KEY);
    window.sessionStorage.removeItem(START_KEY);
    return s === "board" || s === "player" || s === "room" ? s : null;
  } catch {
    return null;
  }
}

// ------------------------------------------------------------------ the title scene
/** The title screen's picture and name. Drawn by the page's cover first, then by the app's front, in the same place. */
export function TitleArt({ heading = false, children }: { readonly heading?: boolean; readonly children?: ReactNode }) {
  const Name = heading ? "h1" : "p";
  return (
    <>
      <div className={styles.scene} aria-hidden="true">
        <div className={styles.flame} />
        <div className={styles.shade} />
        <div className={styles.glow} />
      </div>
      <div className="relative flex h-full flex-col items-center overflow-y-auto px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-[clamp(2rem,9vh,5.5rem)] text-center">
        <div
          aria-hidden="true"
          className="h-[4.5rem] w-[4.5rem] shrink-0 rounded-[1.15rem] bg-cover shadow-[0_18px_40px_-12px_rgba(0,0,0,0.9)] ring-1 ring-[rgba(255,249,234,0.18)]"
          style={{ backgroundImage: "url(/icons/lab-icon.svg)" }}
        />
        <p className="mt-5 text-[12.5px] font-semibold uppercase tracking-[0.42em] text-[#d4af58]">Altair</p>
        <Name className={`${display.className} mt-1 text-[3.1rem] leading-none tracking-tight text-[#f7f3ea] sm:text-[4.25rem]`}>HVAC Lab</Name>
        <p className="mt-3 max-w-[22rem] text-[15.5px] leading-snug text-[#d8cfbd] sm:text-[17px]">Real service calls. Your meter. Find the fault and prove it.</p>
        {children}
      </div>
    </>
  );
}

/**
 * Drawn by the Lab's page itself, and shown only in an app window (a CSS rule, so it is there before any script runs):
 * the app opens on its own title picture, never on the website. It takes itself away in the business software's app.
 */
export function LabAppCover() {
  const [gone, setGone] = useState(false);
  useEffect(() => {
    const id = window.setTimeout(() => {
      if (runningApp() === "software") setGone(true);
    }, 0);
    return () => window.clearTimeout(id);
  }, []);
  if (gone) return null;
  return (
    <div aria-hidden="true" data-lab-cover="" className={`${styles.cover} fixed inset-0 z-[55] bg-[#0b0d0b]`}>
      <TitleArt>
        <p className={`${styles.loading} mt-10 text-[14px] text-[#a89c88]`}>Opening the Lab{"\u2026"}</p>
      </TitleArt>
    </div>
  );
}
