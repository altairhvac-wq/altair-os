"use client";

import { useSyncExternalStore } from "react";

/**
 * Which School lessons this visitor has finished, kept in this browser only.
 * No account and nothing sent to us: a list of lesson slugs in localStorage.
 * The server and the first paint see an empty list, so pages stay static.
 */

const KEY = "altair_school_done_v1";
const CHANGED = "altair-school-progress";
const EMPTY: readonly string[] = [];
let cacheRaw: string | null = null;
let cache: readonly string[] = EMPTY;

function read(): readonly string[] {
  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem(KEY);
  } catch {
    return EMPTY;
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

export function useSchoolProgress(): readonly string[] {
  return useSyncExternalStore(subscribe, read, () => EMPTY);
}

export function markLessonDone(slug: string): void {
  const done = read();
  if (done.includes(slug)) return;
  try {
    window.localStorage.setItem(KEY, JSON.stringify([...done, slug]));
  } catch {
    return; // Private mode or storage full: the lesson still works, it just is not remembered.
  }
  window.dispatchEvent(new Event(CHANGED));
}
