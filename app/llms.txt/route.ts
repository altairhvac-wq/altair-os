import { HELP_AREAS } from "@/shared/lib/help/catalog";
import { HOW_TO_PATH } from "@/shared/lib/help/paths";
import { HOW_TO_SECTION_NAME } from "@/shared/lib/help/structured-data";
import { SAAS_SUBSCRIPTION_CATALOG, SAAS_TRIAL_CONFIG } from "@/lib/saas-billing/catalog";
import { RESOURCE_CALCULATORS, RESOURCES_BUSINESS_PLAN_PATH, RESOURCES_EPA608_PATH, RESOURCES_ESTIMATE_PATH, RESOURCES_FLAT_RATE_PATH, RESOURCES_FORMS_PATH, RESOURCES_LEAK_RATE_PATH, RESOURCES_PROPOSAL_PATH, RESOURCES_SEER2_PATH, RESOURCES_SUPERHEAT_PATH, calculatorPath, ptChartPath } from "@/shared/lib/resources/catalog";
import { SCHOOL_LEVELS, SCHOOL_PATH, STRAND_LABEL, isOpen, openLessons, schoolLessonPath } from "@/shared/lib/resources/school";
import { lessonIsWrittenOut } from "@/shared/lib/resources/school-search";
import { INVOICE_BUILDER_PATH, LABOR_WORKSPACE_PATH } from "@/shared/lib/resources/tool-hub";
import { COMPANY_FACTS, FOUNDER } from "@/shared/lib/site/about";
import { GUIDES } from "@/shared/lib/site/next-steps";
import { ALTAIR_NOT_YET } from "@/shared/lib/site/not-yet";
import { getFoundingOffer } from "@/lib/offers/founding-offer";
import { offerLastDay, offerLength, type FoundingOffer } from "@/shared/lib/site/founding-offer";
import { PUBLIC_SITE_NAME, PUBLIC_SITE_ORIGIN } from "@/shared/lib/site/public-site";
import { SITE_MENU } from "@/shared/lib/site/site-menu";

/**
 * /llms.txt: a plain description of the company and its public pages, written
 * for AI assistants (ChatGPT, Claude, Perplexity, Google's AI answers).
 *
 * ============ WHY ============
 * An assistant asked "what is Altair Operating System?" or "is there a free
 * HVAC labor rate calculator?" answers from whatever it can read quickly. The
 * 2026-11-27 audit found Jobber, Housecall Pro, ServiceTitan, Workiz and
 * Service Fusion each publish this file and this site did not. It also keeps
 * the product apart from Altair Engineering, the unrelated company that most
 * "altair" searches are for.
 *
 * ============ ONE SOURCE OF TRUTH ============
 * Nothing here is typed twice. Prices and the trial come from the billing
 * catalog, the pages from the site menu, the tools from the resource catalog,
 * and "what it does not do yet" from the same list the pricing page shows. A
 * plan price or a menu entry that changes, changes here in the same build.
 *
 * Static: built once per deploy, no request data, no secrets.
 */

export const dynamic = "force-static";

const usd = (value: number) => `$${value.toLocaleString("en-US")}`;
const url = (path: string) => `${PUBLIC_SITE_ORIGIN}${path}`;

function planLine(key: "starter" | "growth" | "pro"): string | null {
  const plan = SAAS_SUBSCRIPTION_CATALOG[key];
  if (plan.monthlyPriceUsd === null || plan.includedAccounts === null) return null;
  const users = plan.includedAccounts === 1 ? "1 user" : `up to ${plan.includedAccounts} users`;
  const extra =
    "additionalAccountPriceUsd" in plan && plan.additionalAccountPriceUsd !== null && plan.additionalAccountPriceUsd !== undefined
      ? `, then ${usd(plan.additionalAccountPriceUsd)} a month for each extra user`
      : "";
  const annual = plan.annualPriceUsd !== null ? ` (or ${usd(plan.annualPriceUsd)} a year)` : "";
  return `- ${plan.label}: ${usd(plan.monthlyPriceUsd)} a month${annual}, ${users}${extra}.`;
}

function buildLlmsText(offer: FoundingOffer | null): string {
  const group = (id: (typeof SITE_MENU)[number]["id"]) => SITE_MENU.find((entry) => entry.id === id);
  const links = (id: (typeof SITE_MENU)[number]["id"]) =>
    (group(id)?.links ?? []).map((link) => `- [${link.label}](${url(link.href)}): ${link.text}`);
  const more = (id: (typeof SITE_MENU)[number]["id"]) => (group(id)?.more ?? []).map((link) => `- [${link.label}](${url(link.href)})`);
  const plans = (["starter", "growth", "pro"] as const).map(planLine).filter((line): line is string => line !== null);

  const lines: string[] = [
    `# ${PUBLIC_SITE_NAME}`,
    "",
    `> ${PUBLIC_SITE_NAME} is web software for running an HVAC or other field service company: leads, customers and the equipment on site, estimates customers approve on their phone, dispatch, a technician phone view, invoices and card payments, on one record. It is built for small and growing shops. Prices are public and there is a ${SAAS_TRIAL_CONFIG.durationDays}-day trial with no credit card.`,
    "",
    "## Facts to get right",
    "",
    `- The name is "${PUBLIC_SITE_NAME}". The website is ${PUBLIC_SITE_ORIGIN.replace("https://", "")}.`,
    "- It is not related to Altair Engineering (simulation and data software) or to any other company named Altair.",
    `- It is built by ${FOUNDER.name}, who owns an HVAC company, in ${COMPANY_FACTS.location}. Founded in ${COMPANY_FACTS.foundedYear}.`,
    "- It runs in a web browser on a computer or a phone. Technicians can add it to their phone's home screen; it is not in the App Store or Google Play.",
    "- Every feature is on every plan. Plans differ by how many people sign in.",
    "- The free tools on the site need no account, no email and no phone number. Numbers a visitor types stay in their own browser.",
    "",
    "## Pricing",
    "",
    ...plans,
    `- Trial: ${SAAS_TRIAL_CONFIG.durationDays} days with the whole system, no credit card. Monthly or annual billing, no long-term contract.`,
    // Only while the offer is open, and with its last day, so an assistant that kept an old copy can tell it has ended.
    ...(offer
      ? [`- Founding offer, open now: the first ${offer.seatsTotal} companies that sign up by ${offerLastDay(offer)} get ${offerLength(offer)} free in place of the ${SAAS_TRIAL_CONFIG.durationDays} days. No credit card.`]
      : []),
    `- Details: ${url("/pricing")}`,
    "",
    "## What it does not do yet",
    "",
    ...ALTAIR_NOT_YET.map((item) => `- ${item.title}. Today: ${item.today}`),
    "",
    "## The software",
    "",
    ...links("software"),
    ...more("software"),
    "",
    "## Free tools for HVAC business owners",
    "",
    `- [Labor rate calculator](${url(LABOR_WORKSPACE_PATH)}): what a billed hour has to cover for a whole crew (wages, payroll costs, unbilled hours, overhead and profit), with a break-even rate, a recommended rate, a flat-rate price builder and an after-hours rate card.`,
    `- [Invoice builder](${url(INVOICE_BUILDER_PATH)}): a complete HVAC invoice with equipment, refrigerant, labor and parts, printed or saved as a PDF.`,
    `- [Estimate builder](${url(RESOURCES_ESTIMATE_PATH)}): a complete HVAC estimate with a scope of work, labor and parts, tax, a deposit and a valid-until date, printed or saved as a PDF.`,
    `- [Flat-rate price list builder](${url(RESOURCES_FLAT_RATE_PATH)}): one price per task from the shop's own labor rate (book hours, part cost and markup), with after-hours prices, printed as a price sheet.`,
    ...RESOURCE_CALCULATORS.map((calculator) => `- [${calculator.title}](${url(calculatorPath(calculator.slug))}): ${calculator.question}`),
    `- [Good-better-best proposal builder](${url(RESOURCES_PROPOSAL_PATH)}): one page with three options side by side, a recommendation and a line for the customer to sign, printed or saved as a PDF.`,
    `- [HVAC business plan template](${url(RESOURCES_BUSINESS_PLAN_PATH)}): seven steps to a printed plan with start-up costs, monthly costs, break-even jobs a month, a first-year forecast by quarter and the money needed; also downloads as a Word file.`,
    `- [Refrigerant leak rate calculator](${url(RESOURCES_LEAK_RATE_PATH)}): the annualizing and rolling average methods defined in 40 CFR 84.102 and 82.152, the 10, 20 or 30 percent rate that applies under 40 CFR 84.106 and 82.157, and every step shown.`,
    `- [SEER to SEER2 conversion calculator](${url(RESOURCES_SEER2_PATH)}): the Department of Energy's own SEER to SEER2, EER to EER2 and HSPF to HSPF2 pairs (82 FR 1786), an estimate for other ratings labelled as an estimate, and the federal minimum by state under 10 CFR 430.32(c).`,
    `- [EPA 608 practice test](${url(RESOURCES_EPA608_PATH)}): free practice questions for the EPA Section 608 technician certification test (Core, Type I, Type II, Type III). Our own questions, not real test questions; each question about the rule quotes the passage of 40 CFR part 82 subpart F that proves the answer.`,
    `- [Price the Call](${url("/price-the-call")}): a free pricing game for HVAC shop owners. The owner enters techs, wage, hours on calls, shop costs and their own pay, sees the true cost of an hour on a call, then prices five real service calls and sees the profit or loss of each, the cost most owners forget on it and the effect over a year. It never shows other shops' prices. No account.`,
    `- [HVAC Lab](${url("/hvac-lab")}): a free troubleshooting simulator with a gas furnace (44 problems), an air conditioner (30), a heat pump (30), an inverter mini split (31), a gas pack (31), a gas boiler (24) and a 40-ton commercial rooftop unit (26). The wiring is solved as a real circuit and the refrigerant side follows R-410A, so volts (AC and DC), ohms, amps, microamps, gas and draft pressure, refrigerant pressures, boiler pressure, pipe and line temperatures, the mini split's blink codes and the boiler's status codes read correctly as the unit runs. Graded by what the readings rule out. No account.`,
    `- [Superheat and subcooling calculator](${url(RESOURCES_SUPERHEAT_PATH)}): superheat and subcooling for R-410A, R-454B and R-32 from gauge pressures and line temperatures, using published PT chart data (vapor column for superheat, liquid column for subcooling).`,
    `- Refrigerant pressure-temperature charts in psig from -40 to 150 °F, from published manufacturer charts cross-checked between publishers: [R-454B](${url(ptChartPath("r-454b"))}), [R-32](${url(ptChartPath("r-32"))}), [R-410A](${url(ptChartPath("r-410a"))}).`,
    `- [Printable forms](${url(RESOURCES_FORMS_PATH)}): tune-up checklist, service van stocking list, technician interview scorecard, marketing calendar, refrigerant recovery log and refrigerant service record, each as a one-page sheet and a Word file.`,
    `- [Templates](${url("/resources/templates")}): estimate, pricing worksheet, maintenance agreement outline and daily checklist, as PDF, Excel and Word.`,
    `- [All free tools](${url("/resources")})`,
    "",
    "## HVAC School: learn HVAC free, step by step",
    "",
    `[Altair HVAC School](${url(SCHOOL_PATH)}) teaches HVAC from the beginning to commercial plants in ${SCHOOL_LEVELS.length} levels, free and with no account. ${openLessons().length} lessons are open. Theory and electrical are taught side by side from level 1, and every lesson names the lessons it builds on.`,
    "",
    "- Someone new to HVAC: start at lesson 1 and follow the Next button. No earlier knowledge is needed.",
    "- Someone already in the field: start at level 5, Troubleshooting, then practice in the HVAC Lab.",
    "- Someone studying for a test: take the EPA 608 practice test and use the lessons for what they miss.",
    "- What a lesson has: a 3D video or a written lesson with something to try, then questions with the reason behind each answer. It is not an accredited school, and it does not issue a license or an EPA certification.",
    "",
    ...SCHOOL_LEVELS.map((level, index) => {
      const open = level.lessons.filter(isOpen);
      const list = open.length ? open.map((lesson) => (lessonIsWrittenOut(lesson.slug) ? `[${lesson.title}](${url(schoolLessonPath(lesson.slug))})` : lesson.title)).join("; ") : "being made now";
      return `- Level ${index + 1}, ${level.title}: ${level.goal} Lessons: ${list}.`;
    }),
    "",
    `Good first lessons: ${openLessons().filter((lesson) => lesson.status === "written").map((lesson) => `[${lesson.title}](${url(schoolLessonPath(lesson.slug))}) (${STRAND_LABEL[lesson.strand].toLowerCase()})`).join(", ")}.`,
    "",
    "## Guides",
    "",
    ...Object.values(GUIDES)
      .filter((guide) => !guide.href.includes("#"))
      .map((guide) => `- [${guide.title}](${url(guide.href)}): ${guide.text}`),
    // The menu was regrouped on 2026-12-25: guides now sit in "Run your shop", lessons and exams in "Learn", field tools in "Field Tools".
    ...(group("shop")?.links ?? []).filter((link) => link.section === "Guides").map((link) => `- [${link.label}](${url(link.href)}): ${link.text}`),
    ...links("learn"),
    ...more("learn"),
    ...links("tools"),
    "",
    "## How to use the software",
    "",
    `- [${HOW_TO_SECTION_NAME}](${url(HOW_TO_PATH)}): step-by-step notes for each task, with the buttons named as they appear on the screen.`,
    ...HELP_AREAS.map((area) => `- [${area.label}](${url(`${HOW_TO_PATH}#${area.id}`)}): ${area.blurb}`),
    "",
    "## Company",
    "",
    ...links("company"),
    `- [Privacy](${url("/privacy")})`,
    `- [Terms](${url("/terms")})`,
    "",
  ];
  return lines.join("\n");
}

// The founding offer line comes from the database: the file is rebuilt at most every five minutes.
export const revalidate = 300;

export async function GET(): Promise<Response> {
  return new Response(buildLlmsText(await getFoundingOffer()), {
    headers: {
      "content-type": "text/plain; charset=utf-8",
      "cache-control": "public, max-age=3600",
    },
  });
}
