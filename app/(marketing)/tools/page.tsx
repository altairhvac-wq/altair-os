import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Check, FlaskConical, GraduationCap } from "lucide-react";
import { loadStore } from "@/lib/store/overrides";
import { DoNotBuyYet } from "@/shared/components/resources/store/DoNotBuyYet";
import { StoreLadders } from "@/shared/components/resources/store/StoreLadders";
import { BagLink } from "@/shared/components/resources/store/StoreBag";
import { StoreHelper } from "@/shared/components/resources/store/StoreHelper";
import { StoreBand, StoreChrome, StoreDisclosure, storeDisplay, storeInk, storeLink, storeRing, storeTitle, toCards } from "@/shared/components/resources/store/StoreParts";
import { StoreShelf } from "@/shared/components/resources/store/StoreShelf";
import { StoreVisit } from "@/shared/components/resources/store/StoreVisit";
import { StoreWants } from "@/shared/components/resources/store/StoreWants";
import { JsonLdScript } from "@/shared/components/site/JsonLdScript";
import { SCHOOL_PATH } from "@/shared/lib/resources/school";
import { GOLD_BUTTON, GOLD_SECONDARY_BUTTON } from "@/shared/lib/site/bands";
import { HVAC_LAB_PATH } from "@/shared/lib/site/hvac-lab-path";
import { PUBLIC_SITE_NAME, PUBLIC_SITE_ORIGIN, buildPublicSocialMetadata } from "@/shared/lib/site/public-site";
import { buildFaqPageStructuredData } from "@/shared/lib/site/structured-data";
import { TOOL_GUIDES } from "@/shared/lib/store/guides";
import { storeMoney } from "@/shared/lib/store/links";
import { TOOLS_PATH, toolGuidePath, toolPath } from "@/shared/lib/store/paths";
import { toolName } from "@/shared/lib/store/types";

/**
 * /tools: the tool store.
 *
 * ============ WHY IT IS ONE QUESTION (owner, 2026-12-25) ============
 * "Super simple to use, but also a helper in deciding what tools can help a technician and what tools are worth
 * buying." The stores that lead this trade open on promotions and a catalog, and none of them says what to buy first
 * or what to skip. So this page opens on one question (what do you need tools for?) and answers it with six tools at
 * most, in the order to buy them, each with "buy it if" and "skip it if". The whole catalog is one plain list below.
 * "I have it" fills a bag that is still there next visit. Nothing pops up.
 *
 * ============ THE LOOK (owner, 2026-12-25: "Yes, recolor it") ============
 * The site's own bands (shared/lib/site/bands.ts), top to bottom: a dark first screen with the question, warm cream
 * for the tools it answers with, dark olive for the whole list, warm cream for the guides and the questions, and one
 * gold band that sends people to the Lab and the School. See shared/components/site/altair-look.ts.
 *
 * ============ A STORE YOU CAN SHOP IN 30 SECONDS (owner's redesign brief, 2026-12-26) ============
 * "Right now our tool page is unacceptable and I wouldn't even know what to buy." The advice was good, but the page
 * read like an annotated list. Phase 1 of the redesign, top to bottom:
 *   1. One small headline and three doors on one line: I am in school, First service job, I run calls solo. Nothing
 *      else is above the tools ("the header needs to be compact and concise"; "ask your shop first" and the rest of
 *      the words come after them).
 *   2. The six tools that door opens, as short cards: a small square picture slot, one badge, what it is, buy it if,
 *      skip it if, its price tier and one button. "First service job" is the Start Here six. (The first version had a
 *      full-width picture on each card; the owner: "the space each one is taking up is too much... we can see a lot
 *      more than a couple tools at once". Six now fit on a computer screen and about three on a phone.)
 *   3. "Do not buy these yet": gauges, a vacuum pump, a recovery machine and a scale, and why.
 *   3b. "When to step up": three ladders (meters, charging, bags), each rung with who it is for and when to skip it.
 *   4. Every tool, by shelf, with chips that stay under the menu on a phone. The Start Here six are marked there, not
 *      sold twice. Nothing is tagged "New".
 * Photos are real or they are not there: a tool with no photo we may use shows its maker's own video
 * (shared/lib/store/videos.ts), or no picture box at all (shared/lib/store/photos.ts).
 *
 * The whole bag (owner, 2026-12-27) is its own page, /tools/bag: every kind of tool a tech carries, each marked "Cheap is
 * fine" or "Spend here" with the reason (shared/lib/store/bag.ts). The first thing after the six cards leads there, and
 * the same mark is on every card, in the full list and on each tool’s page.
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
  const promises = [
    money.anySponsored ? "Paid placements are marked." : "Nobody pays to be here.",
    "Every tool says when to skip it.",
    "Specs come from the maker's own manual.",
    "We link only where the maker allows.",
  ];
  const dark = storeInk.dark;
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

      <StoreHelper
        items={cards}
        intro={
          // One small line, and the bag. No label over it and no sentence under it: the tools start here (owner, 2026-12-26).
          <header className="flex items-center justify-between gap-3">
            <h1 className={`${storeDisplay} text-[1.35rem] leading-[1.15] [text-wrap:balance] sm:text-[1.9rem] ${dark.head}`}>HVAC tools worth buying, and what to skip.</h1>
            <BagLink />
          </header>
        }
        notice={<StoreDisclosure money={money} tone="dark" brief />}
        disclosure={<StoreDisclosure money={money} tone="dark" className="max-w-2xl" />}
        after={
          <ul className={`mt-9 grid grid-cols-2 gap-x-6 gap-y-3 border-t pt-6 lg:grid-cols-4 ${dark.line}`}>
            {promises.map((p) => (
              <li key={p} className={`flex gap-2 text-[14.5px] leading-snug ${dark.strong}`}>
                <Check aria-hidden="true" className="mt-[3px] h-4 w-4 shrink-0 text-[#c2a05a]" /> {p}
              </li>
            ))}
          </ul>
        }
      />

      <DoNotBuyYet items={cards} />
      <StoreLadders items={cards} />

      <StoreBand kind="olive" width="app">
        <StoreShelf items={cards} />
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
                It does a job a working HVAC tech really has, and one we can explain. Its specifications come from the maker&rsquo;s own manual or product page, and we link to it. We haven&rsquo;t tested these side by side on a bench, and no maker here works with us or pays to be here. A tool with no photo means we don&rsquo;t have a real one we&rsquo;re allowed to use yet. We won&rsquo;t put a drawing or an AI picture in its place.{" "}
                <Link href={`${TOOLS_PATH}#shelf`} className={`${storeLink.light} ${storeRing.light}`}>See every tool</Link>
              </dd>
            </div>
          </dl>
        </section>
      </StoreBand>

      <StoreBand kind="gold" width="app">
        <section aria-labelledby="learn-title">
          <h2 id="learn-title" className={`${storeTitle} max-w-2xl text-[#14120e]`}>Learn it, practice it, then buy it.</h2>
          <p className="mt-3 max-w-xl text-[16px] leading-relaxed text-[#2a2415]">The first two are free. Work a real call in the HVAC Lab with the same tools, where nothing can hurt you and nothing costs money.</p>
          <div className="mt-6 grid grid-cols-2 gap-2.5 sm:flex">
            <Link href={HVAC_LAB_PATH} data-track="store-lab" className={GOLD_BUTTON}>
              <FlaskConical aria-hidden="true" className="h-4 w-4" /> HVAC Lab
            </Link>
            <Link href={SCHOOL_PATH} data-track="store-school" className={GOLD_SECONDARY_BUTTON}>
              <GraduationCap aria-hidden="true" className="h-4 w-4" /> HVAC School
            </Link>
          </div>
        </section>
      </StoreBand>
    </StoreChrome>
  );
}
