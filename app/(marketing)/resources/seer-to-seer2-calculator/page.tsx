import type { Metadata } from "next";
import { SchoolLinks } from "@/shared/components/resources/school/SchoolLinks";
import { Seer2Converter } from "@/shared/components/resources/field/Seer2Converter";
import { BulletList, Callout, DataTable, FaqList, GuideLayout, GuideSection, RelatedGrid, SourceList, ToolHero, ToolPageShell, ToolStage, type FaqItem } from "@/shared/components/resources/tools/ToolGuide";
import { JsonLdScript } from "@/shared/components/site/JsonLdScript";
import { RESOURCES_LEAK_RATE_PATH, RESOURCES_PATH, RESOURCES_SEER2_PATH, calculatorPath } from "@/shared/lib/resources/catalog";
import { SEER2_NATIONAL_TABLE, SEER2_PAIRS, SEER2_SOUTHEAST, SEER2_SOUTHWEST, estimateSeer2, ratingRange } from "@/shared/lib/resources/seer2";
import { ARTICLE_AUTHOR } from "@/shared/lib/site/about";
import { buildPublicSocialMetadata, PUBLIC_SITE_NAME, PUBLIC_SITE_ORIGIN } from "@/shared/lib/site/public-site";
import { buildArticleAuthorStructuredData, buildFaqPageStructuredData } from "@/shared/lib/site/structured-data";

/**
 * /resources/seer-to-seer2-calculator.
 *
 * The converter is the only client component. Every figure in the tables is
 * DOE's own (shared/lib/resources/seer2.ts lists the sources); anything else
 * the page shows is labelled an estimate.
 */

const TITLE = "SEER to SEER2 Conversion Chart and Calculator (Both Ways)";
const H1 = "SEER to SEER2 conversion calculator";
const DESCRIPTION =
  "Convert SEER to SEER2, EER to EER2 and HSPF to HSPF2 from the Department of Energy's own figures, and see the federal minimum for your state.";
const MODIFIED = { iso: "2026-12-18T00:00:00.000Z", label: "December 18, 2026" } as const;
const SOURCES_CHECKED = "December 8, 2026";

export const metadata: Metadata = {
  title: { absolute: TITLE },
  description: DESCRIPTION,
  ...buildPublicSocialMetadata({ path: RESOURCES_SEER2_PATH, title: TITLE, description: DESCRIPTION }),
};

/** A chart of common old ratings through the page's own estimate function. */
const CHART_SEER = [13, 14, 15, 16, 17, 18, 20] as const;
const chartCell = (equipment: "split-ac" | "split-hp", seer: number, direction: "to-new" | "to-old" = "to-new") => {
  const estimate = estimateSeer2(equipment, "SEER", seer, direction);
  if (!estimate) return "";
  return estimate.official !== null ? `${estimate.official} (DOE)` : ratingRange(estimate);
};

/** The SEER2 ratings people look up most often, back to the old SEER. */
const CHART_SEER2 = [13.4, 14.3, 15.2, 16, 17, 18, 20] as const;
const backToSeer = (seer2: number) => ratingRange(estimateSeer2("split-ac", "SEER", seer2, "to-old")!);

const FAQ: readonly FaqItem[] = [
  {
    question: "How do you convert SEER to SEER2?",
    answer:
      "There is no official formula. The Department of Energy translated its minimum standards from one test to the other class by class: 14 SEER became 13.4 SEER2, 15 SEER became 14.3 SEER2 and 14.5 SEER became 13.8 SEER2. Those pairs work out to a SEER2 about 4 to 5 percent lower than SEER for split and packaged systems, which is the basis for any estimate. The rated SEER2 of a specific system is on its AHRI certificate.",
  },
  {
    question: "What is 14 SEER in SEER2?",
    answer: "13.4 SEER2. That pair is the Department of Energy's own: the national minimum for split air conditioners was written as 14 SEER under the old test and 13.4 SEER2 under the new one.",
  },
  {
    question: "What is 16 SEER in SEER2?",
    answer: `About ${ratingRange(estimateSeer2("split-ac", "SEER", 16, "to-new")!)} SEER2 for a split air conditioner, as an estimate scaled from the Department of Energy's pairs. The exact figure depends on the system and is on its AHRI certificate.`,
  },
  {
    question: "What is 15.2 SEER2 in SEER?",
    answer: `About ${backToSeer(15.2)} SEER for a split air conditioner, as an estimate scaled from the Department of Energy's pairs. 15.2 SEER2 matters in the Southwest: at that rating or above, the minimum EER2 for a split air conditioner drops to 9.8.`,
  },
  {
    question: "What is 16 SEER2 in SEER?",
    answer: `About ${backToSeer(16)} SEER for a split air conditioner, as an estimate scaled from the Department of Energy's pairs. The certified figure for a matched system is on its AHRI certificate.`,
  },
  {
    question: "Why is SEER2 lower than SEER for the same unit?",
    answer:
      "The test changed, not the equipment. The new test procedure raised the minimum external static pressure for conventional ducted systems to 0.50 inches of water column, from 0.10 to 0.20 depending on size. More static pressure means the blower uses more power during the test, so the rating comes out lower.",
  },
  {
    question: "What is the minimum SEER2 in 2026?",
    answer:
      "Under 10 CFR 430.32(c): 13.4 SEER2 for split air conditioners in the North; 14.3 SEER2 in the Southeast and Southwest for sizes under 45,000 Btu/h and 13.8 SEER2 for larger sizes; 14.3 SEER2 and 7.5 HSPF2 for split heat pumps everywhere; 13.4 SEER2 for single-package units. The Southwest also has EER2 minimums.",
  },
  {
    question: "Is HSPF2 the same as HSPF?",
    answer:
      "No. HSPF2 comes from the new test and is lower for the same heat pump. The Department of Energy's pairs are 8.8 HSPF to 7.5 HSPF2 for split heat pumps and 8.0 HSPF to 6.7 HSPF2 for single-package heat pumps, a drop of about 15 to 16 percent.",
  },
];

const NAV = [
  { id: "how-to-use", label: "How to use it" },
  { id: "pairs", label: "The official pairs" },
  { id: "chart", label: "SEER to SEER2 chart" },
  { id: "chart-back", label: "SEER2 to SEER chart" },
  { id: "why", label: "Why the numbers changed" },
  { id: "minimums", label: "The minimums in force" },
  { id: "faq", label: "Questions people ask" },
  { id: "sources", label: "Sources" },
];

export default function Seer2Page() {
  const url = `${PUBLIC_SITE_ORIGIN}${RESOURCES_SEER2_PATH}`;
  return (
    <ToolPageShell>
      <JsonLdScript
        data={{
          "@context": "https://schema.org",
          "@graph": [
            {
              "@type": "WebPage",
              name: H1,
              description: DESCRIPTION,
              url,
              dateModified: MODIFIED.iso,
              author: buildArticleAuthorStructuredData(),
              publisher: { "@type": "Organization", name: PUBLIC_SITE_NAME, url: PUBLIC_SITE_ORIGIN },
            },
            {
              "@type": "WebApplication",
              name: "SEER to SEER2 Conversion Calculator",
              url: `${url}#calculator`,
              applicationCategory: "BusinessApplication",
              operatingSystem: "Any (runs in the browser)",
              offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
              publisher: { "@type": "Organization", name: PUBLIC_SITE_NAME, url: PUBLIC_SITE_ORIGIN },
            },
            {
              "@type": "BreadcrumbList",
              itemListElement: [
                { "@type": "ListItem", position: 1, name: "Free tools", item: `${PUBLIC_SITE_ORIGIN}${RESOURCES_PATH}` },
                { "@type": "ListItem", position: 2, name: H1, item: url },
              ],
            },
          ],
        }}
      />
      <JsonLdScript data={buildFaqPageStructuredData(FAQ)} />

      <ToolHero
        author={{ name: ARTICLE_AUTHOR.name, href: ARTICLE_AUTHOR.href }}
        crumb="SEER to SEER2"
        eyebrow="Free tool · Efficiency ratings"
        title={H1}
        question="What is this SEER rating in SEER2?"
        needs="The SEER, EER or HSPF from the old literature, and the state the system is going in."
        lead={
          <p>
            There is no official formula between SEER and SEER2. What the Department of Energy published is its minimum
            standards written both ways. This page gives you those official pairs, an estimate for any other rating
            scaled from them, and the federal minimum for the state you are working in.
          </p>
        }
        updated={MODIFIED}
        facts={["No sign-up", "DOE's own figures", "Minimum by state"]}
        jumpLinks={[
          { href: "#calculator", label: "Open the calculator" },
          { href: "#chart", label: "SEER to SEER2 chart" },
          { href: "#chart-back", label: "SEER2 to SEER chart" },
          { href: "#faq", label: "FAQ" },
        ]}
      />

      <ToolStage>
        <Seer2Converter />
      </ToolStage>

      <GuideLayout eyebrow="The guide" title="SEER, SEER2 and what changed" nav={NAV}>
        <GuideSection id="how-to-use" n={1} title="How to use it">
          <BulletList
            items={[
              "Choose the direction: an old SEER rating to SEER2, or a SEER2 rating back to SEER.",
              "Choose the equipment. The Department of Energy's figures differ between air conditioners and heat pumps, and between split and single-package systems.",
              "Enter the rating. EER and HSPF are optional.",
              "Choose the state. The page shows the federal minimum there and whether the rating is at or above it.",
            ]}
          />
          <Callout title="An estimate is not a rating">
            When the rating you type is one of the Department of Energy&apos;s own pairs, the page says so. Anything else is
            an estimate. For a quote, a rebate form or an inspection, use the certified rating of the matched system
            from its AHRI certificate.
          </Callout>
        </GuideSection>

        <GuideSection id="pairs" n={2} title="The official pairs">
          <p>
            In its 2017 rule the Department of Energy listed the standards that took effect in 2023 twice: once as
            measured by the old test, and once as measured by the new one. The rule says the translation does not
            assume any change to the product&apos;s design. These are the pairs.
          </p>
          <DataTable
            caption="The same standard under the old test and the new test"
            head={["Old test", "New test", "Where it applies"]}
            rows={SEER2_PAIRS.map((pair) => [`${pair.old} ${pair.metric}`, `${pair.next} ${pair.metric}2`, pair.applies])}
          />
        </GuideSection>

        <GuideSection id="chart" n={3} title="SEER to SEER2 chart">
          <p>
            Rows marked DOE are official pairs. The others are estimates scaled from those pairs, shown as a range where
            the pairs give more than one ratio.
          </p>
          <DataTable
            caption="Common SEER ratings in SEER2"
            head={["SEER", "Split air conditioner, SEER2", "Split heat pump, SEER2"]}
            rows={CHART_SEER.map((seer) => [String(seer), chartCell("split-ac", seer), chartCell("split-hp", seer)])}
          />
        </GuideSection>

        <GuideSection id="chart-back" n={4} title="SEER2 to SEER chart">
          <p>
            The other way round: a SEER2 rating from a new spec sheet, written in the old SEER that older literature,
            rebate forms and homeowners still use. Same method, same caveat: rows marked DOE are official pairs, the
            rest are estimates.
          </p>
          <DataTable
            caption="Common SEER2 ratings in SEER"
            head={["SEER2", "Split air conditioner, SEER", "Split heat pump, SEER"]}
            rows={CHART_SEER2.map((seer2) => [String(seer2), chartCell("split-ac", seer2, "to-old"), chartCell("split-hp", seer2, "to-old")])}
          />
        </GuideSection>

        <GuideSection id="why" n={5} title="Why the numbers changed">
          <p>
            SEER2, EER2 and HSPF2 come from a newer test procedure, known as appendix M1. The biggest change for a
            ducted system is the static pressure the indoor blower has to push against during the test.
          </p>
          <DataTable
            caption="Minimum external static pressure in the test, conventional ducted systems"
            head={["Cooling capacity", "Old test", "New test"]}
            rows={[
              ["28,800 Btu/h or less", "0.10 in. wc", "0.50 in. wc"],
              ["29,000 to 42,500 Btu/h", "0.15 in. wc", "0.50 in. wc"],
              ["43,000 Btu/h or more", "0.20 in. wc", "0.50 in. wc"],
            ]}
          />
          <p>
            A blower working against more static pressure draws more power, so the same equipment earns a lower number.
            Nothing about the unit changed. For heat pumps the heating test also changed, which is why HSPF2 drops
            further than SEER2.
          </p>
        </GuideSection>

        <GuideSection id="minimums" n={6} title="The minimums in force">
          <DataTable
            caption="National minimums, units manufactured on or after January 1, 2023 (10 CFR 430.32(c)(5))"
            head={["Product", "SEER2", "HSPF2"]}
            rows={SEER2_NATIONAL_TABLE.map((row) => [row.product, row.seer2, row.hspf2 || "–"])}
          />
          <p>Split and single-package air conditioners installed in two regions have higher minimums, by the date of installation:</p>
          <DataTable
            caption="Regional minimums, systems installed on or after January 1, 2023 (10 CFR 430.32(c)(6))"
            head={["Product", "Southeast SEER2", "Southwest SEER2", "Southwest EER2"]}
            rows={[
              ["Split air conditioners, under 45,000 Btu/h", "14.3", "14.3", "11.7 (9.8 at 15.2 SEER2 or more)"],
              ["Split air conditioners, 45,000 Btu/h or more", "13.8", "13.8", "11.2 (9.8 at 15.2 SEER2 or more)"],
              ["Single-package air conditioners", "–", "–", "10.6"],
            ]}
          />
          <BulletList
            items={[
              <>
                <strong>Southeast:</strong> {SEER2_SOUTHEAST.join(", ")}.
              </>,
              <>
                <strong>Southwest:</strong> {SEER2_SOUTHWEST.join(", ")}.
              </>,
              <>
                <strong>North:</strong> every other state.
              </>,
            ]}
          />
          <p>State and local energy codes and utility rebate programs can ask for more than the federal minimum.</p>
        </GuideSection>

        <GuideSection id="faq" n={7} title="Questions people ask">
          <FaqList items={FAQ} />
        </GuideSection>

        <GuideSection id="sources" n={8} title="Sources">
          <p>Read on {SOURCES_CHECKED}.</p>
          <SourceList
            sources={[
              {
                label: "10 CFR 430.32(c), Energy conservation standards: central air conditioners and heat pumps",
                detail: "The minimums in force and the states in each region. CFR edition revised January 1, 2026.",
                href: "https://www.govinfo.gov/link/cfr/10/430?sectionnum=32&year=mostrecent&link-type=pdf",
              },
              {
                label: "Department of Energy, direct final rule, 82 FR 1786 (January 6, 2017)",
                detail: "Tables V-29 and V-30: the standards in SEER, EER and HSPF and the same standards in SEER2, EER2 and HSPF2.",
                href: "https://www.govinfo.gov/content/pkg/FR-2017-01-06/html/2016-29992.htm",
              },
              {
                label: "Department of Energy, test procedure final rule, 82 FR 1426 (January 5, 2017)",
                detail: "The minimum external static pressure in the old test and in the new one (Table III-3).",
                href: "https://www.govinfo.gov/content/pkg/FR-2017-01-05/html/2016-30004.htm",
              },
            ]}
          />
        </GuideSection>
      </GuideLayout>

      <div className="mx-auto mt-10 max-w-6xl space-y-5 px-3 pb-16 sm:px-8">
        <SchoolLinks slugs={["central-air-conditioner", "heat-pump-whole-house", "mini-split"]} />

        <RelatedGrid
          title="More for the job"
          links={[
            {
              href: "/hvac-invoicing-software",
              title: "HVAC invoicing app",
              text: "Bill this call from your phone: the finished job drafts the invoice and the customer pays from a link.",
            },
            { href: RESOURCES_LEAK_RATE_PATH, title: "Refrigerant leak rate calculator", text: "Both EPA methods, the rate that applies, and every step shown." },
            { href: calculatorPath("job-profitability"), title: "Job profitability calculator", text: "Whether a replacement job made money once labor, materials and overhead count." },
            { href: "/resources/good-better-best-proposal", title: "Good-better-best proposal builder", text: "Lay out three efficiency options side by side for the customer." },
          ]}
        />
      </div>
    </ToolPageShell>
  );
}
