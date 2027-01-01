import type { Metadata } from "next";
import Link from "next/link";
import { SchoolLinks } from "@/shared/components/resources/school/SchoolLinks";
import { LeakRateCalculator } from "@/shared/components/resources/field/LeakRateCalculator";
import { BulletList, Callout, DataTable, FaqList, GuideLayout, GuideSection, RelatedGrid, SourceList, ToolHero, ToolPageShell, ToolStage, type FaqItem } from "@/shared/components/resources/tools/ToolGuide";
import { JsonLdScript } from "@/shared/components/site/JsonLdScript";
import { RESOURCES_FORMS_PATH, RESOURCES_LEAK_RATE_PATH, RESOURCES_PATH } from "@/shared/lib/resources/catalog";
import { LEAK_APPLIANCES, LEAK_RATE_EXAMPLE, calculateLeakRate, leakPercent } from "@/shared/lib/resources/leak-rate";
import { ARTICLE_AUTHOR } from "@/shared/lib/site/about";
import { buildPublicSocialMetadata, PUBLIC_SITE_NAME, PUBLIC_SITE_ORIGIN } from "@/shared/lib/site/public-site";
import { buildArticleAuthorStructuredData, buildFaqPageStructuredData } from "@/shared/lib/site/structured-data";

/**
 * /resources/refrigerant-leak-rate-calculator.
 *
 * The calculator is the only client component; the guide, the worked
 * example, the thresholds table and the FAQ are server-rendered. Every rule
 * statement on this page is tied to a section read on the date in
 * SOURCES_CHECKED (shared/lib/resources/leak-rate.ts has the detail).
 */

const TITLE = "Refrigerant Leak Rate Calculator (EPA Methods)";
const H1 = "Refrigerant leak rate calculator";
const DESCRIPTION =
  "Work out a refrigerant leak rate with the EPA annualizing or rolling average method, see the 10%, 20% or 30% threshold, and print the steps. Free.";
const MODIFIED = { iso: "2026-12-08T00:00:00.000Z", label: "December 8, 2026" } as const;
const SOURCES_CHECKED = "December 8, 2026";

export const metadata: Metadata = {
  title: { absolute: TITLE },
  description: DESCRIPTION,
  ...buildPublicSocialMetadata({ path: RESOURCES_LEAK_RATE_PATH, title: TITLE, description: DESCRIPTION }),
};

const link = "font-medium text-[#77591B] underline-offset-4 hover:underline";

/** The calculator's own example through its own function: the page cannot disagree with the tool. */
const EX = LEAK_RATE_EXAMPLE;
const R = calculateLeakRate({ method: "annualizing", fullCharge: EX.fullCharge, added: EX.added, days: EX.days })!;
const ROLLING = calculateLeakRate({ method: "rolling", fullCharge: EX.fullCharge, added: 15, days: 0 })!;

const FAQ: readonly FaqItem[] = [
  {
    question: "How do you calculate a refrigerant leak rate?",
    answer:
      "The federal rules give two methods. Annualizing: divide the pounds added by the full charge, divide that by the share of a year since refrigerant was last added (days, up to 365, divided by 365), and multiply by 100. Rolling average: divide the pounds added over the previous 365 days by the full charge and multiply by 100.",
  },
  {
    question: "What leak rate triggers a repair?",
    answer:
      "A leak rate over 10 percent for comfort cooling and other covered appliances, over 20 percent for commercial refrigeration, and over 30 percent for industrial process refrigeration. Those rates are in 40 CFR 84.106 for HFC appliances and 40 CFR 82.157 for appliances with ozone-depleting refrigerant.",
  },
  {
    question: "Does the leak repair rule apply to residential air conditioners?",
    answer:
      "The HFC leak repair section, 40 CFR 84.106, says it does not apply to appliances used in the residential and light commercial air conditioning and heat pump subsector. It applies to other appliances with a full charge of 15 pounds or more of HFC refrigerant. State or local rules can be stricter.",
  },
  {
    question: "Which method should I use, annualizing or rolling average?",
    answer:
      "The owner or operator chooses, and the rules require the same method for all covered appliances at an operating facility. The annualizing method reacts to a single large addition soon after the last one. The rolling average method looks at everything added over the past year.",
  },
  {
    question: "Who has to calculate the leak rate?",
    answer:
      "The owner or operator of the appliance, every time refrigerant is added, unless the addition follows a retrofit, the installation of a new appliance, or is a seasonal variance. The person adding the refrigerant has to give the owner or operator the service record with the amounts.",
  },
  {
    question: "What counts as the full charge?",
    answer:
      "The amount of refrigerant the appliance needs for normal operation. The rules allow the manufacturer's figure, a calculation from component sizes and piping, actual measurements of refrigerant added or removed, or the midpoint of an established range.",
  },
];

const NAV = [
  { id: "how-to-use", label: "How to use it" },
  { id: "methods", label: "The two methods" },
  { id: "thresholds", label: "Rates and who is covered" },
  { id: "after", label: "If the rate is over" },
  { id: "faq", label: "Questions technicians ask" },
  { id: "sources", label: "Sources" },
];

export default function LeakRateCalculatorPage() {
  const url = `${PUBLIC_SITE_ORIGIN}${RESOURCES_LEAK_RATE_PATH}`;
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
              name: "Refrigerant Leak Rate Calculator",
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

      <div className="print:hidden">
        <ToolHero
          author={{ name: ARTICLE_AUTHOR.name, href: ARTICLE_AUTHOR.href }}
          crumb="Refrigerant leak rate"
          eyebrow="Free tool · Refrigerant"
          title={H1}
          question="Is this appliance over its leak rate?"
          needs="The full charge, the pounds of refrigerant added, and the date refrigerant was last added."
          lead={
            <p>
              Enter the full charge and the refrigerant added. This calculator works out the leak rate with either
              method the federal rules define, shows each step so you can copy it onto the service record, and tells
              you which rate applies to the appliance: 10, 20 or 30 percent.
            </p>
          }
          updated={MODIFIED}
          facts={["No sign-up", "Both EPA methods", "Shows every step"]}
          jumpLinks={[
            { href: "#calculator", label: "Open the calculator" },
            { href: "#thresholds", label: "The rates" },
            { href: "#faq", label: "FAQ" },
          ]}
        />
      </div>

      <ToolStage>
        <LeakRateCalculator />
      </ToolStage>

      <div className="print:hidden">
        <GuideLayout eyebrow="The guide" title="How a refrigerant leak rate is calculated" nav={NAV}>
          <GuideSection id="how-to-use" n={1} title="How to use it">
            <BulletList
              items={[
                "Enter the full charge: what the appliance normally holds.",
                "Choose the refrigerant group and the kind of appliance. That sets which rule and which rate apply.",
                "Choose the method the owner uses, then enter the pounds added. For the annualizing method, add the days since refrigerant was last added.",
                "Read the leak rate and whether it is over the rate for that appliance. Print the working to keep with the service record.",
              ]}
            />
            <Callout title="This is not legal advice">
              The calculator follows the text of the federal rules as read on {SOURCES_CHECKED}. Rules change, and
              states and cities can be stricter. Check the current rule before relying on a result.
            </Callout>
          </GuideSection>

          <GuideSection id="methods" n={2} title="The two methods">
            <p>
              The rules define the leak rate as the share of the full charge the appliance would lose over 12 months if
              it kept leaking at the current rate. There are two ways to work it out, and the same one has to be used
              for every covered appliance at a facility.
            </p>
            <p>
              <strong>Annualizing method.</strong> Pounds added, divided by the full charge, divided by the share of a
              year that has passed since refrigerant was last added, times 100. Example with made-up numbers: {EX.added}{" "}
              pounds added to a {EX.fullCharge}-pound system, {EX.days} days after the last addition.
            </p>
            <DataTable
              caption="The annualizing method on the example"
              head={["Step", "Working", "Result"]}
              rows={[
                ["1. Pounds added ÷ full charge", `${EX.added} ÷ ${EX.fullCharge}`, R.share.toFixed(4)],
                ["2. Days since last addition ÷ 365", `${EX.days} ÷ 365`, (R.yearShare ?? 1).toFixed(4)],
                ["3. Step 1 ÷ step 2", `${R.share.toFixed(4)} ÷ ${(R.yearShare ?? 1).toFixed(4)}`, (R.rate / 100).toFixed(4)],
                ["4. × 100", "", leakPercent(R.rate)],
              ]}
            />
            <p>
              If a year or more has passed, use 365. The HFC rule also says to use 365 days the first time the
              annualizing method is used for an appliance after January 1, 2026.
            </p>
            <p>
              <strong>Rolling average method.</strong> All the refrigerant added over the previous 365 days, divided by
              the full charge, times 100. If a follow-up verification test showed the leaks were repaired less than a
              year ago, count from that test. Example: 15 pounds added over the past year to the same {EX.fullCharge}
              -pound system is 15 ÷ {EX.fullCharge} × 100 = {leakPercent(ROLLING.rate)}.
            </p>
          </GuideSection>

          <GuideSection id="thresholds" n={3} title="Rates and who is covered">
            <DataTable
              caption="The applicable leak rate by kind of appliance"
              head={["Kind of appliance", "Leak rate", "What it means"]}
              rows={LEAK_APPLIANCES.map((entry) => [entry.label, `${entry.threshold}%`, entry.means])}
            />
            <p>The same three rates are in both rules. Which rule applies depends on the refrigerant and the size:</p>
            <BulletList
              items={[
                <>
                  <strong>HFC refrigerants</strong> (R-410A, R-134a, R-404A and other HFCs and blends): 40 CFR 84.106
                  applies to appliances with a full charge of 15 pounds or more, as of January 1, 2026. It does not
                  apply to the residential and light commercial air conditioning and heat pump subsector.
                </>,
                <>
                  <strong>Ozone-depleting refrigerants</strong> (R-22 and other HCFCs and CFCs): 40 CFR 82.157 applies
                  to appliances with a full charge of 50 pounds or more.
                </>,
                <>
                  A repair is required when the rate is <strong>over</strong> the applicable rate. A rate exactly at
                  the number is not over it.
                </>,
              ]}
            />
            <p>
              EPA&apos;s page on HFC rules reports a final rule signed on December 4, 2026 that exempts certain transport
              refrigeration units from the HFC leak repair section. If you work on transport refrigeration, read
              EPA&apos;s page before using the 10 percent rate.
            </p>
          </GuideSection>

          <GuideSection id="after" n={4} title="If the rate is over">
            <p>Both rules put the duties on the owner or operator. In the words of the rule text:</p>
            <BulletList
              items={[
                "Leaks must be identified and repaired within 30 days of the refrigerant being added, or 120 days if an industrial process shutdown is required.",
                "A certified technician must do a leak inspection to find the leaks.",
                "Each repair needs an initial verification test and a follow-up verification test.",
                "If the repair does not bring the rate below the applicable rate, the owner or operator must make and carry out a retrofit or retirement plan.",
              ]}
            />
            <p>
              The technician&apos;s part is the service record. The{" "}
              <Link href={`${RESOURCES_FORMS_PATH}/refrigerant-service-record`} className={link}>refrigerant service record</Link>{" "}
              form lists the items the rules name, and the{" "}
              <Link href={`${RESOURCES_FORMS_PATH}/refrigerant-recovery-log`} className={link}>refrigerant recovery log</Link>{" "}
              covers refrigerant recovered from equipment you remove.
            </p>
          </GuideSection>

          <GuideSection id="faq" n={5} title="Questions technicians ask">
            <FaqList items={FAQ} />
          </GuideSection>

          <GuideSection id="sources" n={6} title="Sources">
            <p>
              Read on {SOURCES_CHECKED}. The rule text is from the Code of Federal Regulations, annual edition revised
              as of July 1, 2025; a change made after that date would not show in it.
            </p>
            <SourceList
              sources={[
                {
                  label: "40 CFR 84.102, Definitions: Leak rate",
                  detail: "The annualizing and rolling average methods for HFC appliances, step by step.",
                  href: "https://www.govinfo.gov/link/cfr/40/84?sectionnum=102&year=mostrecent&link-type=pdf",
                },
                {
                  label: "40 CFR 84.106, Leak repair",
                  detail: "The 15-pound size, the January 1, 2026 date, the residential and light commercial exclusion, the 10, 20 and 30 percent rates, and the repair and verification steps.",
                  href: "https://www.govinfo.gov/link/cfr/40/84?sectionnum=106&year=mostrecent&link-type=pdf",
                },
                {
                  label: "40 CFR 82.152, Definitions: Leak rate and Full charge",
                  detail: "The same two methods for appliances with ozone-depleting refrigerant, and the four ways to determine a full charge.",
                  href: "https://www.govinfo.gov/link/cfr/40/82?sectionnum=152&year=mostrecent&link-type=pdf",
                },
                {
                  label: "40 CFR 82.157, Appliance maintenance and leak repair",
                  detail: "The 50-pound size and the 10, 20 and 30 percent rates for appliances with ozone-depleting refrigerant.",
                  href: "https://www.govinfo.gov/link/cfr/40/82?sectionnum=157&year=mostrecent&link-type=pdf",
                },
                {
                  label: "EPA: Regulatory actions for managing HFC use and reuse",
                  detail: "EPA's list of rule changes, including the transport refrigeration final rule signed December 4, 2026.",
                  href: "https://www.epa.gov/hfcs/regulatory-actions-managing-hfc-use-and-reuse",
                },
              ]}
            />
          </GuideSection>
        </GuideLayout>

        <div className="mx-auto mt-10 max-w-6xl space-y-5 px-3 pb-16 sm:px-8">
          <SchoolLinks slugs={["refrigeration-cycle", "supermarket-refrigeration", "complete-chiller-plant"]} />

          <RelatedGrid
            title="Goes with this calculator"
            links={[
              { href: `${RESOURCES_FORMS_PATH}/refrigerant-service-record`, title: "Refrigerant service record", text: "The record a service company hands the owner after adding or removing refrigerant." },
              { href: `${RESOURCES_FORMS_PATH}/refrigerant-recovery-log`, title: "Refrigerant recovery log", text: "The monthly record of refrigerant recovered from equipment you remove." },
              { href: "/resources/epa-608-practice-test/core", title: "EPA 608 Core practice test", text: "The refrigerant rules, recovery and safety as exam questions, with the rule quoted under each answer." },
            ]}
          />
        </div>
      </div>
    </ToolPageShell>
  );
}
