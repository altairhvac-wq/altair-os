import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { SchoolLinks } from "@/shared/components/resources/school/SchoolLinks";
import { PtChartTable } from "@/shared/components/resources/field/PtChartTable";
import { PtTool } from "@/shared/components/resources/field/PtTool";
import { BulletList, Callout, FaqList, GuideLayout, GuideSection, RelatedGrid, SourceList, ToolHero, ToolPageShell, ToolStage, type FaqItem } from "@/shared/components/resources/tools/ToolGuide";
import { JsonLdScript } from "@/shared/components/site/JsonLdScript";
import { RESOURCES_LEAK_RATE_PATH, RESOURCES_PATH, RESOURCES_SUPERHEAT_PATH, ptChartPath } from "@/shared/lib/resources/catalog";
import { PT_REFRIGERANTS, oneDecimal, pressureAt, ptRefrigerant, tempAt, type PtRefrigerant } from "@/shared/lib/resources/pt-charts";
import { ARTICLE_AUTHOR } from "@/shared/lib/site/about";
import { buildPublicSocialMetadata, PUBLIC_SITE_NAME, PUBLIC_SITE_ORIGIN } from "@/shared/lib/site/public-site";
import { buildArticleAuthorStructuredData, buildFaqPageStructuredData } from "@/shared/lib/site/structured-data";

/**
 * /resources/pt-chart/<refrigerant>: one refrigerant's pressure-temperature
 * chart, a lookup, and superheat and subcooling from it.
 *
 * Every pressure on the page comes from shared/lib/resources/pt-charts.ts
 * (published rows, cross-checked against a second publisher); the FAQ
 * answers are computed from the same rows, so the page cannot disagree with
 * its own chart. Printing the page prints the chart alone on one sheet.
 *
 * Only the listed refrigerants exist (`dynamicParams = false`).
 */

export const dynamicParams = false;

const MODIFIED = { iso: "2026-12-08T00:00:00.000Z", label: "December 8, 2026" } as const;
const SOURCES_CHECKED = "December 8, 2026";
const link = "font-medium text-[#77591B] underline-offset-4 hover:underline";

export function generateStaticParams() {
  return PT_REFRIGERANTS.map((entry) => ({ refrigerant: entry.id }));
}

const titleOf = (r: PtRefrigerant) => `${r.name} PT Chart: Pressure Temperature Chart (Printable)`;
const descriptionOf = (r: PtRefrigerant) =>
  r.blend
    ? `${r.name} pressure-temperature chart in psig, with liquid and vapor columns, from -40 to 150 °F. Printable, with a superheat and subcooling calculator.`
    : `${r.name} pressure-temperature chart in psig from -40 to 150 °F. Printable on one page, with a superheat and subcooling calculator.`;

export async function generateMetadata({ params }: { params: Promise<{ refrigerant: string }> }): Promise<Metadata> {
  const { refrigerant: id } = await params;
  const refrigerant = ptRefrigerant(id);
  if (!refrigerant) return {};
  const title = titleOf(refrigerant);
  const description = descriptionOf(refrigerant);
  return { title: { absolute: title }, description, ...buildPublicSocialMetadata({ path: ptChartPath(refrigerant.id), title, description }) };
}

const at = (r: PtRefrigerant, tempF: number) => {
  const liquid = pressureAt(r.rows, tempF, "liquid") ?? 0;
  const vapor = pressureAt(r.rows, tempF, "vapor") ?? 0;
  return r.blend ? `${oneDecimal(liquid)} psig liquid and ${oneDecimal(vapor)} psig vapor` : `${oneDecimal(vapor)} psig`;
};

function faqFor(r: PtRefrigerant): FaqItem[] {
  const items: FaqItem[] = [
    { question: `What is the pressure of ${r.name} at 40 °F?`, answer: `At a saturation temperature of 40 °F, ${r.name} is at ${at(r, 40)}.` },
    { question: `What is the pressure of ${r.name} at 70 °F?`, answer: `At 70 °F, ${r.name} is at ${at(r, 70)}. A cylinder or a system that is off and has settled to 70 °F reads close to this.` },
    { question: `What is the pressure of ${r.name} at 100 °F?`, answer: `At a saturation temperature of 100 °F, ${r.name} is at ${at(r, 100)}.` },
    {
      question: `How do I find superheat with an ${r.name} PT chart?`,
      answer: `Read the suction pressure, find the saturation temperature for that pressure on the chart${r.blend ? " using the vapor (dew) column" : ""}, and subtract it from the suction line temperature. The calculator on this page does the lookup for you.`,
    },
    {
      question: `How do I find subcooling with an ${r.name} PT chart?`,
      answer: `Read the liquid line pressure, find the saturation temperature for that pressure on the chart${r.blend ? " using the liquid (bubble) column" : ""}, and subtract the liquid line temperature from it.`,
    },
  ];
  // 2026-12-17 search audit: "r-454b vs r-410a" already finds this page near the top, so the comparison is answered
  // in words, from the same published rows the chart prints.
  const r410a = ptRefrigerant("r-410a");
  if (r410a && r.id !== "r-410a") {
    const mine40 = pressureAt(r.rows, 40, "vapor");
    const old40 = pressureAt(r410a.rows, 40, "vapor");
    const mine100 = pressureAt(r.rows, 100, "liquid");
    const old100 = pressureAt(r410a.rows, 100, "liquid");
    if (mine40 !== null && old40 !== null && mine100 !== null && old100 !== null) {
      const lower = mine40 < old40 && mine100 < old100;
      const higher = mine40 > old40 && mine100 > old100;
      items.splice(1, 0, {
        question: `How do ${r.name} pressures compare with R-410A?`,
        answer: `${r.name} runs ${lower ? "a little lower than" : higher ? "a little higher than" : "close to"} R-410A. At 40 °F (a typical evaporator) ${r.name} reads ${oneDecimal(mine40)} psig against ${oneDecimal(old40)} psig for R-410A, and at 100 °F (a typical condenser) ${oneDecimal(mine100)} psig against ${oneDecimal(old100)} psig. So the R-410A chart gives the wrong superheat and subcooling on an ${r.name} unit. ${r.name} is a class ${r.safety} refrigerant used in equipment built for it; it is not something to put into an R-410A system.`,
      });
    }
  }
  if (r.blend) {
    const liquid = tempAt(r.rows, 120, "liquid");
    const vapor = tempAt(r.rows, 120, "vapor");
    items.push({
      question: `Why does the ${r.name} chart have two pressure columns?`,
      answer:
        liquid !== null && vapor !== null
          ? `${r.name} is a blend, so it boils over a small range of temperature instead of at one point. At 120 psig the liquid (bubble) temperature is ${oneDecimal(liquid)} °F and the vapor (dew) temperature is ${oneDecimal(vapor)} °F. Use the liquid column for subcooling and the vapor column for superheat.`
          : `${r.name} is a blend, so it boils over a small range of temperature. Use the liquid column for subcooling and the vapor column for superheat.`,
    });
  }
  items.push({
    question: `Can I use this chart for another refrigerant?`,
    answer: `No. Every refrigerant has its own pressures. Use the chart for the refrigerant on the unit's nameplate, and never mix refrigerants in a system.`,
  });
  return items;
}

const NAV = [
  { id: "read", label: "How to read it" },
  { id: "superheat", label: "Superheat and subcooling" },
  { id: "about", label: "About this refrigerant" },
  { id: "faq", label: "Questions technicians ask" },
  { id: "sources", label: "Sources" },
];

export default async function PtChartPage({ params }: { params: Promise<{ refrigerant: string }> }) {
  const { refrigerant: id } = await params;
  const refrigerant = ptRefrigerant(id);
  if (!refrigerant) notFound();

  const r = refrigerant;
  const url = `${PUBLIC_SITE_ORIGIN}${ptChartPath(r.id)}`;
  const h1 = `${r.name} PT chart`;
  const faq = faqFor(r);
  const others = PT_REFRIGERANTS.filter((entry) => entry.id !== r.id);

  return (
    <ToolPageShell>
      <JsonLdScript
        data={{
          "@context": "https://schema.org",
          "@graph": [
            {
              "@type": "WebPage",
              name: h1,
              description: descriptionOf(r),
              url,
              dateModified: MODIFIED.iso,
              author: buildArticleAuthorStructuredData(),
              publisher: { "@type": "Organization", name: PUBLIC_SITE_NAME, url: PUBLIC_SITE_ORIGIN },
            },
            {
              "@type": "BreadcrumbList",
              itemListElement: [
                { "@type": "ListItem", position: 1, name: "Free tools", item: `${PUBLIC_SITE_ORIGIN}${RESOURCES_PATH}` },
                { "@type": "ListItem", position: 2, name: h1, item: url },
              ],
            },
          ],
        }}
      />
      <JsonLdScript data={buildFaqPageStructuredData(faq)} />

      <div className="print:hidden">
        <ToolHero
          author={{ name: ARTICLE_AUTHOR.name, href: ARTICLE_AUTHOR.href }}
          crumb={`${r.name} PT chart`}
          eyebrow="Free tool · Refrigerant"
          title={h1}
          question={`${r.name} pressures from -40 to 150 °F, with superheat and subcooling.`}
          needs="Your gauge readings and line temperatures."
          lead={
            <p>
              The {r.name} pressure-temperature chart in psig{r.blend ? ", with the liquid and vapor columns" : ""}, from a published manufacturer chart and
              cross-checked against a second one. Type a pressure to get the saturation temperature, work out superheat and subcooling, or print the chart on
              one page for the truck.
            </p>
          }
          updated={MODIFIED}
          facts={["No sign-up", "Published data, cross-checked", "Prints on one page"]}
          jumpLinks={[
            { href: "#calculator", label: "Superheat and subcooling" },
            { href: "#chart", label: "The chart" },
            { href: "#faq", label: "FAQ" },
          ]}
        />
      </div>

      <ToolStage>
        <PtTool fixed={r.id} showPrint />
        <div className="mt-6 print:mt-0">
          <PtChartTable refrigerant={r} />
        </div>
      </ToolStage>

      <div className="print:hidden">
        <GuideLayout eyebrow="The guide" title={`Using the ${r.name} chart`} nav={NAV}>
          <GuideSection id="read" n={1} title="How to read it">
            <p>
              A PT chart gives the pressure at which the refrigerant boils or condenses at each temperature. Where liquid and vapor are both present, in the
              evaporator and the condenser, the pressure tells you the temperature and the temperature tells you the pressure.
            </p>
            <BulletList
              items={[
                "Find the temperature in the left column and read the pressure beside it, or find your gauge pressure and read the temperature.",
                r.blend
                  ? `${r.name} has two columns. Liquid is the bubble point, where the liquid starts to boil. Vapor is the dew point, where the vapor starts to condense.`
                  : `${r.name} is a single-component refrigerant, so there is one pressure for each temperature.`,
                "Pressures are gauge pressures (psig). Gauges read slightly differently at altitude, because psig is measured against the air pressure around you.",
                "Between two rows, the lookup above reads in a straight line. The chart's rows are 5 °F apart.",
              ]}
            />
            <p>Examples from this chart: at 40 °F, {at(r, 40)}. At 100 °F, {at(r, 100)}.</p>
          </GuideSection>

          <GuideSection id="superheat" n={2} title="Superheat and subcooling">
            <p>
              <strong>Superheat</strong> is how far the suction vapor is above its boiling temperature: the suction line temperature minus the saturation
              temperature at the suction pressure{r.blend ? " (vapor column)" : ""}. <strong>Subcooling</strong> is how far the liquid is below its condensing
              temperature: the saturation temperature at the liquid pressure{r.blend ? " (liquid column)" : ""} minus the liquid line temperature.
            </p>
            <Callout title="The target comes from the manufacturer">
              This page gives you the measured superheat and subcooling. What they should be for a given system is on the unit&apos;s charging chart or in its
              installation instructions, and it changes with the metering device and the conditions. Charge to that target.
            </Callout>
            <p>
              For all three refrigerants in one place, use the{" "}
              <Link href={RESOURCES_SUPERHEAT_PATH} className={link}>superheat and subcooling calculator</Link>.
            </p>
          </GuideSection>

          <GuideSection id="about" n={3} title={`About ${r.name}`}>
            <p>{r.what}</p>
            <p>
              Other charts:{" "}
              {others.map((entry, index) => (
                <span key={entry.id}>
                  {index > 0 ? " and " : ""}
                  <Link href={ptChartPath(entry.id)} className={link}>{entry.name} PT chart</Link>
                </span>
              ))}
              .
            </p>
          </GuideSection>

          <GuideSection id="faq" n={4} title="Questions technicians ask">
            <FaqList items={faq} />
          </GuideSection>

          <GuideSection id="sources" n={5} title="Sources">
            <p>
              Read on {SOURCES_CHECKED}. {r.crossCheck}
            </p>
            <SourceList sources={r.sources.map((source) => ({ label: source.label, detail: source.detail, href: source.href }))} />
          </GuideSection>
        </GuideLayout>

        <div className="mx-auto mt-10 max-w-6xl space-y-5 px-3 pb-16 sm:px-8">
          <SchoolLinks slugs={["pt-chart", "superheat-subcooling", "pressure-and-boiling"]} />

          <RelatedGrid
            title="More for the job"
            links={[
              { href: RESOURCES_SUPERHEAT_PATH, title: "Superheat and subcooling calculator", text: "R-410A, R-454B and R-32 in one calculator." },
              { href: RESOURCES_LEAK_RATE_PATH, title: "Refrigerant leak rate calculator", text: "Both EPA methods, the rate that applies, and every step shown." },
              { href: "/tools?for=refrigerant", title: "Refrigerant tools: what to buy first", text: "Gauges, a micron gauge and a scale, in the order to buy them, and when to skip each one." },
              { href: "/resources/forms/refrigerant-service-record", title: "Refrigerant service record", text: "The record to hand the owner after adding or removing refrigerant." },
            ]}
          />
        </div>
      </div>
    </ToolPageShell>
  );
}
