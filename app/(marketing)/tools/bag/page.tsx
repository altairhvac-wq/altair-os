import type { Metadata } from "next";
import Link from "next/link";
import { loadStore } from "@/lib/store/overrides";
import { ResourceChrome, ResourceMain } from "@/shared/components/resources/ResourcePageShell";
import { StoreBag } from "@/shared/components/resources/store/StoreBag";
import { StoreDisclosure, storeDisplay, storeRing, toCards } from "@/shared/components/resources/store/StoreParts";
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
  return (
    <ResourceChrome>
      <ResourceMain width="wide">
        <StoreVisit />
        <nav aria-label="Breadcrumb" className="mb-4 text-[14px] text-stone-600">
          <Link href={TOOLS_PATH} className={`rounded-sm font-medium hover:text-[#77591B] ${storeRing}`}>HVAC tools</Link> <span aria-hidden="true">/</span> <span aria-current="page">My bag</span>
        </nav>
        <h1 className={`${storeDisplay} text-[2.35rem] leading-[1.04] sm:text-[3.6rem]`}>My bag</h1>
        <StoreBag items={toCards(items)} />
        <StoreDisclosure money={storeMoney(items)} className="mt-12 max-w-2xl" />
      </ResourceMain>
    </ResourceChrome>
  );
}
