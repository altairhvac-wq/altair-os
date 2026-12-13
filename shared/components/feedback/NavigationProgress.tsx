"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { GearSpinner } from "@/shared/components/feedback/GearSpinner";

/** A click answered sooner than this never shows the gear. */
const SLOW_PAGE_MS = 500;

/**
 * A thin gold bar across the top of the window that starts the moment an
 * internal link is clicked and finishes when the new page commits.
 *
 * Why: route-level `loading.tsx` states only appear once the router starts
 * the transition, and on a slow phone that first beat is where people tap
 * twice. Feedback on the click itself makes navigation feel immediate.
 *
 * Starts on: a primary-button click on a same-origin <a href> that changes
 * the path or query (not hash-only, not new-tab/modifier clicks, not
 * download/target links). Finishes on: the pathname or search params
 * changing, or after 10 s as a safety net. Programmatic router.push calls do
 * not start it; their screens have their own loading states.
 *
 * ============ THE GEAR, ONLY WHEN IT IS NEEDED ============
 * On the public site (a layout marked `data-public-site`) the full-screen
 * Altair gear joins the bar once a click has waited SLOW_PAGE_MS, and leaves
 * the moment the new page is in. It replaces `app/(marketing)/loading.tsx`,
 * which put every public page inside a Suspense boundary: pages that were
 * already built still painted the gear first and React then held the real page
 * back about 0.3 s, and an unknown address answered 200 instead of 404.
 * The app's own screens keep their skeletons, so the gear is not used there.
 */
export function NavigationProgress() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [state, setState] = useState<"idle" | "running" | "finishing">("idle");
  const [slow, setSlow] = useState(false);
  const safety = useRef<number | null>(null);
  const slowTimer = useRef<number | null>(null);
  const location = `${pathname}?${searchParams.toString()}`;
  const lastLocation = useRef(location);

  // The route committed: finish the bar.
  useEffect(() => {
    if (lastLocation.current === location) return;
    lastLocation.current = location;
    if (safety.current) window.clearTimeout(safety.current);
    if (slowTimer.current) window.clearTimeout(slowTimer.current);
    setSlow(false);
    setState((current) => (current === "idle" ? "idle" : "finishing"));
    const done = window.setTimeout(() => setState("idle"), 320);
    return () => window.clearTimeout(done);
  }, [location]);

  // Start on internal link clicks.
  useEffect(() => {
    const stop = () => {
      if (safety.current) window.clearTimeout(safety.current);
      if (slowTimer.current) window.clearTimeout(slowTimer.current);
      setSlow(false);
      setState("idle");
    };
    const onClick = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const anchor = (event.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!anchor || anchor.target === "_blank" || anchor.hasAttribute("download")) return;
      let next: URL;
      try {
        next = new URL(anchor.href, window.location.href);
      } catch {
        return;
      }
      if (next.origin !== window.location.origin) return;
      if (next.pathname === window.location.pathname && next.search === window.location.search) return;
      setState("running");
      if (safety.current) window.clearTimeout(safety.current);
      safety.current = window.setTimeout(stop, 10000);
      if (slowTimer.current) window.clearTimeout(slowTimer.current);
      setSlow(false);
      if (!document.querySelector("[data-public-site]")) return;
      slowTimer.current = window.setTimeout(() => {
        // The router cancels the browser's own jump when it takes a click. A
        // click nobody cancelled is the browser's: often a file download,
        // which never changes the page, so it must not bring up the gear.
        if (event.defaultPrevented) setSlow(true);
      }, SLOW_PAGE_MS);
    };
    // Back, forward, or a page restored from the browser's memory: whatever
    // was being waited for no longer is.
    const onRestore = (event: PageTransitionEvent) => {
      if (event.persisted) stop();
    };
    document.addEventListener("click", onClick, { capture: true });
    window.addEventListener("popstate", stop);
    window.addEventListener("pageshow", onRestore);
    return () => {
      document.removeEventListener("click", onClick, { capture: true });
      window.removeEventListener("popstate", stop);
      window.removeEventListener("pageshow", onRestore);
      if (safety.current) window.clearTimeout(safety.current);
      if (slowTimer.current) window.clearTimeout(slowTimer.current);
    };
  }, []);

  if (state === "idle") return null;
  return (
    <>
      {slow && state === "running" ? (
        <div
          data-slow-page-gear=""
          className="altair-slow-gear pointer-events-none fixed inset-0 z-[9998] flex flex-col items-center justify-center gap-3 bg-[#080907]"
        >
          <GearSpinner size={44} tone="light" label="Loading" />
          <p aria-hidden="true" className="text-xs font-medium tracking-[0.14em] text-[#8e826f] uppercase">Loading</p>
        </div>
      ) : null}
      <div className="pointer-events-none fixed inset-x-0 top-0 z-[9999] h-[3px]" aria-hidden="true">
        <div className={`altair-nav-progress h-full ${state === "finishing" ? "is-finishing" : ""}`} />
      </div>
    </>
  );
}
