import type { Metadata } from "next";
import Link from "next/link";
import { HomepageNav } from "@/shared/components/homepage/HomepageNav";
import { MarketingFooter } from "@/shared/components/marketing/MarketingFooter";
import { PriceTheCallGame } from "@/shared/components/resources/price-the-call/PriceTheCallGame";
import { BulletList, DataTable, FaqList, type FaqItem, GuideLayout, GuideSection, RelatedGrid } from "@/shared/components/resources/tools/ToolGuide";
import { JsonLdScript } from "@/shared/components/site/JsonLdScript";
import {
  BURDEN,
  CALL_WEEKS_PER_YEAR,
  CALLS,
  callHourCost,
  CARD_FEE,
  costOfCall,
  DAILY_CALLS,
  DEFAULT_TARGET,
  judgePrice,
  ON_CALL_PAY,
  priceForTarget,
  SHOP_DEFAULTS,
} from "@/shared/lib/resources/price-the-call";
import { ARTICLE_AUTHOR } from "@/shared/lib/site/about";
import { PRICE_THE_CALL_PATH } from "@/shared/lib/site/price-the-call-path";
import { buildPublicSocialMetadata, PUBLIC_SITE_NAME, PUBLIC_SITE_ORIGIN } from "@/shared/lib/site/public-site";

/**
 * /price-the-call: the owners' pricing game. The HVAC Lab brings technicians
 * in with something to do; this does the same for shop owners with the
 * question they worry about most. The game is a client component; everything
 * else here is static, and its worked example is computed at build time by
 * the same module the game runs (shared/lib/resources/price-the-call.ts).
 */

const TITLE = "Is Your HVAC Shop Charging Enough? Price 5 Real Service Calls";
const H1 = "Price the call";
const DESCRIPTION =
  "A free pricing game for HVAC shop owners. Enter your shop's numbers, see your true cost for every hour on a call, then price five real calls and see what each one made or lost. No account.";
const PUBLISHED = "2026-12-19T00:00:00.000Z";

export const metadata: Metadata = {
  title: { absolute: TITLE },
  description: DESCRIPTION,
  ...buildPublicSocialMetadata({ path: PRICE_THE_CALL_PATH, title: TITLE, description: DESCRIPTION }),
};

const money = (n: number) => `${n < 0 ? "−" : ""}$${Math.abs(Math.round(n)).toLocaleString("en-US")}`;
const cents = (n: number) => n.toLocaleString("en-US", { style: "currency", currency: "USD" });
const pct = (f: number) => `${Math.round(f * 100)}%`;
const mins = (h: number) => {
  const m = Math.round(h * 60);
  return m < 60 ? `${m} min` : `${Math.floor(m / 60)} hr${m % 60 ? ` ${m % 60} min` : ""}`;
};

const EX = SHOP_DEFAULTS;
const RATE = callHourCost(EX);
const FORGOT_LABEL: Record<string, string> = {
  drive: "Drive time",
  site: "The time on site",
  run: "The supply-house run",
  wait: "Waiting for the coil to thaw",
  helper: "The second tech",
  part: "No part to mark up",
  callback: "Callbacks",
  overtime: "Overtime and on-call pay",
  oncall: "On-call pay",
};
const TUNE_UP = CALLS.find((c) => c.id === "tune-up")!;
const LOW_TUNE_UP = judgePrice(TUNE_UP, EX, 89, DEFAULT_TARGET)!;

const FAQ: readonly FaqItem[] = [
  {
    question: "How much should I charge for an HVAC service call?",
    answer:
      "Enough to cover what the call really costs your shop, plus the profit you want. That cost is the time on the call (driving, working and fetching parts) at your true cost per call hour, plus parts, plus the extras like callbacks and overtime. The game works it out from your own numbers and never compares you with anyone else's prices.",
  },
  {
    question: "Why are drive time and the supply house counted?",
    answer: "Because you pay the tech for them. If the price only covers the time in the yard, the drive comes out of your profit.",
  },
  {
    question: "Why is my own pay a cost?",
    answer:
      "Because the business has to pay it. A shop that only breaks even with the owner working for free isn't breaking even. If you don't pay yourself yet, put in what you should be paid.",
  },
  {
    question: "Does it tell me what to charge?",
    answer:
      "No. It shows what your own costs and your own profit target work out to. Plenty of shops price some calls low on purpose, like tune-ups that lead to repairs and maintenance agreements. That's your decision, made with the cost in front of you.",
  },
  {
    question: "Is my information saved?",
    answer:
      "Only in your own browser, so you can come back to it. Nothing you type is sent to us. If you start an Altair Operating System trial, you can import your prices into its price book from the file the scorecard saves.",
  },
  {
    question: "Are the times and part costs right for my area?",
    answer:
      "They are believable examples, not a standard. Every shop's drive times and supplier prices differ, so treat each call as practice in pricing the whole call. Your own job history is the real answer.",
  },
];

export default function PriceTheCallPage() {
  const url = `${PUBLIC_SITE_ORIGIN}${PRICE_THE_CALL_PATH}`;
  return (
    <div className="relative min-h-dvh bg-white">
      <JsonLdScript
        data={{
          "@context": "https://schema.org",
          "@graph": [
            {
              "@type": "WebApplication",
              name: "Price the Call",
              headline: TITLE,
              description: DESCRIPTION,
              url,
              applicationCategory: "BusinessApplication",
              operatingSystem: "Any web browser",
              isAccessibleForFree: true,
              offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
              datePublished: PUBLISHED,
              author: { "@type": "Person", name: ARTICLE_AUTHOR.name, url: `${PUBLIC_SITE_ORIGIN}${ARTICLE_AUTHOR.href}` },
              publisher: { "@type": "Organization", name: PUBLIC_SITE_NAME, url: PUBLIC_SITE_ORIGIN },
            },
            {
              "@type": "BreadcrumbList",
              itemListElement: [
                { "@type": "ListItem", position: 1, name: "Free tools", item: `${PUBLIC_SITE_ORIGIN}/resources` },
                { "@type": "ListItem", position: 2, name: "Price the Call", item: url },
              ],
            },
            { "@type": "FAQPage", mainEntity: FAQ.map((f) => ({ "@type": "Question", name: f.question, acceptedAnswer: { "@type": "Answer", text: f.answer } })) },
          ],
        }}
      />
      <HomepageNav />
      <main>
        <header className="bg-[radial-gradient(52%_60%_at_78%_20%,rgba(194,160,90,0.16)_0%,transparent_72%),linear-gradient(180deg,#0d110c_0%,#080907_100%)] text-[#c9bfae]">
          <div className="mx-auto max-w-[90rem] px-4 pb-14 pt-24 sm:px-8 sm:pt-28 lg:px-12 lg:pb-20">
            <p className="font-semibold text-[#c2a05a]">For HVAC shop owners</p>
            <h1 className="mt-1 font-[family-name:var(--font-altair-display)] text-[2.6rem] leading-[1.04] text-[#fff9ea] sm:text-6xl">{H1}</h1>
            <p className="mt-3 max-w-2xl text-[17px] leading-relaxed sm:text-lg">
              Price five real service calls against your own shop&apos;s numbers, and see what each one really made you. Free, no account, about three minutes.
            </p>
            <div className="mt-7">
              <PriceTheCallGame />
            </div>
          </div>
        </header>

        <GuideLayout
          eyebrow="About the game"
          title="What a service call really costs your shop"
          nav={[
            { id: "math", label: "How the cost is worked out" },
            { id: "calls", label: "The calls" },
            { id: "not", label: "What it won't do" },
            { id: "faq", label: "Questions" },
          ]}
        >
          <GuideSection id="math" n={1} title="How your true cost per call hour is worked out">
            <p>
              A tech is paid for eight hours but only part of that is on calls. Every paid hour, plus the shop&apos;s costs and your own pay, has to be covered by the hours that are.
            </p>
            <BulletList
              items={[
                <>Tech cost a week = wage × 40 hours × {1 + BURDEN} (payroll taxes, workers&apos; comp and insurance, {pct(BURDEN)})</>,
                <>Shop costs and your pay a week = the monthly totals × 12 ÷ 52, split between your techs</>,
                <>Call hours a week = hours a day on calls × 5</>,
                <>
                  <strong>True cost per call hour</strong> = all of that ÷ call hours a week
                </>,
                <>Cost of a call = time on the call × true cost per call hour + parts + extras (callbacks, overtime, on-call pay of ${ON_CALL_PAY})</>,
                <>Profit = your price − the {pct(CARD_FEE)} card fee − the cost of the call</>,
              ]}
            />
            <figure className="rounded-xl border border-stone-200">
              <figcaption className="bg-stone-50 px-4 py-2.5 text-[13px] text-stone-600">
                The game&apos;s starting shop: {EX.techs} techs at ${EX.wage} an hour, {EX.callHoursPerDay} of 8 hours on calls, {money(EX.shopCostsPerMonth)} shop costs and{" "}
                {money(EX.ownerPayPerMonth)} owner pay a month.
              </figcaption>
              <dl className="divide-y divide-stone-100 text-[15px]">
                {RATE.parts.map((p) => (
                  <div key={p.key} className="flex gap-4 px-4 py-2.5">
                    <dt className="text-stone-700">{p.label}</dt>
                    <dd className="ml-auto tabular-nums text-stone-900">{cents(p.perHour)}</dd>
                  </div>
                ))}
                <div className="flex gap-4 px-4 py-2.5 font-semibold text-stone-900">
                  <dt>True cost per call hour</dt>
                  <dd className="ml-auto tabular-nums">{cents(RATE.total)}</dd>
                </div>
              </dl>
            </figure>
            <p>
              With those numbers, an ${LOW_TUNE_UP.price} tune-up loses {money(-LOW_TUNE_UP.profit)} every time: about {money(-LOW_TUNE_UP.perYear)} a year if each tech runs one a week
              ({CALL_WEEKS_PER_YEAR} weeks). The starting numbers are examples, not industry averages. Put in your own.
            </p>
          </GuideSection>

          <GuideSection id="calls" n={2} title="The five calls, and the cost owners forget on each">
            <p>Every call hides one cost that&apos;s easy to leave out of the price. The last column is for the starting shop at a {pct(DEFAULT_TARGET)} target.</p>
            <DataTable
              head={["Call", "Time on the call", "Part", "Easy to forget", `Price for ${pct(DEFAULT_TARGET)}`]}
              rows={CALLS.map((c) => {
                const cost = costOfCall(c, EX);
                return [c.name, mins(cost.hours), c.part ? money(c.part.cost) : "None", FORGOT_LABEL[c.forgot] ?? c.forgot, money(priceForTarget(cost.total, DEFAULT_TARGET) ?? 0)];
              })}
            />
            <p>
              After the five, there&apos;s a different extra call every day, {DAILY_CALLS.length} in all: {DAILY_CALLS.map((c) => c.name.toLowerCase()).join(", ")}.
            </p>
          </GuideSection>

          <GuideSection id="not" n={3} title="What it won't do">
            <BulletList
              items={[
                <>
                  <strong>Compare you with other shops.</strong> Every number comes from what you enter. Your price should come from your costs and your market, not from a list of
                  someone else&apos;s.
                </>,
                <>
                  <strong>Send your numbers anywhere.</strong> They stay in your browser.
                </>,
                <>
                  <strong>Replace your books.</strong> It is a fast way to see where a price leaks. For your exact costs, use last year&apos;s profit and loss with the{" "}
                  <Link href="/insights/how-to-calculate-hvac-labor-rate" className="font-medium text-[#77591B] underline-offset-4 hover:underline">
                    labor cost workspace
                  </Link>{" "}
                  and your accountant.
                </>,
              ]}
            />
          </GuideSection>

          <GuideSection id="faq" n={4} title="Questions">
            <FaqList items={FAQ} />
          </GuideSection>

          <RelatedGrid
            title="Work out your prices"
            links={[
              { href: "/insights/how-to-calculate-hvac-labor-rate", title: "Labor cost workspace", text: "Your labor rate for the whole crew, line by line." },
              { href: "/resources/flat-rate-price-list", title: "Flat-rate price list", text: "One price per task from your labor rate, printed for the truck." },
              { href: "/resources/calculators/service-call-fee", title: "Service call fee", text: "What to charge at the door, and what a low fee costs a year." },
              { href: "/resources/calculators/callback-cost", title: "Callback cost", text: "What free return trips are costing you every month." },
              { href: "/resources/calculators/maintenance-agreement", title: "Maintenance agreement pricing", text: "What a plan should cost so the visits are paid for." },
              { href: "/hvac-lab", title: "HVAC Lab", text: "For your techs: troubleshoot a gas furnace in the browser." },
            ]}
          />
        </GuideLayout>
        <div className="h-16" />
      </main>
      <MarketingFooter />
    </div>
  );
}
