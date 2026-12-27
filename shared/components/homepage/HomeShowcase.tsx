"use client";

import { useState, type ReactNode } from "react";
import { trackEngagement } from "@/shared/lib/analytics/client";

export type ShowcaseTab = { readonly id: string; readonly label: string; readonly panel: ReactNode };

const tabBase =
  "inline-flex min-h-11 items-center justify-center rounded-lg px-4 text-[14px] font-semibold leading-tight transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c2a05a]/70 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0b0e0a]";
const tabOn =
  "bg-[linear-gradient(180deg,#dcbd6f_0%,#c0a052_48%,#a4823a_100%)] text-[#14120e] ring-1 ring-inset ring-[#7a5b1e]/40 shadow-[inset_0_1px_0_rgba(255,248,230,0.55),0_12px_26px_-14px_rgba(164,130,58,0.9)]";
const tabOff = "border border-[rgba(230,227,220,0.22)] bg-[rgba(14,17,13,0.6)] text-[#f3ebdd] hover:border-[#c2a05a]/60";

/**
 * The home page's "show it" band (owner's brief, 2026-12-27: "Show it, do not list it. Tabbed showcase... Mobile: tabs
 * become swipe cards").
 *
 * All four panels are in the page, so a search engine and a browser with scripts off get every one. From a tablet up
 * one shows at a time, chosen by the tabs. On a phone the tabs are gone and the panels sit side by side as cards to
 * swipe, each a little short of the screen's width so the next one shows at the edge.
 */
export function HomeShowcase({ tabs, label }: { readonly tabs: readonly ShowcaseTab[]; readonly label: string }) {
  const [active, setActive] = useState(tabs[0].id);
  return (
    <>
      <div role="tablist" aria-label={label} className="mt-6 hidden flex-wrap gap-2 sm:flex">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            id={`show-tab-${tab.id}`}
            aria-selected={active === tab.id}
            aria-controls={`show-panel-${tab.id}`}
            onClick={() => {
              setActive(tab.id);
              trackEngagement("calculator_used", `home-show-${tab.id}`);
            }}
            className={`${tabBase} ${active === tab.id ? tabOn : tabOff}`}
          >
            {tab.label}
          </button>
        ))}
      </div>
      <div data-showcase className="-mx-5 mt-5 flex snap-x snap-mandatory gap-3 overflow-x-auto px-5 pb-2 [scrollbar-width:none] sm:mx-0 sm:mt-6 sm:block sm:overflow-visible sm:px-0 sm:pb-0 [&::-webkit-scrollbar]:hidden">
        {tabs.map((tab) => (
          <div
            key={tab.id}
            role="tabpanel"
            id={`show-panel-${tab.id}`}
            aria-labelledby={`show-tab-${tab.id}`}
            data-panel={tab.id}
            className={`w-[86%] shrink-0 snap-center sm:w-auto ${active === tab.id ? "" : "sm:hidden"}`}
          >
            {tab.panel}
          </div>
        ))}
      </div>
    </>
  );
}
