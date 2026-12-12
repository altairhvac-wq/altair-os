import type { Metadata } from "next";
import Link from "next/link";
import { CalculatorFrame } from "@/shared/components/resources/CalculatorFrame";
import { MarkupMarginCalculator } from "@/shared/components/resources/calc/MarkupMarginCalculator";
import { BulletList } from "@/shared/components/resources/tools/ToolGuide";
import { RESOURCES_FLAT_RATE_PATH, calculatorPath } from "@/shared/lib/resources/catalog";
import { MARKUP_MARGIN_DEFAULTS, calculateMarkupMargin, marginFromMarkup } from "@/shared/lib/resources/markup-margin";
import { buildPublicSocialMetadata } from "@/shared/lib/site/public-site";

const TITLE = "HVAC Markup vs Margin Calculator (With Chart)";
const DESCRIPTION =
  "See the margin your markup really keeps, the price and markup that reach the margin you want, and a markup to margin chart. Free, no sign-up.";

export const metadata: Metadata = {
  title: { absolute: TITLE },
  description: DESCRIPTION,
  ...buildPublicSocialMetadata({ path: calculatorPath("markup-margin"), title: TITLE, description: DESCRIPTION }),
};

const usd = (value: number) => value.toLocaleString("en-US", { style: "currency", currency: "USD" });
const usd0 = (value: number) => value.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
const pct = (fraction: number) => `${(Math.round(fraction * 1000) / 10).toLocaleString("en-US", { maximumFractionDigits: 1 })}%`;

/** The calculator's own defaults through its own function: the page cannot disagree with the tool. */
const EX = MARKUP_MARGIN_DEFAULTS;
const R = calculateMarkupMargin(EX)!;
const T = R.target!;
const link = "font-medium text-[#77591B] underline-offset-4 hover:underline";

export default function MarkupMarginCalculatorPage() {
  return (
    <CalculatorFrame
      slug="markup-margin"
      guideTitle="Markup and margin are not the same number"
      lead={
        <p>
          Markup is what you add to your cost. Margin is what you keep of the price. They describe the same dollars
          against two different numbers, so a {EX.markupPercent}% markup keeps only {pct(R.marginAtMarkup)}. This
          calculator shows the margin your markup really keeps, and the price and markup that reach the margin you
          want.
        </p>
      }
      facts={["No sign-up", "Markup to margin chart", "Share link, save or print"]}
      howToUse={[
        "Enter what one job costs you directly: equipment, materials, the labor to do it, permits and any subcontractor. Leave overhead out.",
        "Enter the markup you add to that cost today. If you multiply cost by 1.5, that is a 50% markup.",
        "Read the margin that markup keeps. It is always lower than the markup.",
        "Enter the margin you want to keep. The calculator gives the price and the markup that reach it, and how far today's price is from it.",
        "Add how many jobs like this you do in a year to see what the difference adds up to.",
      ]}
      inputs={[
        { name: "What the job costs you", text: "The job's direct cost: equipment, materials, the labor to do it, permits, any subcontractor. Overhead (the office, the trucks, your own pay) is not in it; the margin pays for those. For a single part, enter the part's cost." },
        { name: "The markup you add", text: "What you add on top of cost, as a percentage of cost. Price minus cost, divided by cost. Doubling the cost is a 100% markup." },
        { name: "The margin you want to keep", text: "The share of the price left after the job's own costs. Price minus cost, divided by price. It has to cover your overhead and your profit, so it is your overhead as a share of sales plus the profit you want." },
        { name: "Jobs like this a year", text: "Optional. How many jobs of this kind you do in a year, to show what the difference per job adds up to." },
      ]}
      workedExample={{
        setup: `A replacement job that costs ${usd0(EX.jobCost)} in equipment, materials and labor. The owner wants to keep ${EX.targetMarginPercent}% and so adds ${EX.markupPercent}%. The shop does ${EX.jobsPerYear} of these a year. These are the calculator's example values, not industry averages.`,
        rows: [
          { label: "Price at the markup", working: `${usd0(EX.jobCost)} × (1 + ${EX.markupPercent}%)`, value: usd(R.priceAtMarkup) },
          { label: "Left after job costs", working: `${usd(R.priceAtMarkup)} − ${usd0(EX.jobCost)}`, value: usd(R.profitAtMarkup) },
          { label: "Margin that markup keeps", working: `${usd(R.profitAtMarkup)} ÷ ${usd(R.priceAtMarkup)}`, value: pct(R.marginAtMarkup), strong: true },
          { label: `Price that keeps ${EX.targetMarginPercent}%`, working: `${usd0(EX.jobCost)} ÷ (1 − ${EX.targetMarginPercent}%)`, value: usd(T.price), strong: true },
          { label: "Markup that gets there", working: `${EX.targetMarginPercent}% ÷ (1 − ${EX.targetMarginPercent}%)`, value: pct(T.markup) },
          { label: "Difference per job", working: `${usd(T.price)} − ${usd(R.priceAtMarkup)}`, value: usd(T.gapPerJob) },
          { label: "Difference per year", working: `${usd(T.gapPerJob)} × ${EX.jobsPerYear}`, value: usd(T.gapPerYear ?? 0), strong: true },
        ],
        conclusion: `Adding ${EX.markupPercent}% kept ${pct(R.marginAtMarkup)}, not ${EX.targetMarginPercent}%. To keep ${EX.targetMarginPercent}% this shop has to double its cost, a ${pct(T.markup)} markup. At ${usd0(R.priceAtMarkup)} a job it is charging ${usd0(T.gapPerJob)} less than it meant to, ${usd0(T.gapPerYear ?? 0)} over the year.`,
      }}
      guide={[
        {
          id: "difference",
          label: "The difference",
          title: "Why the two numbers are never the same",
          body: (
            <>
              <p>
                Both start from the same dollars: the price minus the cost. Markup divides those dollars by the cost.
                Margin divides them by the price. The price is always the bigger number, so the margin is always the
                smaller percentage.
              </p>
              <BulletList
                items={[
                  <>
                    A <strong>25% markup</strong> keeps a {pct(marginFromMarkup(0.25))} margin.
                  </>,
                  <>
                    A <strong>50% markup</strong> keeps a {pct(marginFromMarkup(0.5))} margin.
                  </>,
                  <>
                    A <strong>100% markup</strong> (doubling your cost) keeps a {pct(marginFromMarkup(1))} margin.
                  </>,
                ]}
              />
              <p>
                The gap grows as the numbers get larger, which is why the mistake costs the most on the biggest jobs.
                The chart in the calculator converts the common markups for your own job cost.
              </p>
            </>
          ),
        },
        {
          id: "which-margin",
          label: "Choosing a margin",
          title: "How to choose the margin to aim for",
          body: (
            <>
              <p>
                The margin on a job has to pay for everything the job itself did not: rent, insurance, office pay,
                trucks, software, your own pay, and then profit. So the margin to aim for comes from your own books,
                not from a rule of thumb.
              </p>
              <BulletList
                items={[
                  <>
                    <strong>Overhead as a share of sales.</strong> On last year&apos;s Profit and Loss, divide everything that
                    is not a direct job cost by total sales. The{" "}
                    <Link href={calculatorPath("break-even")} className={link}>break-even calculator</Link> works from the same
                    numbers.
                  </>,
                  <>
                    <strong>Plus the profit you want.</strong> If overhead takes 35% of sales and you want 15% left, your
                    jobs have to keep 50%.
                  </>,
                  <>
                    <strong>Then check a real job.</strong> The{" "}
                    <Link href={calculatorPath("job-profitability")} className={link}>job profitability calculator</Link> shows
                    what one finished job kept once labor, materials and overhead were counted.
                  </>,
                ]}
              />
              <p>
                Parts and labor are often priced differently. For repair work priced by the task, the{" "}
                <Link href={RESOURCES_FLAT_RATE_PATH} className={link}>HVAC flat-rate pricing builder</Link> prices each task
                from your labor rate and a parts markup.
              </p>
            </>
          ),
        },
      ]}
      formula={[
        "markup               = (price − cost) ÷ cost",
        "margin               = (price − cost) ÷ price",
        "price at a markup    = cost × (1 + markup)",
        "margin from a markup = markup ÷ (1 + markup)",
        "price for a margin   = cost ÷ (1 − margin)",
        "markup for a margin  = margin ÷ (1 − margin)",
        "difference per year  = (price for the margin − price at the markup) × jobs a year",
      ]}
      assumptions={[
        "Cost is the job's direct cost: equipment, materials, labor, permits and subcontract. Overhead is not in it.",
        "The margin shown is a gross margin. Overhead and profit both come out of it.",
        "Sales tax is left out; it is collected for the state and is not part of your price.",
        "The yearly figure assumes every job of this kind has the same cost and would still be sold at the higher price.",
        "Default values are placeholders to show how it works, not industry benchmarks.",
      ]}
      faq={[
        {
          question: "What is the difference between markup and margin?",
          answer:
            "Markup is the profit on a job divided by its cost. Margin is the same profit divided by the price. A job that costs $4,000 and sells for $6,000 has a 50% markup and a 33.3% margin.",
        },
        {
          question: "What markup do I need for a 50% margin?",
          answer:
            "100%. To keep half of the price, the price has to be double the cost. The formula is margin divided by one minus margin: 0.50 ÷ 0.50 = 1.00, or 100%.",
        },
        {
          question: "How do I convert a markup to a margin?",
          answer:
            "Divide the markup by one plus the markup. A 50% markup is 0.50 ÷ 1.50 = 33.3% margin. A 25% markup is 0.25 ÷ 1.25 = 20% margin.",
        },
        {
          question: "How do I price a job for the margin I want?",
          answer:
            "Divide the job's cost by one minus the margin. For a 40% margin on a $4,000 job: $4,000 ÷ 0.60 = $6,666.67. Multiplying the cost by 1.40 would give $5,600 and keep only 28.6%.",
        },
        {
          question: "Does the margin here include overhead?",
          answer:
            "No. It is a gross margin: the price minus the job's own costs. Rent, insurance, office pay, trucks and the owner's pay all come out of it before any of it is profit.",
        },
      ]}
      featureKeys={["estimates", "reports"]}
    >
      <MarkupMarginCalculator />
    </CalculatorFrame>
  );
}
