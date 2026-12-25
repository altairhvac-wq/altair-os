import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Check, FlaskConical, GraduationCap } from "lucide-react";
import { loadStore } from "@/lib/store/overrides";
import { ResourceChrome, ResourceMain } from "@/shared/components/resources/ResourcePageShell";
import { BagLink } from "@/shared/components/resources/store/StoreBag";
import { StoreHelper } from "@/shared/components/resources/store/StoreHelper";
import { StoreDisclosure, storeDisplay, storeEyebrow, storeLink, storeRing, storeTitle, toCards } from "@/shared/components/resources/store/StoreParts";
import { StoreShelf } from "@/shared/components/resources/store/StoreShelf";
import { StoreVisit } from "@/shared/components/resources/store/StoreVisit";
import { StoreWants } from "@/shared/components/resources/store/StoreWants";
import { JsonLdScript } from "@/shared/components/site/JsonLdScript";
import { SCHOOL_PATH } from "@/shared/lib/resources/school";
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
  return (
    <ResourceChrome>
      <ResourceMain width="app">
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
        <header>
          <div className="flex items-center justify-between gap-4">
            <p className={`${storeEyebrow} text-[#77591B]`}>Altair Tool Store</p>
            <BagLink />
          </div>
          <h1 className={`${storeDisplay} mt-1 max-w-4xl text-[2.35rem] leading-[1.04] [text-wrap:balance] sm:text-[3.6rem]`}>HVAC tools worth buying, and what to skip.</h1>
        </header>

        <div className="mt-6 sm:mt-8">
          <StoreHelper items={cards} disclosure={<StoreDisclosure money={money} className="max-w-2xl" />} />
        </div>

        <ul className="mt-12 grid grid-cols-2 gap-x-6 gap-y-3 border-y border-stone-200 py-5 lg:grid-cols-4">
          {promises.map((p) => (
            <li key={p} className="flex gap-2 text-[14.5px] leading-snug text-stone-800">
              <Check aria-hidden="true" className="mt-[3px] h-4 w-4 shrink-0 text-[#77591B]" /> {p}
            </li>
          ))}
        </ul>

        <StoreShelf items={cards} />
        <StoreWants />

        <section aria-labelledby="guides-title" className="mt-20 scroll-mt-24 sm:mt-24" id="guides">
          <h2 id="guides-title" className={storeTitle}>The longer answers</h2>
          <ul className="mt-5 grid gap-x-12 border-t border-stone-200 sm:grid-cols-2">
            {TOOL_GUIDES.map((g) => (
              <li key={g.slug} className="border-b border-stone-200">
                <Link href={toolGuidePath(g.slug)} className={`group flex min-h-16 items-center justify-between gap-4 rounded-sm py-3.5 text-[16.5px] font-semibold leading-snug text-[#0A0A0A] hover:text-[#77591B] ${storeRing}`}>
                  {g.title} <ArrowRight aria-hidden="true" className="h-4 w-4 shrink-0 text-[#77591B]" />
                </Link>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="learn-title" className="mt-20 rounded-2xl bg-[#0A0A0A] px-6 py-9 text-white sm:mt-24 sm:px-12 sm:py-14">
          <h2 id="learn-title" className="max-w-2xl font-[family-name:var(--font-altair-display)] text-[2rem] font-normal leading-[1.08] tracking-[-0.01em] sm:text-[2.6rem]">Learn it, practice it, then buy it.</h2>
          <p className="mt-3 max-w-xl text-[16.5px] leading-relaxed text-stone-300">The first two are free. Work a real call in the HVAC Lab with the same tools, where nothing can hurt you and nothing costs money.</p>
          <div className="mt-6 grid grid-cols-2 gap-2.5 sm:flex">
            <Link href={HVAC_LAB_PATH} className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-[#C2A05A] px-5 text-[15px] font-semibold text-[#0A0A0A] hover:bg-[#d0b06c] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white">
              <FlaskConical aria-hidden="true" className="h-4 w-4" /> HVAC Lab
            </Link>
            <Link href={SCHOOL_PATH} className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full border border-white/35 px-5 text-[15px] font-semibold text-white hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white">
              <GraduationCap aria-hidden="true" className="h-4 w-4" /> HVAC School
            </Link>
          </div>
        </section>

        <section aria-labelledby="questions-title" className="mt-20 max-w-3xl sm:mt-24">
          <h2 id="questions-title" className={storeTitle}>Questions people ask</h2>
          <dl className="mt-5 divide-y divide-stone-200 border-y border-stone-200">
            {QUESTIONS.map((q) => (
              <div key={q.question} className="py-5">
                <dt className="text-[17px] font-semibold text-[#0A0A0A]">{q.question}</dt>
                <dd className="mt-1.5 text-[16px] leading-relaxed text-stone-700">{q.answer}</dd>
              </div>
            ))}
            <div className="py-5">
              <dt className="text-[17px] font-semibold text-[#0A0A0A]">How does a tool get on this page?</dt>
              <dd className="mt-1.5 text-[16px] leading-relaxed text-stone-700">
                It does a job a working HVAC tech really has, and one we can explain. Its specifications come from the maker&rsquo;s own manual or product page, and we link to it. We haven&rsquo;t tested these side by side on a bench, and no maker here works with us or pays to be here. A tool with no photo means we don&rsquo;t have a real one we&rsquo;re allowed to use yet. We won&rsquo;t put a drawing or an AI picture in its place.{" "}
                <Link href={`${TOOLS_PATH}#shelf`} className={`${storeLink} ${storeRing}`}>See every tool</Link>
              </dd>
            </div>
          </dl>
        </section>
      </ResourceMain>
    </ResourceChrome>
  );
}
