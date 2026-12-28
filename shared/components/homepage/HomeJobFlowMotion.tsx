"use client";

import { useEffect } from "react";

/**
 * The home page's gold job line draws itself once: the line runs from Lead to
 * Paid and each stop lights as the line reaches it (owner's brief,
 * 2026-12-27: "Motion: job flow... All subtle, reduced-motion safe"; owner the
 * same day: "add ... the motion on the job line").
 *
 * ============ THE PAGE NEVER DEPENDS ON THIS FILE ============
 * The drawing is plain CSS (`.home-job-*` in app/globals.css) and plays when
 * the page loads, with or without scripts. Where the line is on the first
 * screen (a desktop, a tall phone) that is all there is.
 *
 * On a shorter phone the line sits just below the first screen, and a drawing
 * that plays at load is over before anyone scrolls to it. This component
 * covers only that case: if the line is NOT on screen when the page becomes
 * interactive, it sets the line back to its start (off screen, so nothing is
 * seen to change) and lets the same CSS play when the line scrolls into view.
 *
 * If this never runs, the line is simply drawn. If the visitor asked their
 * device for less motion, the CSS draws nothing and this does nothing.
 *
 * Renders nothing. `flowId` is the id of the element that carries
 * `data-job-flow`.
 */
export function HomeJobFlowMotion({ flowId }: { flowId: string }) {
  useEffect(() => {
    const flow = document.getElementById(flowId);
    if (!flow || typeof IntersectionObserver === "undefined") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const box = flow.getBoundingClientRect();
    const onScreen = box.top < window.innerHeight && box.bottom > 0;
    // Already in view: the load-time drawing is playing or has played. Leave it alone.
    if (onScreen) return;

    flow.setAttribute("data-motion", "armed");
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        // Back to the page's own rule, which starts the drawing from the beginning.
        flow.setAttribute("data-motion", "play");
        observer.disconnect();
      },
      // The whole line, a little inside the screen, so the first stop is seen lighting.
      { threshold: 1, rootMargin: "0px 0px -8% 0px" },
    );
    observer.observe(flow);
    return () => {
      observer.disconnect();
      // Never leave the line undrawn behind us.
      if (flow.getAttribute("data-motion") === "armed") flow.removeAttribute("data-motion");
    };
  }, [flowId]);

  return null;
}
