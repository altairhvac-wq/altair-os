"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

/**
 * Phones only: while a visitor is reading the software part of the home page,
 * a slim bar at the bottom of the screen keeps the trial button one tap away
 * (owner's brief, 2026-12-27: "sticky bottom CTA only in software section";
 * owner the same day: "add the sticky phone button").
 *
 * ============ WHEN IT SHOWS ============
 *   - Only below the `sm` width. A wider screen shows the band's own button
 *     beside the price, with room to spare.
 *   - Only while the software band crosses the middle of the screen. Above it
 *     and below it the page is about free things, and a trial bar there would
 *     be asking a learner to buy.
 *   - Never while the band's own trial button is on screen: two copies of one
 *     button in view is noise (the rule HomeStickyTrialBar already follows).
 *
 * `sectionId` is the software band and `buttonId` is its own trial button,
 * both set in FrontDoor. If either is missing (the page changed), the bar
 * never shows. The words come from the page, so the bar says what the
 * button above it says (the open founding offer, or the standard trial).
 */
export function HomeSoftwareStickyBar({ sectionId, buttonId, label, note }: { sectionId: string; buttonId: string; label: string; note: string }) {
  const [show, setShow] = useState(false);

  useEffect(() => {
    const section = document.getElementById(sectionId);
    const button = document.getElementById(buttonId);
    if (!section || !button || typeof IntersectionObserver === "undefined") return;

    let inBand = false;
    let buttonSeen = false;
    const update = () => setShow(inBand && !buttonSeen);

    // The band counts as "being read" while it covers the middle fifth of the screen.
    const bandWatch = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) inBand = entry.isIntersecting;
        update();
      },
      { rootMargin: "-40% 0px -40% 0px" },
    );
    const buttonWatch = new IntersectionObserver((entries) => {
      for (const entry of entries) buttonSeen = entry.isIntersecting;
      update();
    });
    bandWatch.observe(section);
    buttonWatch.observe(button);
    return () => {
      bandWatch.disconnect();
      buttonWatch.disconnect();
    };
  }, [sectionId, buttonId]);

  return (
    <div
      data-software-sticky
      data-showing={show ? "true" : "false"}
      aria-hidden={!show}
      className={`fixed inset-x-0 bottom-0 z-40 border-t border-[rgba(194,160,90,0.3)] bg-[#0b0e0a]/95 px-4 pb-[calc(env(safe-area-inset-bottom)+0.6rem)] pt-2.5 backdrop-blur transition-transform duration-300 motion-reduce:transition-none sm:hidden ${
        show ? "translate-y-0" : "pointer-events-none translate-y-full"
      }`}
    >
      <Link
        href="/signup"
        data-track="home-software-sticky"
        tabIndex={show ? 0 : -1}
        className="flex min-h-11 w-full items-center justify-center rounded-lg bg-[#a4823a] px-6 text-sm font-semibold text-[#080907] transition-colors hover:bg-[#c2a05a] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e8d9ac]"
      >
        {label}
      </Link>
      <p className="mt-1 text-center text-[11px] text-[#a89c88]">{note}</p>
    </div>
  );
}
