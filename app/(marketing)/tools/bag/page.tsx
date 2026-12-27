import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { buildPublicSocialMetadata } from "@/shared/lib/site/public-site";
import { loadStore } from "@/lib/store/overrides";
import { BagBuilder } from "@/shared/components/resources/store/BagBuilder";
import { StoreBand, StoreChrome, StoreDisclosure, storeDisplay, storeInk, storeLink, storeRing, toCards } from "@/shared/components/resources/store/StoreParts";
import { StoreVisit } from "@/shared/components/resources/store/StoreVisit";
import { storeMoney } from "@/shared/lib/store/links";
import { TOOL_BAG_PATH, TOOLS_PATH } from "@/shared/lib/store/paths";
import { SPEND_WORDS } from "@/shared/lib/store/bag";
import { TIERS, TIERS_CHECKED } from "@/shared/lib/store/tiers";

/**
 * /tools/bag: the whole bag, as a checklist (owner, 2026-12-27: "We want people to be able to build their entire tool
 * bag with our help", with "reasons to buy a cheaper one and when to spend the extra money").
 *
 * The page is the same for everyone, so it is in search and the sitemap. What a visitor has ticked is read from their
 * own browser: it is the same "My bag" the rest of the store counts.
 *
 * The list starts right under the menu: one small headline, the two views on one line, the sentence Amazon needs, then
 * the first tool. What the marks mean, the whole disclosure and the way back come after the list.
 */
export const revalidate = 3600;

const TITLE = "HVAC Tool Bag Checklist: Where to Save and Where to Spend";
const DESCRIPTION = "Every tool an HVAC service tech carries, in one checklist. Each one says if cheap is fine or if it is worth the money, why, and which one we would buy.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  ...buildPublicSocialMetadata({ path: TOOL_BAG_PATH, title: TITLE, description: DESCRIPTION }),
};

const CHECKED = new Date(`${TIERS_CHECKED}T12:00:00Z`).toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" });

export default async function ToolBagPage() {
  const items = await loadStore();
  const dark = storeInk.dark;
  const money = storeMoney(items);
  return (
    <StoreChrome>
      <StoreVisit />
      <StoreBand kind="hero" width="app" tight>
        <BagBuilder
          items={toCards(items)}
          intro={<h1 className={`${storeDisplay} text-[1.35rem] leading-[1.15] [text-wrap:balance] sm:text-[1.9rem] ${dark.head}`}>Build your HVAC tool bag.</h1>}
          notice={<StoreDisclosure money={money} tone="dark" brief />}
          after={
            <div className={`mt-2 max-w-[46rem] border-t pt-6 text-[14.5px] leading-relaxed ${dark.line} ${dark.body}`}>
              <p>
                <b className="font-semibold text-emerald-300">{SPEND_WORDS.save}</b> means a plain one does the job, or it gets lost and used up, so do not overpay.{" "}
                <b className="font-semibold text-[#e8d9ac]">{SPEND_WORDS.spend}</b> means a poor one costs you a callback, a part or your safety. Tick what you have. It is kept on this phone or computer only, with no account.
              </p>
              <p className="mt-3">
                <b className={`font-semibold ${dark.strong}`}>{TIERS[1].mark}</b> is {TIERS[1].words}, <b className={`font-semibold ${dark.strong}`}>{TIERS[2].mark}</b> is {TIERS[2].words}, <b className={`font-semibold ${dark.strong}`}>{TIERS[3].mark}</b> is {TIERS[3].words}, from listed prices we read in {CHECKED}. The shop&rsquo;s price is the one that counts. Ask your shop what it supplies before you buy the big tools.
              </p>
              <StoreDisclosure money={money} tone="dark" className="mt-4" />
              <Link href={TOOLS_PATH} className={`mt-3 inline-flex min-h-11 items-center gap-1.5 text-[15px] ${storeLink.dark} ${storeRing.dark}`}>
                Short lists by the work you do <ArrowRight aria-hidden="true" className="h-4 w-4" />
              </Link>
            </div>
          }
        />
      </StoreBand>
    </StoreChrome>
  );
}
