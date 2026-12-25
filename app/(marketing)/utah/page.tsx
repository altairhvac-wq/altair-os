import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { HomepageNav } from "@/shared/components/homepage/HomepageNav";
import { MarketingFooter } from "@/shared/components/marketing/MarketingFooter";
import { JsonLdScript } from "@/shared/components/site/JsonLdScript";
import { UtahOwnersGroupCard } from "@/shared/components/site/UtahOwnersGroupCard";
import { BAND, TONE } from "@/shared/lib/site/bands";
import { PUBLIC_SITE_NAME, PUBLIC_SITE_ORIGIN, buildPublicSocialMetadata } from "@/shared/lib/site/public-site";
import { SITE_MENU } from "@/shared/lib/site/site-menu";
import { UTAH_CONTRACTOR_LICENSE_PATH, UTAH_HUB_PATH, UTAH_HVAC_LICENSE_PATH, UTAH_LABOR_RATES_PATH, UTAH_PRACTICE_EXAM_PATH } from "@/shared/lib/site/utah-pages";

/**
 * /utah: the page above the Utah set.
 *
 * Until 2026-12-25 this address was a "page not found" sitting above 23 pages (the site audit that day). It is a
 * plain list of what is here for Utah, in the order someone getting licensed would use it. It states no facts of its
 * own: each line is the same one the site menu shows for that page, so the two cannot disagree.
 *
 * It wears the landing pages' colors (shared/lib/site/bands.ts): a dark first screen and a warm-cream band. The owner,
 * 2026-12-25, on a white first build of the home page: "now is a lot of white on the pages".
 */

const eyebrow = "text-[11px] font-semibold uppercase tracking-[0.18em]";
const lightRing = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#a4823a]/60 focus-visible:ring-offset-2 focus-visible:ring-offset-[#f5efe3]";

const TITLE = "Utah HVAC: License, Practice Exam and Labor Rates";
const H1 = "HVAC in Utah: the license, the exam and what to charge.";
const DESCRIPTION = "Everything on this site for Utah HVAC: the H100 license step by step, the contractor license, a free timed practice exam and Utah labor rates.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  ...buildPublicSocialMetadata({ path: UTAH_HUB_PATH, title: TITLE, description: DESCRIPTION }),
};

/** In the order someone would use them: get licensed, practice, then price the work. */
const ORDER: readonly { readonly path: string; readonly step: string }[] = [
  { path: UTAH_HVAC_LICENSE_PATH, step: "Get licensed" },
  { path: UTAH_CONTRACTOR_LICENSE_PATH, step: "Open a shop" },
  { path: UTAH_PRACTICE_EXAM_PATH, step: "Practice for the exam" },
  { path: UTAH_LABOR_RATES_PATH, step: "Price your work" },
];

export default function UtahHubPage() {
  const menuLinks = SITE_MENU.flatMap((group) => group.links);
  const pages = ORDER.map((item) => ({ ...item, link: menuLinks.find((link) => link.href === item.path) })).filter(
    (item): item is typeof item & { link: NonNullable<typeof item.link> } => item.link !== undefined,
  );
  return (
    <div className="mc-homepage relative min-h-dvh overflow-x-clip bg-[#080907] text-[#f3ebdd]">
      <HomepageNav />
      <main className="relative">
        <JsonLdScript
          data={{
            "@context": "https://schema.org",
            "@type": "CollectionPage",
            name: TITLE,
            description: DESCRIPTION,
            url: `${PUBLIC_SITE_ORIGIN}${UTAH_HUB_PATH}`,
            isPartOf: { "@type": "WebSite", name: PUBLIC_SITE_NAME, url: PUBLIC_SITE_ORIGIN },
            mainEntity: {
              "@type": "ItemList",
              numberOfItems: pages.length,
              itemListElement: pages.map((page, i) => ({ "@type": "ListItem", position: i + 1, name: page.link.label, url: `${PUBLIC_SITE_ORIGIN}${page.path}` })),
            },
          }}
        />
        <section className={`${BAND.hero} px-5 pb-12 pt-24 sm:px-8 sm:pb-16 sm:pt-28`}>
          <header className="mx-auto max-w-5xl">
            <p className={`inline-flex items-center rounded-full border border-[rgba(194,160,90,0.35)] bg-[rgba(164,130,58,0.12)] px-3.5 py-1.5 ${eyebrow} text-[#e8d9ac]`}>Utah</p>
            <h1 className="ah-hero-display mt-4 max-w-3xl text-[2.2rem] font-normal leading-[1.12] tracking-[-0.015em] text-[#fff9ea] [text-wrap:balance] sm:text-[3rem] sm:leading-[1.08]">{H1}</h1>
            <p className={`mt-3 max-w-2xl text-[15px] leading-relaxed sm:text-base ${TONE.dark.body}`}>Four pages written for Utah, with every source listed. Start where you are.</p>
          </header>
        </section>
        <section className={`${BAND.light} px-5 py-12 sm:px-8 sm:py-16`}>
          <div className="mx-auto max-w-5xl">
            <ol className="grid gap-4 sm:grid-cols-2">
              {pages.map((page, i) => (
                <li key={page.path}>
                  <Link href={page.path} data-track="utah-hub" className={`group flex h-full items-start gap-4 p-5 transition-[border-color,box-shadow] ${TONE.light.card} ${TONE.light.cardHover} ${lightRing}`}>
                    <span className="mt-0.5 w-7 shrink-0 text-[13px] font-semibold tabular-nums text-[#a4823a]">{String(i + 1).padStart(2, "0")}</span>
                    <span className="min-w-0 flex-1">
                      <span className={`${eyebrow} block ${TONE.light.eyebrow}`}>{page.step}</span>
                      <span className={`mt-1.5 block text-base font-semibold ${TONE.light.heading}`}>{page.link.label}</span>
                      <span className={`mt-1.5 block text-sm leading-relaxed ${TONE.light.body}`}>{page.link.text}</span>
                    </span>
                    <ArrowRight aria-hidden="true" className="mt-1 h-4 w-4 shrink-0 text-[#a4823a] transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none" />
                  </Link>
                </li>
              ))}
            </ol>
            <UtahOwnersGroupCard placement="utah-hub" className="mt-10" />
          </div>
        </section>
      </main>
      <MarketingFooter />
    </div>
  );
}
