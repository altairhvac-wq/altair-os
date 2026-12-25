"use client";

import { useSyncExternalStore } from "react";

/**
 * Which door of the home page this visitor took last: "tech" (works on equipment) or "shop" (runs one). Kept in this
 * browser only, so the page opens on their side next time. The server and the first paint see "" (no choice yet), so
 * the page stays static.
 */
export type FrontDoorId = "tech" | "shop";

const KEY = "altair_door_v1";
const CHANGED = "altair-front-door";

const isDoor = (value: string | null): value is FrontDoorId => value === "tech" || value === "shop";

function read(): FrontDoorId | "" {
  // A link can open a door: /?for=shop.
  const linked = new URLSearchParams(window.location.search).get("for");
  if (isDoor(linked)) return linked;
  try {
    const kept = window.localStorage.getItem(KEY);
    return isDoor(kept) ? kept : "";
  } catch {
    return "";
  }
}

function subscribe(onChange: () => void): () => void {
  window.addEventListener(CHANGED, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(CHANGED, onChange);
    window.removeEventListener("storage", onChange);
  };
}

export const useFrontDoor = (): FrontDoorId | "" => useSyncExternalStore(subscribe, read, () => "");

export function rememberFrontDoor(id: FrontDoorId): void {
  try {
    window.localStorage.setItem(KEY, id);
  } catch {
    // Not remembered. The page still shows it.
  }
  window.dispatchEvent(new Event(CHANGED));
}
