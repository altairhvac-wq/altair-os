"use client";

import Link from "next/link";
import { ShoppingBag } from "lucide-react";
import { type ReactNode, useEffect, useState } from "react";
import { setToolOwned, setToolPlanned, useOwnedTools, usePlannedTools } from "@/shared/hooks/useOwnedTools";
import { trackEngagement } from "@/shared/lib/analytics/client";
import { storeHaveLabel } from "@/shared/lib/store/analytics";
import { TOOL_BAG_PATH } from "@/shared/lib/store/paths";
import { storeButton, storeChosen, storeOutline, storeRing, type StoreTone } from "./StoreParts";

/** Marking a tool as owned, from anywhere. Counted once per tap; taking it back is not counted. Owning it takes it off the shopping list. */
export function ownTool(slug: string, yes: boolean): void {
  setToolOwned(slug, yes);
  if (yes) {
    setToolPlanned(slug, false);
    trackEngagement("calculator_used", storeHaveLabel(slug));
  }
}

/** The way into the bag, with how many tools are in it (owned and on the list). Always at the top of the dark first screen, so a returning visitor finds it. */
export function BagLink() {
  const owned = useOwnedTools();
  const planned = usePlannedTools();
  const n = new Set([...owned, ...planned]).size;
  return (
    <Link href={TOOL_BAG_PATH} className={`inline-flex min-h-11 shrink-0 items-center gap-2 whitespace-nowrap rounded-lg pl-3 text-[14px] font-semibold text-[#f3ebdd] hover:text-[#e8d9ac] ${storeRing.dark}`}>
      <ShoppingBag aria-hidden="true" className="h-4 w-4 text-[#c2a05a]" /> My bag
      <span className={`inline-flex h-6 min-w-6 items-center justify-center rounded-full px-1.5 text-[12.5px] tabular-nums ${n ? "bg-[#c2a05a] text-[#14120e]" : "bg-[rgba(230,227,220,0.14)] text-[#c9bfae]"}`}>{n}<span className="sr-only"> {n === 1 ? "tool" : "tools"}</span></span>
    </Link>
  );
}

/**
 * On a phone, the shop button comes back at the bottom once the real one has scrolled away, so there is one filled
 * button in view and never two. It appears and goes without moving.
 */
export function StickyBuy({ watch, children }: { readonly watch: string; readonly children: ReactNode }) {
  const [away, setAway] = useState(false);
  useEffect(() => {
    const target = document.getElementById(watch);
    if (!target || typeof IntersectionObserver === "undefined") return;
    const seen = new IntersectionObserver(([entry]) => setAway(!entry.isIntersecting && entry.boundingClientRect.top < 0));
    seen.observe(target);
    return () => seen.disconnect();
  }, [watch]);
  if (!away) return null;
  return <div className="fixed inset-x-0 bottom-0 z-20 flex border-t border-[rgba(230,227,220,0.14)] bg-[#0b0e0a] px-4 pb-[max(0.625rem,env(safe-area-inset-bottom))] pt-2.5 sm:hidden">{children}</div>;
}

/** One tap on a tool's own page. */
export function HaveButton({ slug, name, tone = "light" }: { readonly slug: string; readonly name: string; readonly tone?: StoreTone }) {
  const mine = useOwnedTools().includes(slug);
  return (
    <button type="button" aria-pressed={mine} onClick={() => ownTool(slug, !mine)} className={`${storeButton} ${storeRing[tone]} ${mine ? storeChosen[tone] : storeOutline[tone]}`}>
      {mine ? "In your bag" : "I have it"}<span className="sr-only">: {name}</span>
    </button>
  );
}
