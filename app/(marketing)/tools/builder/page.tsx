import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { loadStore } from "@/lib/store/overrides";
import { KitBuilder } from "@/shared/components/resources/store/builder/KitBuilder";
import { SERIF, WIDE } from "@/shared/components/resources/store/front/look";
import { BagLink } from "@/shared/components/resources/store/StoreBag";
import { StoreChrome, StoreDisclosure, toCards } from "@/shared/components/resources/store/StoreParts";
import { StoreVisit } from "@/shared/components/resources/store/StoreVisit";
import { premiumHeading, premiumUi } from "@/shared/lib/site/premium-font";
import { buildPublicSocialMetadata } from "@/shared/lib/site/public-site";
import { artSrc } from "@/shared/lib/store/art";
import { storeMoney } from "@/shared/lib/store/links";
import { TOOL_BAG_PATH, TOOL_BUILDER_PATH, TOOLS_PATH } from "@/shared/lib/store/paths";

/**
 * /tools/builder: the tool bag builder (owner's storefront brief, 2026-12-28, Phase 6). Five questions, then a list in
 * buying order. It is a planning list: nothing is bought from Altair. The answers stay in the browser and in the
 * address, so a list can be saved, shared and printed with no account.
 */
export const revalidate = 3600;

const TITLE = "HVAC Tool Bag Builder: Your Tool List in Buying Order";
const DESCRIPTION = "Answer five questions about your career, your work and your budget, and get an HVAC tool list in the order to buy it. Free, no account.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  ...buildPublicSocialMetadata({ path: TOOL_BUILDER_PATH, title: TITLE, description: DESCRIPTION }),
};

export default async function ToolBuilderPage() {
  const items = await loadStore();
  return (
    <StoreChrome>
      <StoreVisit />
      <div className={`${premiumHeading.variable} ${premiumUi.variable} bg-[#0b0a08] font-[family-name:var(--font-altair-ui)]`}>
        {/* A short head: the first question has to be on the first screen. */}
        <div className="no-print relative isolate overflow-hidden border-b border-[#c9a34e]/35 pt-[4.5rem]">
          <div className="absolute inset-y-0 right-0 -z-10 hidden w-[45%] md:block">
            <Image src={artSrc("kit-tech")} alt="" fill preload sizes="45vw" className="object-cover object-[60%_25%]" />
            <span aria-hidden="true" className="absolute inset-0 bg-[linear-gradient(90deg,#0b0a08_0%,rgba(11,10,8,0.2)_60%)]" />
          </div>
          <div className={`${WIDE} flex flex-wrap items-center justify-between gap-x-6 gap-y-2 py-5 md:py-7`}>
            <div>
              <nav aria-label="Breadcrumb" className="text-[13px] text-[#cfc5ae]">
                <Link href={TOOLS_PATH} className="font-semibold hover:text-[#f1d58b]">Tool Store</Link> <span aria-hidden="true">/</span> <Link href={TOOL_BAG_PATH} className="font-semibold hover:text-[#f1d58b]">Full checklist</Link>
              </nav>
              <h1 className={`${SERIF} mt-1 text-[1.9rem] leading-[1.05] text-[#fbf7ec] sm:text-[2.5rem]`}>Build Your Tool Bag</h1>
              <p className="mt-1 text-[14.5px] text-[#e4ddcc]">A list in buying order, for your work and your money.</p>
            </div>
            <div className="md:hidden"><BagLink /></div>
          </div>
        </div>
        <div className={`${WIDE} pb-12 pt-4`}>
          <KitBuilder items={toCards(items)} notice={<StoreDisclosure money={storeMoney(items)} tone="dark" brief />} />
        </div>
      </div>
    </StoreChrome>
  );
}
