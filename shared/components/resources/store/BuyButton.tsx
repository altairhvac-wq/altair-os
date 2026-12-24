"use client";

import { ExternalLink } from "lucide-react";
import { trackEngagement } from "@/shared/lib/analytics/client";
import { type StorePlace, storeGoLabel } from "@/shared/lib/store/analytics";
import { buyRel } from "@/shared/lib/store/links";
import type { BuyLink } from "@/shared/lib/store/types";

/**
 * A plain link straight to the shop, in a new tab. Amazon's rules want the reader to see where they are going, so there
 * is no page of ours in between; the press is counted here, before the browser leaves.
 */
export function BuyButton({ link, slug, name, place, look = "solid" }: { readonly link: BuyLink; readonly slug: string; readonly name: string; readonly place: StorePlace; readonly look?: "solid" | "plain" }) {
  return (
    <a
      href={link.url}
      target="_blank"
      rel={buyRel(link)}
      onClick={() => trackEngagement("calculator_used", storeGoLabel(place, slug, link.retailer), { repeat: true })}
      className={`inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-center text-[13.5px] font-semibold leading-tight transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C2A05A]/60 focus-visible:ring-offset-2 ${
        look === "solid" ? "bg-[#0A0A0A] text-white hover:bg-stone-800" : "border border-stone-300 bg-white text-stone-900 hover:border-stone-400 hover:bg-stone-50"
      }`}
    >
      {link.label}
      <ExternalLink aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
      <span className="sr-only">: {name}. Opens in a new tab.{link.relationship === "sponsored" ? " Paid placement." : ""}</span>
    </a>
  );
}
