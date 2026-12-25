import type { Metadata } from "next";
import Link from "next/link";
import { loadStore } from "@/lib/store/overrides";
import { StoreBag } from "@/shared/components/resources/store/StoreBag";
import { StoreBand, StoreChrome, StoreDisclosure, storeHeadline, storeInk, storeRing, toCards } from "@/shared/components/resources/store/StoreParts";
import { StoreVisit } from "@/shared/components/resources/store/StoreVisit";
import { storeMoney } from "@/shared/lib/store/links";
import { TOOLS_PATH } from "@/shared/lib/store/paths";

/**
 * /tools/bag: "My bag". What this visitor owns and what to buy next for each kind of work. The page itself is the same
 * for everyone; the bag is read from the visitor's own browser. Kept out of search: there is nothing here to find.
 */
export const revalidate = 3600;

export const metadata: Metadata = {
  title: "My Tool Bag",
  description: "The HVAC tools you have, and what to buy next for the work you do.",
  robots: { index: false, follow: true },
};

export default async function ToolBagPage() {
  const items = await loadStore();
  const dark = storeInk.dark;
  return (
    <StoreChrome>
      <StoreVisit />
      <StoreBand kind="hero">
        <nav aria-label="Breadcrumb" className={`mb-3 text-[14px] ${dark.body}`}>
          <Link href={TOOLS_PATH} className={`rounded-sm font-medium hover:text-[#e8d9ac] ${storeRing.dark}`}>HVAC tools</Link> <span aria-hidden="true">/</span> <span aria-current="page">My bag</span>
        </nav>
        <h1 className={`${storeHeadline} ${dark.head}`}>My bag</h1>
        <p className={`mt-3 max-w-2xl text-[15.5px] leading-relaxed sm:text-base ${dark.body}`}>The tools you have, and what to buy next for the work you do.</p>
      </StoreBand>
      <StoreBand kind="light">
        <StoreBag items={toCards(items)} />
        <StoreDisclosure money={storeMoney(items)} className="mt-12 max-w-2xl" />
      </StoreBand>
    </StoreChrome>
  );
}
