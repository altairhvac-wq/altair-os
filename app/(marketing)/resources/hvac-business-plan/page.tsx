import type { Metadata } from "next";
import Link from "next/link";
import { PlanBuilder } from "@/shared/components/resources/plan/PlanBuilder";
import { BulletList, Callout, FaqList, GuideLayout, GuideSection, RelatedGrid, SourceList, StepList, ToolHero, ToolPageShell, ToolStage, type FaqItem } from "@/shared/components/resources/tools/ToolGuide";
import { JsonLdScript } from "@/shared/components/site/JsonLdScript";
import { RESOURCES_BUSINESS_PLAN_PATH, RESOURCES_GUIDES_PATH, RESOURCES_PATH, calculatorPath } from "@/shared/lib/resources/catalog";
import { ARTICLE_AUTHOR } from "@/shared/lib/site/about";
import { buildPublicSocialMetadata, PUBLIC_SITE_NAME, PUBLIC_SITE_ORIGIN } from "@/shared/lib/site/public-site";
import { buildArticleAuthorStructuredData, buildFaqPageStructuredData } from "@/shared/lib/site/structured-data";

/**
 * /resources/hvac-business-plan: the business plan builder.
 *
 * The builder is the only client component; the guide and the FAQ are
 * server-rendered. The sample it opens on is made up and says so. Nothing
 * typed into the builder leaves the browser, including the Word file, which
 * is written in the page.
 */

const TITLE = "HVAC Business Plan Template: Free and Printable";
const H1 = "HVAC business plan template";
const DESCRIPTION =
  "Build an HVAC business plan step by step: start-up costs, monthly costs, break-even, a first-year forecast and the money you need. Print or save as Word.";
const MODIFIED = { iso: "2026-12-08T00:00:00.000Z", label: "December 8, 2026" } as const;
const SBA_URL = "https://www.sba.gov/business-guide/plan-your-business/write-your-business-plan";

export const metadata: Metadata = {
  title: { absolute: TITLE },
  description: DESCRIPTION,
  ...buildPublicSocialMetadata({ path: RESOURCES_BUSINESS_PLAN_PATH, title: TITLE, description: DESCRIPTION }),
};

const link = "font-medium text-[#77591B] underline-offset-4 hover:underline";

const FAQ: readonly FaqItem[] = [
  {
    question: "What goes in an HVAC business plan?",
    answer:
      "A summary, a description of the company and its owner, who the customers are and who you compete with, the services and how they are priced, how customers will find you, what it costs to open, what it costs to run each month, a sales forecast, and how much money you need. This template covers each one in ten short sections.",
  },
  {
    question: "How long should an HVAC business plan be?",
    answer:
      "For a one- or two-truck company, three to five pages is enough. A lender wants to see that you know your costs, your break-even and how the loan gets repaid. Clear numbers matter more than length.",
  },
  {
    question: "Do I need a business plan if I am not borrowing money?",
    answer:
      "It is still worth an evening. Writing down your monthly costs, your own pay and the number of jobs that covers them tells you whether the business works before you spend your savings on a van.",
  },
  {
    question: "How do I work out the break-even for an HVAC company?",
    answer:
      "Add up what the business costs each month whether or not the phone rings, including your own pay. Divide that by the share of each sales dollar left after parts, materials and job labor. The answer is the sales you need each month; divide it by your average job to get the number of jobs.",
  },
  {
    question: "How much money do I need to start an HVAC business?",
    answer:
      "It depends on what you already own and where you work, so this page does not quote a figure. Add three things: what you buy once to open, the losses in the early months before sales cover costs, and a cushion of a few months of costs. The builder adds them from your own numbers.",
  },
  {
    question: "Will a bank accept this plan?",
    answer:
      "It covers the sections lenders expect, but every lender has its own forms and may ask for more, such as a longer forecast, a personal financial statement or tax returns. Ask the lender what they need before you finish, and have an accountant look over the numbers.",
  },
];

const NAV = [
  { id: "how-to-use", label: "How to use it" },
  { id: "sections", label: "What each section is for" },
  { id: "numbers", label: "How the numbers are worked out" },
  { id: "lender", label: "Before you show it to a lender" },
  { id: "faq", label: "Questions owners ask" },
  { id: "sources", label: "Sources" },
];

export default function BusinessPlanPage() {
  const url = `${PUBLIC_SITE_ORIGIN}${RESOURCES_BUSINESS_PLAN_PATH}`;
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
              name: "HVAC Business Plan Builder",
              url: `${url}#plan`,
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
          crumb="HVAC business plan"
          eyebrow="Free tool · Business plan"
          title={H1}
          question="A plan you can hand to a bank, in seven short steps."
          needs="Quotes for what you need to buy, your monthly bills, and a guess at how many jobs a month you can do."
          lead={
            <p>
              Answer seven short steps and this page writes the plan: who you serve, what you charge, what it costs to
              open, what it costs to run, the number of jobs that covers it, a first-year forecast and the money you
              need. Print it, save it as a PDF, or download a Word file with your own words and numbers in it.
            </p>
          }
          updated={MODIFIED}
          facts={["No sign-up", "Does the arithmetic for you", "Print, PDF or Word"]}
          jumpLinks={[
            { href: "#plan", label: "Open the builder" },
            { href: "#numbers", label: "How the numbers work" },
            { href: "#faq", label: "FAQ" },
          ]}
        />
      </div>

      <ToolStage>
        <PlanBuilder />
      </ToolStage>

      <div className="print:hidden">
        <GuideLayout eyebrow="The guide" title="How to write an HVAC business plan" nav={NAV}>
          <GuideSection id="how-to-use" n={1} title="How to use it">
            <BulletList
              items={[
                "The builder opens on a made-up sample so you can see a finished plan. Press Start blank when you are ready.",
                "Work through the seven steps in order. Each one fills a part of the plan on the right as you type.",
                "The three boxes at the top update as you go: your break-even, your first year, and the money you need to open.",
                "Print it or save it as a PDF, or press Word file to get a document you can keep editing.",
                "Want it on paper? Press Start blank and print. Every empty answer prints as lines to write on.",
              ]}
            />
            <Callout title="The sample numbers are invented">
              They show how a finished plan reads. They are not a cost guide and not industry figures. Every amount in
              your plan should come from a real quote, a real bill or your own records.
            </Callout>
          </GuideSection>

          <GuideSection id="sections" n={2} title="What each section is for">
            <p>
              The U.S. Small Business Administration lists the sections of a traditional business plan as an executive
              summary, company description, market analysis, organization and management, service or product line,
              marketing and sales, funding request and financial projections. This template covers the same ground in
              plain words:
            </p>
            <StepList
              steps={[
                { title: "Summary", text: "The whole plan in three or four sentences. Most readers decide here whether to read on, so write it last." },
                { title: "The company", text: "Who owns it, how it is set up, the licenses you hold and who does the work." },
                { title: "Customers and the market", text: "Who you serve, who else serves them, and why they will call you." },
                { title: "Services and pricing", text: "What you sell, your hourly rate and service call fee, and how a job is priced." },
                { title: "Marketing and sales", text: "The few things you will really do to make the phone ring." },
                { title: "Goals", text: "What you will have reached by set dates, in numbers you can check." },
                { title: "Start-up costs", text: "Everything you buy once before the first call." },
                { title: "Monthly costs and break-even", text: "What a month costs, including your own pay, and the jobs it takes to cover it." },
                { title: "First-year forecast", text: "Sales, costs and profit for each quarter of the first year." },
                { title: "Money needed", text: "Start-up costs, the early shortfall and a cushion, less the cash you put in." },
              ]}
            />
          </GuideSection>

          <GuideSection id="numbers" n={3} title="How the numbers are worked out">
            <p>The builder uses four pieces of arithmetic. None of them needs a spreadsheet.</p>
            <BulletList
              items={[
                <>
                  <strong>Monthly costs.</strong> Your monthly bills plus your own pay. This is what the business costs
                  before a single job is done.
                </>,
                <>
                  <strong>Break-even.</strong> Each job keeps only part of its price, because parts, materials and job
                  labor come out first. Monthly costs divided by the share you keep is the sales you need each month.
                  Divide that by your average job and you have the number of jobs. The{" "}
                  <Link href={calculatorPath("break-even")} className={link}>break-even calculator</Link> goes deeper.
                </>,
                <>
                  <strong>The first year.</strong> For each quarter: jobs a month times your average job times three
                  months is sales. Take out job costs and three months of monthly costs, and what is left is that
                  quarter&apos;s profit or loss.
                </>,
                <>
                  <strong>Money needed.</strong> Start-up costs, plus the deepest point the early losses reach, plus a
                  cushion of a few months of costs. Take away the cash you are putting in and the rest is what you need
                  to borrow or raise.
                </>,
              ]}
            />
            <p>
              Two numbers do most of the work, so get them right. Your hourly rate comes from the{" "}
              <Link href="/insights/how-to-calculate-hvac-labor-rate" className={link}>labor rate calculator</Link>, and the
              share of each job that goes to job costs comes from the{" "}
              <Link href={calculatorPath("job-profitability")} className={link}>job profitability calculator</Link>.
            </p>
          </GuideSection>

          <GuideSection id="lender" n={4} title="Before you show it to a lender">
            <BulletList
              items={[
                "Ask the lender what they want first. Many have their own forms and may ask for a longer forecast, tax returns or a personal financial statement.",
                "Be able to say where every number came from: a quote, a bill, or your records from the job you have now.",
                "Start the forecast slow. A plan that is full from the first month is not believed.",
                "Pay yourself in the plan. A lender knows you have to eat, and a plan with no owner pay hides the real cost.",
                "Have an accountant read the numbers before anyone else does.",
              ]}
            />
            <Callout title="A plan is not advice">
              This template is for planning and education. It is not financial, tax or legal advice, and it does not
              promise that a lender will approve a loan.
            </Callout>
          </GuideSection>

          <GuideSection id="faq" n={5} title="Questions owners ask">
            <FaqList items={FAQ} />
          </GuideSection>

          <GuideSection id="sources" n={6} title="Sources">
            <SourceList
              sources={[
                {
                  label: "U.S. Small Business Administration: Write your business plan",
                  detail: "The sections of a traditional business plan named on this page. Read December 8, 2026.",
                  href: SBA_URL,
                },
              ]}
            />
          </GuideSection>
        </GuideLayout>

        <div className="mx-auto mt-10 max-w-6xl px-3 pb-16 sm:px-8">
          <RelatedGrid
            title="Goes with this plan"
            links={[
              { href: "/insights/how-to-calculate-hvac-labor-rate", title: "Labor rate calculator", text: "The hourly rate your plan is built on, from your own costs." },
              { href: calculatorPath("break-even"), title: "Break-even calculator", text: "How many jobs a month before the business stops losing money." },
              { href: RESOURCES_GUIDES_PATH, title: "Build your HVAC business, step by step", text: "Every guide and tool a new owner needs, in order." },
            ]}
          />
        </div>
      </div>
    </ToolPageShell>
  );
}
