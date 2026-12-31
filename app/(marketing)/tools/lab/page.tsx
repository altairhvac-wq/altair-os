import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { loadStore } from "@/lib/store/overrides";
import { BuyButton } from "@/shared/components/resources/store/BuyButton";
import { RING, SERIF } from "@/shared/components/resources/store/front/look";
import { RowPhoto, StoreChrome, StoreDisclosure } from "@/shared/components/resources/store/StoreParts";
import { StoreVisit } from "@/shared/components/resources/store/StoreVisit";
import { HVAC_LAB_PATH } from "@/shared/lib/site/hvac-lab-path";
import { premiumHeading, premiumUi } from "@/shared/lib/site/premium-font";
import { buildPublicSocialMetadata } from "@/shared/lib/site/public-site";
import { ART_NOTE } from "@/shared/lib/store/art";
import { LAB_TOOLS } from "@/shared/lib/store/lab-tools";
import { storeMoney } from "@/shared/lib/store/links";
import { TOOL_LAB_PATH, TOOLS_PATH, toolPath } from "@/shared/lib/store/paths";
import { TOOL_PHOTOS } from "@/shared/lib/store/photos";

/**
 * /tools/lab: the tools the HVAC Lab's calls use, and nothing else. The Lab's front screen links here (owner
 * 2026-12-31: most of the site's visitors are in the Lab and only the score report pointed at a tool). One headline,
 * then the tools: a short row each, what it is and the shop button.
 */
export const revalidate = 3600;

const TITLE = "Tools Used in the HVAC Lab";
const DESCRIPTION = "The meters, gauges, clamps and lockout gear behind the calls in the free HVAC Lab: what each one is, and our page on how to use it.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  ...buildPublicSocialMetadata({ path: TOOL_LAB_PATH, title: TITLE, description: DESCRIPTION }),
};

const LINK = `inline-flex min-h-10 items-center gap-1.5 rounded-sm text-[14px] font-semibold text-[#f1d58b] underline-offset-4 hover:underline ${RING}`;

export default async function LabToolsPage() {
  const store = await loadStore();
  // In the order the Lab reaches for them. A tool hidden in the store is left out here too.
  const tools = LAB_TOOLS.flatMap((t) => {
    const item = store.find((i) => i.slug === t.slug);
    return item ? [{ ...t, item }] : [];
  });
  return (
    <StoreChrome>
      <StoreVisit />
      <div className={`${premiumHeading.variable} ${premiumUi.variable} bg-[#0b0a08] px-4 pb-12 pt-[4.6rem] font-[family-name:var(--font-altair-ui)] sm:px-8 sm:pt-[5.25rem]`}>
        <div className="mx-auto w-full max-w-5xl">
          <h1 className={`${SERIF} text-[1.6rem] leading-[1.1] text-[#fbf7ec] sm:text-[2.2rem]`}>Tools used in the HVAC Lab</h1>
          <div className="flex flex-wrap items-center gap-x-6">
            <Link href={HVAC_LAB_PATH} className={LINK}><ArrowLeft aria-hidden="true" className="h-4 w-4" /> Back to the Lab</Link>
            <Link href={TOOLS_PATH} className={LINK}>All tools <ArrowRight aria-hidden="true" className="h-4 w-4" /></Link>
          </div>
          {/* Said before the first shop button. */}
          <StoreDisclosure money={storeMoney(tools.map((t) => t.item))} tone="dark" brief />
          <ul className="mt-3 grid gap-2 lg:grid-cols-2">
            {tools.map(({ slug, kind, name, item }) => (
              <li key={slug} className="flex items-center gap-3 rounded-xl border border-[#c9a34e]/30 bg-[#14130f] p-2.5">
                <RowPhoto item={item} hold art={item.category} />
                <Link href={toolPath(slug)} className={`min-w-0 flex-1 rounded-sm hover:underline ${RING}`}>
                  <span className="block text-[14.5px] font-semibold leading-snug text-[#fbf7ec]">{kind}</span>
                  <span className="block text-[12.5px] leading-snug text-[#cfc5ae]">{name}</span>
                </Link>
                {item.buy[0] ? <BuyButton link={item.buy[0]} slug={slug} name={name} place="labtools" look="plain" tone="dark" short /> : null}
              </li>
            ))}
          </ul>
          {tools.some((t) => !t.item.photo && !TOOL_PHOTOS[t.slug]) ? <p className="mt-3 text-[12px] text-[#a89f8a]">{ART_NOTE}</p> : null}
        </div>
      </div>
    </StoreChrome>
  );
}
