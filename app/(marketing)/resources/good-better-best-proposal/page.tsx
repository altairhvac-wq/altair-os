import type { Metadata } from "next";
import Link from "next/link";
import { ProposalBuilder } from "@/shared/components/resources/proposal/ProposalBuilder";
import { BulletList, Callout, FaqList, GuideLayout, GuideSection, RelatedGrid, ToolHero, ToolPageShell, ToolStage, type FaqItem } from "@/shared/components/resources/tools/ToolGuide";
import { JsonLdScript } from "@/shared/components/site/JsonLdScript";
import { RESOURCES_ESTIMATE_PATH, RESOURCES_PATH, RESOURCES_PROPOSAL_PATH, calculatorPath } from "@/shared/lib/resources/catalog";
import { ARTICLE_AUTHOR } from "@/shared/lib/site/about";
import { buildPublicSocialMetadata, PUBLIC_SITE_NAME, PUBLIC_SITE_ORIGIN } from "@/shared/lib/site/public-site";
import { buildArticleAuthorStructuredData, buildFaqPageStructuredData } from "@/shared/lib/site/structured-data";

/**
 * /resources/good-better-best-proposal: the three-option proposal builder.
 *
 * The builder is the only client component; the guide and the FAQ are
 * server-rendered. The sample it opens on is made up and says so. Nothing
 * typed into the builder leaves the browser.
 */

const TITLE = "Good Better Best Proposal Template for HVAC (Free)";
const H1 = "Good-better-best proposal builder";
const DESCRIPTION =
  "Build a one-page HVAC proposal with three options side by side: what each includes, the price, and a line to sign. Print it or save a PDF. No sign-up.";
const MODIFIED = { iso: "2026-12-08T00:00:00.000Z", label: "December 8, 2026" } as const;

export const metadata: Metadata = {
  title: { absolute: TITLE },
  description: DESCRIPTION,
  ...buildPublicSocialMetadata({ path: RESOURCES_PROPOSAL_PATH, title: TITLE, description: DESCRIPTION }),
};

const link = "font-medium text-[#77591B] underline-offset-4 hover:underline";

const FAQ: readonly FaqItem[] = [
  {
    question: "What is a good-better-best proposal?",
    answer:
      "It is one proposal that prices the same job three ways: a dependable basic option, a middle option with more comfort or efficiency, and a top option. The customer chooses between your options instead of between you and another company.",
  },
  {
    question: "Why offer three options instead of one price?",
    answer:
      "One price asks a yes-or-no question. Three options ask which one. The customer can see what more money buys, and the shop is not guessing what they can afford. Many customers choose the middle option when it is laid out clearly.",
  },
  {
    question: "How should I price the three options?",
    answer:
      "Price each one from its own cost and the margin you need, not by adding a round number to the one below. The steps between them should match what the customer gets: if the middle option costs a lot more and adds little, nobody chooses it.",
  },
  {
    question: "Which option should I recommend?",
    answer:
      "The one you would put in your own house for that customer's situation, and say why in a sentence. A recommendation that is always the most expensive option stops being believed.",
  },
  {
    question: "Is a proposal the same as an estimate?",
    answer:
      "An estimate is one scope of work with its line items and a total. A good-better-best proposal compares three complete options on one page. Many shops present the proposal first and then write the chosen option up as an estimate or work order.",
  },
];

const NAV = [
  { id: "how-to-use", label: "How to use it" },
  { id: "three-options", label: "Why three options work" },
  { id: "build-options", label: "Building the three options" },
  { id: "presenting", label: "Presenting it" },
  { id: "faq", label: "Questions owners ask" },
];

export default function ProposalBuilderPage() {
  const url = `${PUBLIC_SITE_ORIGIN}${RESOURCES_PROPOSAL_PATH}`;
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
              name: "Good-Better-Best Proposal Builder",
              url: `${url}#proposal`,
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
          crumb="Good-better-best proposal"
          eyebrow="Free tool · Proposal builder"
          title={H1}
          question="Three options on one page, so the customer picks one of yours."
          needs="The job, and for each option the equipment, what it includes and your installed price."
          lead={
            <p>
              A single price gets a yes or a no. Three options get a choice. Type the job and your three options, and
              this builder lays them out side by side on one page with what each includes, what every option includes,
              your recommendation and a line to sign. Print it for the kitchen table or save it as a PDF to email.
            </p>
          }
          updated={MODIFIED}
          facts={["No sign-up", "One page, three options", "Print or save as PDF"]}
          jumpLinks={[
            { href: "#proposal", label: "Open the builder" },
            { href: "#build-options", label: "Building the options" },
            { href: "#faq", label: "FAQ" },
          ]}
        />
      </div>

      <ToolStage>
        <ProposalBuilder />
      </ToolStage>

      <div className="print:hidden">
        <GuideLayout eyebrow="The guide" title="How to build a good-better-best proposal" nav={NAV}>
          <GuideSection id="how-to-use" n={1} title="How to use it">
            <BulletList
              items={[
                "The builder opens on a made-up sample so you can see a finished proposal. Press Start blank, or type over the sample.",
                "Enter your company once. It is kept in this browser for the next proposal.",
                "Enter the customer, the job in one line, the date and how many days the prices hold.",
                "Fill in Good, Better and Best: a name, the equipment, what the option includes and your installed price.",
                "Choose the option you recommend, list what every option includes, add your terms, and print or save as PDF.",
              ]}
            />
            <Callout title="The sample prices are made up">
              They are there to show how the page reads. Price each option from your own costs: the{" "}
              <Link href={calculatorPath("markup-margin")} className={link}>markup vs margin calculator</Link> shows the price that keeps
              the margin you need.
            </Callout>
          </GuideSection>

          <GuideSection id="three-options" n={2} title="Why three options work">
            <p>
              With one price on the table, the customer&apos;s only decision is whether to hire you, and the easiest way
              to feel sure is to call two more companies. With three options, the decision becomes which of yours fits,
              and the comparison happens on your page.
            </p>
            <p>
              It is also more honest. You do not know whether this customer wants the lowest price or the quietest
              system until they see both. Showing all three lets them tell you.
            </p>
          </GuideSection>

          <GuideSection id="build-options" n={3} title="Building the three options">
            <BulletList
              items={[
                <>
                  <strong>Good is a job you are proud of.</strong> It is the dependable option, installed properly. Never
                  build a bad option to make the others look better.
                </>,
                <>
                  <strong>Each step up has to be worth its price.</strong> Say what the extra money buys in the
                  customer&apos;s terms: quieter, more even temperatures, a longer warranty, maintenance included.
                </>,
                <>
                  <strong>Put what is the same on every option in one place.</strong> Removal, permit, start-up and your
                  labor warranty go under Every option includes, so the three columns only show the differences.
                </>,
                <>
                  <strong>Price each option from its cost.</strong> Work out the cost of each one and apply the margin
                  you need. The <Link href={calculatorPath("markup-margin")} className={link}>markup vs margin calculator</Link>{" "}
                  does the arithmetic, and the{" "}
                  <Link href={calculatorPath("job-profitability")} className={link}>job profitability calculator</Link> checks a
                  finished job against it.
                </>,
              ]}
            />
          </GuideSection>

          <GuideSection id="presenting" n={4} title="Presenting it">
            <p>
              Walk through the page from left to right, say which one you recommend and why in one sentence, and then
              stop talking. Leave the page with them if they want to think. A printed proposal with a signature line
              gets a decision far more often than a number said out loud in the driveway.
            </p>
            <p>
              When they choose, write the chosen option up with its line items. The{" "}
              <Link href={RESOURCES_ESTIMATE_PATH} className={link}>estimate builder</Link> does that.
            </p>
          </GuideSection>

          <GuideSection id="faq" n={5} title="Questions owners ask">
            <FaqList items={FAQ} />
          </GuideSection>
        </GuideLayout>

        <div className="mx-auto mt-10 max-w-6xl px-3 pb-16 sm:px-8">
          <RelatedGrid
            title="Goes with this builder"
            links={[
              { href: calculatorPath("markup-margin"), title: "Markup vs margin calculator", text: "The price that keeps the margin you need on each option." },
              { href: RESOURCES_ESTIMATE_PATH, title: "Estimate builder", text: "Write up the option the customer chose, with its line items and a deposit." },
              { href: calculatorPath("maintenance-agreement"), title: "Maintenance agreement pricing calculator", text: "Price the maintenance you include in your top option." },
            ]}
          />
        </div>
      </div>
    </ToolPageShell>
  );
}
