import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Check } from "lucide-react";
import { loadStore } from "@/lib/store/overrides";
import { DoNotBuyYet } from "@/shared/components/resources/store/DoNotBuyYet";
import { StoreLadders } from "@/shared/components/resources/store/StoreLadders";
import { CareerStages } from "@/shared/components/resources/store/front/CareerStages";
import { CategoryGrid } from "@/shared/components/resources/store/front/CategoryGrid";
import { KitAndPicks } from "@/shared/components/resources/store/front/KitAndPicks";
import { FinalCta, GuidesAndPromises } from "@/shared/components/resources/store/front/LowerBands";
import { StoreHero } from "@/shared/components/resources/store/front/StoreHero";
import { StoreBand, StoreChrome, StoreDisclosure, storeInk, storeLink, storeRing, storeTitle, toCards } from "@/shared/components/resources/store/StoreParts";
import { StoreShelf } from "@/shared/components/resources/store/StoreShelf";
import { StoreVisit } from "@/shared/components/resources/store/StoreVisit";
import { StoreWants } from "@/shared/components/resources/store/StoreWants";
import { JsonLdScript } from "@/shared/components/site/JsonLdScript";
import { premiumHeading, premiumUi } from "@/shared/lib/site/premium-font";
import { PUBLIC_SITE_NAME, PUBLIC_SITE_ORIGIN, buildPublicSocialMetadata } from "@/shared/lib/site/public-site";
import { buildFaqPageStructuredData } from "@/shared/lib/site/structured-data";
import { TOOL_GUIDES } from "@/shared/lib/store/guides";
import { storeMoney } from "@/shared/lib/store/links";
import { TOOLS_PATH, toolGuidePath, toolPath } from "@/shared/lib/store/paths";
import { toolName } from "@/shared/lib/store/types";

/**
 * /tools: the tool store.
 *
 * ============ THE STOREFRONT (owner's brief and four mockups, 2026-12-28) ============
 * "The attached reference images are the visual target. Do not create a simplified interpretation." Top to bottom:
 *   1. The hero: "The Right Tools. The First Time." beside the bench with the tool bag (mockup 2).
 *   2. Three career cards, each opening its short list.
 *   3. Twelve category tiles.
 *   4. The tool kit builder (mockup 1), then Featured Tools: the picked list, or the mockup's five.
 *   5. Guides and lessons, then four promises.
 *   6. Kept from before until their own phases: "Do not buy these yet", the upgrade ladders, every tool by shelf,
 *      the guides and the questions.
 *   7. The closing band.
 * This replaces the compact one-question page of 2026-12-26 on the owner's newer instruction.
 *
 * ============ PICTURES ============
 * A real photo we may use shows as itself. Otherwise the store shows its own illustration of that TYPE of tool,
 * marked as one (shared/lib/store/art.ts). Never a maker's or a shop's picture without permission.
 *
 * The whole bag is its own page, /tools/bag.
 *
 * Built on the server from the catalog and the owner's links, refreshed hourly and on every save at Platform > Tool store.
 */
export const revalidate = 3600;

const TITLE = "HVAC Tools: What to Buy First and What to Skip";
const DESCRIPTION = "Pick the work you do and get a short HVAC tool list in the order to buy it. Every tool says when to buy it, when to skip it, and how to use it.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  ...buildPublicSocialMetadata({ path: TOOLS_PATH, title: TITLE, description: DESCRIPTION }),
};

const QUESTIONS = [
  {
    question: "What tools does an HVAC apprentice need first?",
    answer: "A meter that reads capacitors and flame signal, a voltage tester that finds 24 volts, a multi-bit driver with a valve core bit, 1/4 and 5/16 in. nut drivers, a wire stripper, your own lock, and a small bag. Ask your shop what it supplies before you buy anything bigger.",
  },
  {
    question: "What should I not buy yet?",
    answer: "Gauges, a vacuum pump, a recovery machine and a scale. You need an EPA 608 certification to put gauges on a system in the United States, and most shops supply the big shared tools. Every tool here has a \u201cskip it if\u201d line for the same reason.",
  },
  {
    question: "Do you sell these tools?",
    answer: "No. We hold no stock and take no orders. Each button opens the shop's own page, and you buy from the shop at the shop's price. Some of those links pay us a small commission, which is said beside them.",
  },
  {
    question: "Where should I save money on HVAC tools, and where should I spend it?",
    answer: "Save on what gets lost or used up: screwdrivers, bits, markers, gloves, a tape measure. Spend on what a wrong reading or a slipping jaw costs you: your meter, your lock, wrenches, pliers, and anything that touches refrigerant. The Build your bag page marks every tool one way or the other, with the reason.",
  },
  {
    question: "Why are some tools not linked to Amazon?",
    answer: "Some makers say Amazon sellers are not authorized, which can leave you without a warranty. For those tools we link to the maker's own page or dealer list instead, and earn nothing.",
  },
] as const;

export default async function ToolStorePage() {
  const items = await loadStore();
  const cards = toCards(items);
  const money = storeMoney(items);
  const light = storeInk.light;
  return (
    <StoreChrome>
      <StoreVisit />
      <JsonLdScript
        data={{
          "@context": "https://schema.org",
          "@type": "CollectionPage",
          name: TITLE,
          description: DESCRIPTION,
          url: `${PUBLIC_SITE_ORIGIN}${TOOLS_PATH}`,
          isPartOf: { "@type": "WebSite", name: PUBLIC_SITE_NAME, url: PUBLIC_SITE_ORIGIN },
          mainEntity: {
            "@type": "ItemList",
            numberOfItems: items.length,
            itemListElement: items.map((item, i) => ({ "@type": "ListItem", position: i + 1, name: toolName(item), url: `${PUBLIC_SITE_ORIGIN}${toolPath(item.slug)}` })),
          },
        }}
      />
      <JsonLdScript data={buildFaqPageStructuredData(QUESTIONS)} />

      {/* The home page's two faces, declared here so the storefront below can use them. */}
      <div className={`${premiumHeading.variable} ${premiumUi.variable} font-[family-name:var(--font-altair-ui)]`}>
        <StoreHero />
        <CareerStages />
        <CategoryGrid />
        <KitAndPicks items={cards} notice={<StoreDisclosure money={money} tone="dark" brief />} />
        <GuidesAndPromises />
      </div>

      <DoNotBuyYet items={cards} />
      <StoreLadders items={cards} />

      <StoreBand kind="olive" width="app">
        <StoreShelf items={cards} />
        <StoreDisclosure money={money} tone="dark" className="mt-8 max-w-2xl" />
        <StoreWants />
      </StoreBand>

      <StoreBand kind="light" width="app">
        <section aria-labelledby="guides-title" className="scroll-mt-24" id="guides">
          <h2 id="guides-title" className={`${storeTitle} ${light.head}`}>The longer answers</h2>
          <ul className={`mt-5 grid gap-x-12 border-t sm:grid-cols-2 ${light.line}`}>
            {TOOL_GUIDES.map((g) => (
              <li key={g.slug} className={`border-b ${light.line}`}>
                <Link href={toolGuidePath(g.slug)} className={`group flex min-h-16 items-center justify-between gap-4 rounded-sm py-3.5 text-[16px] font-semibold leading-snug text-[#14120e] hover:text-[#77591B] ${storeRing.light}`}>
                  {g.title} <ArrowRight aria-hidden="true" className="h-4 w-4 shrink-0 text-[#a4823a]" />
                </Link>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="questions-title" className="mt-14 max-w-3xl sm:mt-16">
          <h2 id="questions-title" className={`${storeTitle} ${light.head}`}>Questions people ask</h2>
          <dl className={`mt-5 divide-y divide-[#e4d9c4] border-y ${light.line}`}>
            {QUESTIONS.map((q) => (
              <div key={q.question} className="py-5">
                <dt className="text-[16.5px] font-semibold text-[#14120e]">{q.question}</dt>
                <dd className={`mt-1.5 text-[15.5px] leading-relaxed ${light.body}`}>{q.answer}</dd>
              </div>
            ))}
            <div className="py-5">
              <dt className="text-[16.5px] font-semibold text-[#14120e]">How does a tool get on this page?</dt>
              <dd className={`mt-1.5 text-[15.5px] leading-relaxed ${light.body}`}>
                It does a job a working HVAC tech really has, and one we can explain. Its specifications come from the maker&rsquo;s own manual or product page, and we link to it. We haven&rsquo;t tested these side by side on a bench, and no maker here works with us or pays to be here. A picture marked &ldquo;Illustration&rdquo; shows that type of tool. We made it, and it is not a picture of the actual product.{" "}
                <Link href={`${TOOLS_PATH}#shelf`} className={`${storeLink.light} ${storeRing.light}`}>See every tool</Link>
              </dd>
            </div>
          </dl>
          <ul className="mt-6 grid gap-x-6 gap-y-2 sm:grid-cols-2">
            {[money.anySponsored ? "Paid placements are marked." : "Nobody pays to be here.", "Every tool says when to skip it.", "Specs come from the maker's own manual.", "We link only where the maker allows."].map((p) => (
              <li key={p} className="flex gap-2 text-[14.5px] font-semibold leading-snug text-[#14120e]">
                <Check aria-hidden="true" className="mt-[3px] h-4 w-4 shrink-0 text-[#a4823a]" /> {p}
              </li>
            ))}
          </ul>
        </section>
      </StoreBand>

      <div className={`${premiumHeading.variable} ${premiumUi.variable} font-[family-name:var(--font-altair-ui)]`}>
        <FinalCta />
      </div>
    </StoreChrome>
  );
}
