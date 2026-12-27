"use client";

import { ExternalLink } from "lucide-react";
import { storeButton, storeGold, storeInkFill, storeOutline, storeRing, type StoreTone } from "@/shared/components/site/altair-look";
import { trackEngagement } from "@/shared/lib/analytics/client";
import { type StorePlace, storeGoLabel } from "@/shared/lib/store/analytics";
import { buyRel } from "@/shared/lib/store/links";
import { type BuyLink, RETAILERS } from "@/shared/lib/store/types";

/**
 * A plain link straight to the shop, in a new tab. Amazon's rules want the reader to see where they are going, so there
 * is no page of ours in between; the press is counted here, before the browser leaves.
 *
 * `look`: "gold" where the eye should land (the tool to buy first, a tool's own page), "ink" for the filled button on a
 * cream band, "cream" for the filled button on a dark card, "plain" for an outline. `tone` is the band it sits on.
 * `short`: in a tight row, just the shop's name. The full words still reach a screen reader.
 */
export function BuyButton({ link, slug, name, place, look = "ink", tone = "light", short = false, className = "" }: { readonly link: BuyLink; readonly slug: string; readonly name: string; readonly place: StorePlace; readonly look?: "gold" | "ink" | "cream" | "plain"; readonly tone?: StoreTone; readonly short?: boolean; readonly className?: string }) {
  const fill = look === "gold" ? storeGold : `${storeButton} ${look === "ink" ? storeInkFill : look === "cream" ? "bg-[#f3ebdd] text-[#14120e] hover:bg-white" : storeOutline[tone]}`;
  return (
    <a
      href={link.url}
      target="_blank"
      rel={buyRel(link)}
      onClick={() => trackEngagement("calculator_used", storeGoLabel(place, slug, link.retailer), { repeat: true })}
      className={`${fill} py-2 text-center ${storeRing[tone]} ${short ? "min-w-[6.75rem] shrink-0" : "flex-1"} ${className}`}
    >
      {short ? (link.retailer === "maker" ? "Dealers" : RETAILERS[link.retailer].label) : link.label}
      <ExternalLink aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
      <span className="sr-only">: {short ? `${link.label}, ` : ""}{name}. Opens in a new tab.{link.relationship === "sponsored" ? " Paid placement." : ""}</span>
    </a>
  );
}
