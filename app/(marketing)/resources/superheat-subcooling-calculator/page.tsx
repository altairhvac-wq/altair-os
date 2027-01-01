import type { Metadata } from "next";
import Link from "next/link";
import { SchoolLinks } from "@/shared/components/resources/school/SchoolLinks";
import { PtTool } from "@/shared/components/resources/field/PtTool";
import { BulletList, Callout, DataTable, FaqList, GuideLayout, GuideSection, RelatedGrid, SourceList, ToolHero, ToolPageShell, ToolStage, type FaqItem } from "@/shared/components/resources/tools/ToolGuide";
import { JsonLdScript } from "@/shared/components/site/JsonLdScript";
import { RESOURCES_LEAK_RATE_PATH, RESOURCES_PATH, RESOURCES_SEER2_PATH, RESOURCES_SUPERHEAT_PATH, ptChartPath } from "@/shared/lib/resources/catalog";
import { PT_REFRIGERANTS, oneDecimal, ptRefrigerant, subcooling, superheat } from "@/shared/lib/resources/pt-charts";
import { ARTICLE_AUTHOR } from "@/shared/lib/site/about";
import { buildPublicSocialMetadata, PUBLIC_SITE_NAME, PUBLIC_SITE_ORIGIN } from "@/shared/lib/site/public-site";
import { buildArticleAuthorStructuredData, buildFaqPageStructuredData } from "@/shared/lib/site/structured-data";

/**
 * /resources/superheat-subcooling-calculator: superheat and subcooling for
 * R-410A, R-454B and R-32 from the published charts in
 * shared/lib/resources/pt-charts.ts.
 *
 * The page gives the measured values and how they are worked out. It gives
 * no target values: those belong to the equipment manufacturer.
 */

const TITLE = "Superheat and Subcooling Calculator (R-410A, R-454B)";
const H1 = "Superheat and subcooling calculator";
const DESCRIPTION =
  "Enter your gauge pressures and line temperatures to get superheat and subcooling for R-410A, R-454B and R-32, from published PT charts. Free, no sign-up.";
const MODIFIED = { iso: "2026-12-08T00:00:00.000Z", label: "December 8, 2026" } as const;
const SOURCES_CHECKED = "December 8, 2026";

export const metadata: Metadata = {
  title: { absolute: TITLE },
  description: DESCRIPTION,
  ...buildPublicSocialMetadata({ path: RESOURCES_SUPERHEAT_PATH, title: TITLE, description: DESCRIPTION }),
};

const link = "font-medium text-[#77591B] underline-offset-4 hover:underline";

/** A worked example through the page's own functions, on the R-410A chart. Made-up readings. */
const R410A = ptRefrigerant("r-410a")!;
const EX = { suctionPsig: 125, suctionLine: 54, liquidPsig: 340, liquidLine: 95 };
const SH = superheat(R410A.rows, EX.suctionPsig, EX.suctionLine)!;
const SC = subcooling(R410A.rows, EX.liquidPsig, EX.liquidLine)!;

const FAQ: readonly FaqItem[] = [
  {
    question: "How do you calculate superheat?",
    answer:
      "Measure the suction pressure and the suction line temperature at the same place. Find the saturation temperature for that pressure on the refrigerant's PT chart, using the vapor (dew) column for a blend. Superheat is the line temperature minus the saturation temperature.",
  },
  {
    question: "How do you calculate subcooling?",
    answer:
      "Measure the liquid line pressure and the liquid line temperature at the same place. Find the saturation temperature for that pressure on the PT chart, using the liquid (bubble) column for a blend. Subcooling is the saturation temperature minus the line temperature.",
  },
  {
    question: "What should superheat and subcooling be?",
    answer:
      "It depends on the equipment. The target is on the unit's charging chart or in its installation instructions, and it changes with the metering device and with the indoor and outdoor conditions. This calculator gives the measured value to compare against that target.",
  },
  {
    question: "Which column do I use for R-454B?",
    answer: "R-454B is a blend with two pressures at each temperature. Use the vapor (dew) column for superheat and the liquid (bubble) column for subcooling. The calculator picks the right column for you.",
  },
  {
    question: "Why is my superheat or subcooling negative?",
    answer:
      "A negative value means one of the readings is off, or the wrong refrigerant is selected. Check that the gauge is zeroed, the temperature clamp is tight on clean pipe and insulated from the air, and the refrigerant matches the nameplate.",
  },
];

const NAV = [
  { id: "how-to-use", label: "How to use it" },
  { id: "example", label: "A worked example" },
  { id: "charts", label: "The charts behind it" },
  { id: "faq", label: "Questions technicians ask" },
  { id: "sources", label: "Sources" },
];

export default function SuperheatSubcoolingPage() {
  const url = `${PUBLIC_SITE_ORIGIN}${RESOURCES_SUPERHEAT_PATH}`;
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
              name: "Superheat and Subcooling Calculator",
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
        crumb="Superheat and subcooling"
        eyebrow="Free tool · Refrigerant"
        title={H1}
        question="What are the superheat and subcooling on this system?"
        needs="Suction and liquid pressures from your gauges, and a temperature clamp reading on each line."
        lead={
          <p>
            Pick the refrigerant, enter the pressure and the line temperature, and read the superheat and the subcooling. The saturation temperatures come from
            published manufacturer PT charts for R-410A, R-454B and R-32, and for the blends the calculator uses the right column for each.
          </p>
        }
        updated={MODIFIED}
        facts={["No sign-up", "R-410A, R-454B, R-32", "Published chart data"]}
        jumpLinks={[
          { href: "#calculator", label: "Open the calculator" },
          { href: "#example", label: "Worked example" },
          { href: "#faq", label: "FAQ" },
        ]}
      />

      <ToolStage>
        <PtTool />
      </ToolStage>

      <GuideLayout eyebrow="The guide" title="Measuring superheat and subcooling" nav={NAV}>
        <GuideSection id="how-to-use" n={1} title="How to use it">
          <BulletList
            items={[
              "Choose the refrigerant on the unit's nameplate.",
              "For superheat, enter the suction pressure and the suction line temperature, taken at the same place.",
              "For subcooling, enter the liquid line pressure and the liquid line temperature, taken at the same place.",
              "Compare each result with the target on the equipment's charging chart.",
            ]}
          />
          <Callout title="This page does not give targets">
            The right superheat or subcooling is set by the equipment manufacturer and changes with the metering device and the conditions. Use the unit&apos;s
            charging chart or installation instructions for the target.
          </Callout>
        </GuideSection>

        <GuideSection id="example" n={2} title="A worked example">
          <p>
            Made-up readings on an R-410A system: {EX.suctionPsig} psig and {EX.suctionLine} °F on the suction line, {EX.liquidPsig} psig and {EX.liquidLine} °F
            on the liquid line.
          </p>
          <DataTable
            caption="Superheat and subcooling on the example"
            head={["", "Pressure", "Saturation temperature", "Line temperature", "Result"]}
            rows={[
              ["Superheat", `${EX.suctionPsig} psig`, `${oneDecimal(SH.saturationF)} °F (vapor)`, `${EX.suctionLine} °F`, `${oneDecimal(SH.superheatF)} °F`],
              ["Subcooling", `${EX.liquidPsig} psig`, `${oneDecimal(SC.saturationF)} °F (liquid)`, `${EX.liquidLine} °F`, `${oneDecimal(SC.subcoolingF)} °F`],
            ]}
          />
          <p>
            Superheat is the line temperature minus the saturation temperature. Subcooling is the saturation temperature minus the line temperature.
          </p>
        </GuideSection>

        <GuideSection id="charts" n={3} title="The charts behind it">
          <p>Each refrigerant has its own page with the full chart, a pressure and temperature lookup, and a one-page print:</p>
          <BulletList
            items={PT_REFRIGERANTS.map((entry) => (
              <span key={entry.id}>
                <Link href={ptChartPath(entry.id)} className={link}>{entry.name} PT chart</Link>: {entry.blend ? "liquid and vapor columns" : "one column"}, class {entry.safety}.
              </span>
            ))}
          />
        </GuideSection>

        <GuideSection id="faq" n={4} title="Questions technicians ask">
          <FaqList items={FAQ} />
        </GuideSection>

        <GuideSection id="sources" n={5} title="Sources">
          <p>The chart data were read on {SOURCES_CHECKED} and cross-checked between publishers; each chart page says how.</p>
          <SourceList
            sources={Array.from(new Map(PT_REFRIGERANTS.flatMap((entry) => entry.sources).map((source) => [source.href, source])).values()).map((source) => ({
              label: source.label,
              detail: source.detail,
              href: source.href,
            }))}
          />
        </GuideSection>
      </GuideLayout>

      <div className="mx-auto mt-10 max-w-6xl space-y-5 px-3 pb-16 sm:px-8">
        <SchoolLinks slugs={["superheat-subcooling", "pt-chart", "refrigeration-cycle"]} />

        <RelatedGrid
          title="More for the job"
          links={[
            {
              href: "/hvac-invoicing-software",
              title: "HVAC invoicing app",
              text: "Bill this call from your phone: the finished job drafts the invoice and the customer pays from a link.",
            },
            { href: "/tools?for=refrigerant", title: "Refrigerant tools: what to buy first", text: "Gauges, a micron gauge and a scale, in the order to buy them, and when to skip each one." },
            { href: ptChartPath("r-454b"), title: "R-454B PT chart", text: "Liquid and vapor pressures from -40 to 150 °F, printable." },
            { href: RESOURCES_LEAK_RATE_PATH, title: "Refrigerant leak rate calculator", text: "Both EPA methods, the rate that applies, and every step shown." },
            { href: RESOURCES_SEER2_PATH, title: "SEER to SEER2 calculator", text: "The Department of Energy's own pairs, and the minimum for your state." },
          ]}
        />
      </div>
    </ToolPageShell>
  );
}
