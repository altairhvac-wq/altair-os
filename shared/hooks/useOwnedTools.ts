"use client";

import { useSyncExternalStore } from "react";

/**
 * "My bag": the tools this visitor tapped "I have it" on, and the kind of work they picked last. Kept in this browser
 * only, in localStorage. No account, and nothing but a count reaches us. The server and the first paint see an empty bag,
 * so the pages stay static.
 */
const KEY = "altair_store_have_v1";
const JOB_KEY = "altair_store_job_v1";
const CHANGED = "altair-store-bag";
const EMPTY: readonly string[] = [];
let cacheRaw: string | null = null;
let cache: readonly string[] = EMPTY;
/** Storage blocked (private mode): the bag still works until the page is closed. */
let fallback: readonly string[] | null = null;

function read(): readonly string[] {
  if (fallback) return fallback;
  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem(KEY);
  } catch {
    return cache;
  }
  if (raw === cacheRaw) return cache;
  cacheRaw = raw;
  try {
    const list: unknown = JSON.parse(raw ?? "[]");
    cache = Array.isArray(list) ? list.filter((slug): slug is string => typeof slug === "string") : EMPTY;
  } catch {
    cache = EMPTY;
  }
  return cache;
}

function subscribe(onChange: () => void): () => void {
  window.addEventListener(CHANGED, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(CHANGED, onChange);
    window.removeEventListener("storage", onChange);
  };
}

export const useOwnedTools = (): readonly string[] => useSyncExternalStore(subscribe, read, () => EMPTY);

export function setToolOwned(slug: string, owned: boolean): void {
  const next = owned ? [...new Set([...read(), slug])] : read().filter((s) => s !== slug);
  try {
    window.localStorage.setItem(KEY, JSON.stringify(next));
    fallback = null;
  } catch {
    fallback = next;
  }
  window.dispatchEvent(new Event(CHANGED));
}

/** The work they picked: the link's (?for=) first, then the one this browser remembers. "" when neither. */
function readJob(): string {
  const linked = new URLSearchParams(window.location.search).get("for");
  if (linked) return linked;
  try {
    return window.localStorage.getItem(JOB_KEY) ?? "";
  } catch {
    return "";
  }
}
export const useStoreJob = (): string => useSyncExternalStore(subscribe, readJob, () => "");

export function rememberStoreJob(id: string): void {
  try {
    window.localStorage.setItem(JOB_KEY, id);
  } catch {
    // Not remembered. The page still shows it.
  }
  window.dispatchEvent(new Event(CHANGED));
}
