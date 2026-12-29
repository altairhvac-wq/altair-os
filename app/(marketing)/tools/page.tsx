import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Check, Plus } from "lucide-react";
import { loadStore } from "@/lib/store/overrides";
import { CareerStages } from "@/shared/components/resources/store/front/CareerStages";
import { CategoryGrid } from "@/shared/components/resources/store/front/CategoryGrid";
import { Comparisons } from "@/shared/components/resources/store/front/Comparisons";
import { KitAndPicks } from "@/shared/components/resources/store/front/KitAndPicks";
import { FinalCta, GuidesAndPromises } from "@/shared/components/resources/store/front/LowerBands";
import { EYEBROW, RING, SERIF, WIDE } from "@/shared/components/resources/store/front/look";
import { SaveMoney } from "@/shared/components/resources/store/front/SaveMoney";
import { ServiceCalls } from "@/shared/components/resources/store/front/ServiceCalls";
import { StoreHero } from "@/shared/components/resources/store/front/StoreHero";
import { StoreChrome, StoreDisclosure, toCards } from "@/shared/components/resources/store/StoreParts";
import { StoreShelf } from "@/shared/components/resources/store/StoreShelf";
import { StoreVisit } from "@/shared/components/resources/store/StoreVisit";
import { StoreWants } from "@/shared/components/resources/store/StoreWants";
import { JsonLdScript } from "@/shared/components/site/JsonLdScript";
import { premiumHeading, premiumUi } from "@/shared/lib/site/premium-font";
import { findOpenLesson, schoolLessonPath } from "@/shared/lib/resources/school";
import { PUBLIC_SITE_NAME, PUBLIC_SITE_ORIGIN, buildPublicSocialMetadata } from "@/shared/lib/site/public-site";
import { buildFaqPageStructuredData } from "@/shared/lib/site/structured-data";
import { SERVICE_CALLS } from "@/shared/lib/store/calls";
import { COMPARISONS } from "@/shared/lib/store/compare";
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
 *   6. "What are you working on today?": ten service calls, each with its tools and free practice.
 *   7. Side-by-side comparisons, then "Not every tool needs to be expensive."
 *   8. Every tool, searchable, with filters, pictures or a list.
 *   9. The guides and the questions.
 *  10. The closing band.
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
  const lessons = Object.fromEntries(
    SERVICE_CALLS.flatMap((c) => c.lessons).flatMap((slug) => {
      const found = findOpenLesson(slug);
      return found ? [[slug, { title: found.lesson.title, href: schoolLessonPath(slug) }] as const] : [];
    }),
  );
  const compared = new Set(COMPARISONS.flatMap((g) => g.items.map((c) => c.slug)));
  const specs = Object.fromEntries(items.filter((i) => compared.has(i.slug)).map((i) => [i.slug, i.specs] as const));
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
        <ServiceCalls items={cards} lessons={lessons} />
        <Comparisons items={cards} specs={specs} />
        <SaveMoney items={cards} />
        <StoreShelf items={cards} notice={<StoreDisclosure money={money} tone="dark" brief />} />
        <div className="bg-[#0b0a08] pb-10">
          <div className={WIDE}>
            <StoreWants />
          </div>
        </div>

        <section aria-labelledby="guides-title" id="guides" className="scroll-mt-20 border-t border-[#c9a34e]/35 bg-[#0d0c09] py-10 sm:py-12">
          <div className={WIDE}>
            <p className={EYEBROW}>Before you spend</p>
            <h2 id="guides-title" className={`${SERIF} mt-2 text-[1.9rem] leading-[1.08] text-[#fbf7ec] sm:text-[2.4rem]`}>The longer answers</h2>
            <ul className="mt-5 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {TOOL_GUIDES.map((g) => (
                <li key={g.slug}>
                  <Link href={toolGuidePath(g.slug)} className={`group flex h-full min-h-16 items-center justify-between gap-4 rounded-xl border border-[#c9a34e]/35 bg-[#14130f] px-4 py-3 text-[15px] font-semibold leading-snug text-[#f3ecdb] hover:border-[#f1d58b] ${RING}`}>
                    {g.title} <ArrowRight aria-hidden="true" className="h-4 w-4 shrink-0 text-[#e2bd66]" />
                  </Link>
                </li>
              ))}
            </ul>

            <h2 id="questions-title" className={`${SERIF} mt-10 text-[1.6rem] leading-[1.1] text-[#fbf7ec] sm:text-[2rem]`}>Questions people ask</h2>
            <div className="mt-4 grid items-start gap-2.5 lg:grid-cols-2">
              {QUESTIONS.map((q) => (
                <details key={q.question} className="group rounded-xl border border-[#c9a34e]/30 bg-[#14130f] px-4">
                  <summary className={`flex min-h-14 cursor-pointer list-none items-center justify-between gap-3 rounded-sm text-[15px] font-semibold text-[#fbf7ec] [&::-webkit-details-marker]:hidden ${RING}`}>
                    {q.question} <Plus aria-hidden="true" className="h-4 w-4 shrink-0 text-[#e2bd66] transition-transform group-open:rotate-45 motion-reduce:transition-none" />
                  </summary>
                  <p className="pb-4 text-[14.5px] leading-relaxed text-[#d9d2c2]">{q.answer}</p>
                </details>
              ))}
              <details className="group rounded-xl border border-[#c9a34e]/30 bg-[#14130f] px-4">
                <summary className={`flex min-h-14 cursor-pointer list-none items-center justify-between gap-3 rounded-sm text-[15px] font-semibold text-[#fbf7ec] [&::-webkit-details-marker]:hidden ${RING}`}>
                  How does a tool get on this page? <Plus aria-hidden="true" className="h-4 w-4 shrink-0 text-[#e2bd66] transition-transform group-open:rotate-45 motion-reduce:transition-none" />
                </summary>
                <p className="pb-4 text-[14.5px] leading-relaxed text-[#d9d2c2]">
                  It does a job a working HVAC tech really has, and one we can explain. Its specifications come from the maker&rsquo;s own manual or product page, and we link to it. We haven&rsquo;t tested these side by side on a bench, and no maker here works with us or pays to be here. A picture marked &ldquo;Illustration&rdquo; shows that type of tool. We made it, and it is not a picture of the actual product.{" "}
                  <Link href={`${TOOLS_PATH}#shelf`} className={`rounded-sm font-semibold text-[#f1d58b] underline underline-offset-4 ${RING}`}>See every tool</Link>
                </p>
              </details>
            </div>
            <ul className="mt-5 grid gap-x-6 gap-y-2 sm:grid-cols-2 lg:grid-cols-4">
              {[money.anySponsored ? "Paid placements are marked." : "Nobody pays to be here.", "Every tool says when to skip it.", "Specs come from the maker's own manual.", "We link only where the maker allows."].map((p) => (
                <li key={p} className="flex gap-2 text-[14px] font-semibold leading-snug text-[#eee8da]">
                  <Check aria-hidden="true" className="mt-[3px] h-4 w-4 shrink-0 text-[#e2bd66]" /> {p}
                </li>
              ))}
            </ul>
          </div>
        </section>

        <FinalCta />
      </div>
    </StoreChrome>
  );
}
