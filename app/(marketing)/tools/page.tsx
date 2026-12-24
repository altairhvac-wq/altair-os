import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, FlaskConical, GraduationCap, ListChecks } from "lucide-react";
import { loadStore } from "@/lib/store/overrides";
import { ResourceChrome, ResourceMain } from "@/shared/components/resources/ResourcePageShell";
import { StoreDisclosure, storeRing, toCard } from "@/shared/components/resources/store/StoreParts";
import { StoreShelf } from "@/shared/components/resources/store/StoreShelf";
import { StoreVisit } from "@/shared/components/resources/store/StoreVisit";
import { JsonLdScript } from "@/shared/components/site/JsonLdScript";
import { SCHOOL_PATH } from "@/shared/lib/resources/school";
import { HVAC_LAB_PATH } from "@/shared/lib/site/hvac-lab-path";
import { PUBLIC_SITE_NAME, PUBLIC_SITE_ORIGIN, buildPublicSocialMetadata } from "@/shared/lib/site/public-site";
import { TOOL_GUIDES } from "@/shared/lib/store/guides";
import { storeMoney } from "@/shared/lib/store/links";
import { TOOLS_PATH, toolGuidePath, toolPath } from "@/shared/lib/store/paths";

/**
 * /tools: the tool store. The shelf is the first thing on the page; what we earn is said above it; the guides and the
 * Lab follow. Built on the server from the catalog and the owner's links, refreshed hourly and on every save at
 * Platform > Tool store.
 */
export const revalidate = 3600;

const TITLE = "HVAC Tools for Techs, Apprentices and Classes";
const DESCRIPTION = "HVAC tools picked for the job they do: meters, gauges, vacuum, airflow and hand tools. How each one is used, what it won't do, and where to buy it.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  ...buildPublicSocialMetadata({ path: TOOLS_PATH, title: TITLE, description: DESCRIPTION }),
};

export default async function ToolStorePage() {
  const items = await loadStore();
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
              itemListElement: items.map((item, i) => ({ "@type": "ListItem", position: i + 1, name: `${item.maker} ${item.model}`, url: `${PUBLIC_SITE_ORIGIN}${toolPath(item.slug)}` })),
            },
          }}
        />
        <header>
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#77591B]">Altair Tool Store</p>
          <h1 className="mt-1.5 text-[1.9rem] font-semibold leading-tight tracking-tight text-[#0A0A0A] sm:text-[2.6rem]">HVAC tools, and how to use them</h1>
          <p className="mt-1.5 max-w-2xl text-[15.5px] leading-snug text-stone-700 sm:text-[17px]">
            {items.length} tools, each with what it&rsquo;s for, what it won&rsquo;t do, and a free exercise or lesson where we have one.
          </p>
          <StoreDisclosure money={storeMoney(items)} className="mt-2 max-w-3xl" />
        </header>

        <div className="mt-5">
          <StoreShelf items={items.map(toCard)} />
        </div>

        <section aria-labelledby="guides-title" className="mt-14 scroll-mt-24" id="guides">
          <h2 id="guides-title" className="text-[1.45rem] font-semibold tracking-tight text-[#0A0A0A] sm:text-[1.8rem]">Not sure what you need?</h2>
          <p className="mt-1 text-[15px] text-stone-600">Start with the work, not the tool.</p>
          <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {TOOL_GUIDES.map((g) => (
              <li key={g.slug}>
                <Link href={toolGuidePath(g.slug)} className={`group flex h-full flex-col rounded-2xl border border-stone-200 bg-white p-4 shadow-sm hover:border-[#c2a05a] ${storeRing}`}>
                  <ListChecks aria-hidden="true" className="h-5 w-5 text-[#77591B]" />
                  <span className="mt-2 text-[16.5px] font-semibold tracking-tight text-[#0A0A0A]">{g.short}</span>
                  <span className="mt-1 text-[14px] leading-snug text-stone-600">{g.description}</span>
                  <span className="mt-auto inline-flex items-center gap-1.5 pt-3 text-[13.5px] font-semibold text-[#77591B]">
                    Read the guide <ArrowRight aria-hidden="true" className="h-4 w-4 transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none" />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="learn-title" className="mt-14 rounded-2xl bg-[#0A0A0A] px-5 py-6 text-white sm:px-8 sm:py-8">
          <h2 id="learn-title" className="text-[1.35rem] font-semibold tracking-tight sm:text-[1.6rem]">A tool is only as good as the next question you ask with it.</h2>
          <p className="mt-1.5 max-w-2xl text-[15px] leading-relaxed text-stone-300">Learn it, practice it where nothing can hurt you, then buy it. The first two are free.</p>
          <div className="mt-4 grid grid-cols-2 gap-2.5 sm:flex">
            <Link href={HVAC_LAB_PATH} className="inline-flex min-h-12 items-center justify-center gap-2 rounded-lg bg-[#c2a05a] px-4 text-[14.5px] font-semibold text-[#0A0A0A] hover:bg-[#d0b06c] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white">
              <FlaskConical aria-hidden="true" className="h-4 w-4" /> HVAC Lab
            </Link>
            <Link href={SCHOOL_PATH} className="inline-flex min-h-12 items-center justify-center gap-2 rounded-lg border border-white/30 px-4 text-[14.5px] font-semibold text-white hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white">
              <GraduationCap aria-hidden="true" className="h-4 w-4" /> HVAC School
            </Link>
          </div>
        </section>

        <section aria-labelledby="how-title" className="mt-14 max-w-3xl">
          <h2 id="how-title" className="text-[1.35rem] font-semibold tracking-tight text-[#0A0A0A]">How a tool gets on this page</h2>
          <ul className="mt-3 space-y-2.5 text-[15px] leading-relaxed text-stone-700">
            <li>It does a job a working HVAC tech really has, and one we can explain.</li>
            <li>The specifications come from the maker&rsquo;s own manual or product page, and we link to it.</li>
            <li>We say what it doesn&rsquo;t do. If a maker says a shop isn&rsquo;t allowed to sell its tools, we don&rsquo;t send you to that shop.</li>
            <li>We haven&rsquo;t tested these side by side on a bench, and no maker here works with us or pays to be here.</li>
            <li>No photo on a tool means we don&rsquo;t have a real one we&rsquo;re allowed to use yet. We won&rsquo;t put a drawing or an AI picture in its place.</li>
          </ul>
        </section>
      </ResourceMain>
    </ResourceChrome>
  );
}
