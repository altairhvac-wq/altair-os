import Image from "next/image";
import Link from "next/link";
import { ArrowRight, ExternalLink } from "lucide-react";
import type { CSSProperties, ReactNode } from "react";
import { MarketingFooter } from "@/shared/components/marketing/MarketingFooter";
import { PRICING_FACTS, formatUsd, pricedPlans } from "@/shared/lib/pricing/plan-calculator";
import { RESOURCES_PATH } from "@/shared/lib/resources/catalog";
import { EPA608_QUESTIONS } from "@/shared/lib/resources/exam-prep/epa608-questions";
import { PRACTICE_QUESTIONS } from "@/shared/lib/resources/exam-prep/questions";
import { SCHOOL_LEVELS, SCHOOL_PATH, isOpen, openLessons, schoolLessonPath } from "@/shared/lib/resources/school";
import { FIRST_TIME_PATH, INTERACTIVE_TOOL_COUNT, LABOR_WORKSPACE_PATH, hubTool } from "@/shared/lib/resources/tool-hub";
import { YOUTUBE_CHANNELS } from "@/shared/lib/resources/youtube-feed";
import { ABOUT_PATH, COMPANY_FACTS, FOUNDER, FOUNDER_PHOTO, SOFTWARE_HOME_PATH } from "@/shared/lib/site/about";
import { BAND, GOLD_BUTTON, GOLD_PRIMARY_BUTTON, LIGHT_SECONDARY_BUTTON, TONE } from "@/shared/lib/site/bands";
import { FOUNDING_OFFER_HREF, offerButtonLabel, offerLastDay, offerLength, offerSeatsLeft, offerShowsSeatCount, type FoundingOffer } from "@/shared/lib/site/founding-offer";
import { HOME_JOB_STOPS, HOME_LAB_UNITS, HOME_PICTURES, homeIndexColumn, homeOwnerGroups, type HomePicture } from "@/shared/lib/site/home-page";
import { HVAC_LAB_PATH } from "@/shared/lib/site/hvac-lab-path";
import { SITE_MENU, SITE_MENU_PRICING } from "@/shared/lib/site/site-menu";
import { TOOL_CATALOG } from "@/shared/lib/store/catalog";
import { TOOLS_PATH } from "@/shared/lib/store/paths";
import { DIRECTORY_LIST_PATH, DIRECTORY_PATH } from "@/shared/types/directory";
import { HomepageNav } from "./HomepageNav";
import { HomeJobFlowMotion } from "./HomeJobFlowMotion";
import { HomeShowcase } from "./HomeShowcase";
import { HomeSoftwareStickyBar } from "./HomeSoftwareStickyBar";

/**
 * The home page: the front door for everyone in HVAC.
 *
 * ============ WHY (owner's brief, 2026-12-27) ============
 * "Showcase everything Altair has on one homepage without turning it into a link dump. One front door, four rooms,
 * proof in numbers, real screens instead of icon cards." His diagnosis of the page this replaces: the headline
 * promised "Learn it. Practice it. Run the shop." but the body showed only the technician's side; the software had
 * "no job flow, no screens, no price, no trial CTA in body"; the free owner tools, the directory and the channels were
 * in the footer only; and the body read plain, with text-only cards and a narrow column.
 *
 * ============ HOW IT WORKS ============
 * One headline with real screens beside it and five counted numbers under it. Then four doors, one for each reason
 * somebody comes. Then every room gets its own band, so nothing a visitor might want is only in the footer: a tabbed
 * showcase, the software (one job in five stops, with the price and the trial in plain sight), what is free for
 * techs, what is free for owners, the directory, who builds it, an index of everything, and one closing ask for each
 * of the two audiences.
 *
 * The two-door question of the earlier page ("I work on equipment" / "I run a shop") hid one side behind a button.
 * Both sides are on the page now, each door opening onto its own band.
 *
 * ============ THE LOOK ============
 * Built from shared/lib/site/bands.ts: dark, warm-cream and premium-gold bands with the landing page's own headline
 * sizes (owner, 2026-12-25: a white page with a 64 px headline "doesn't look as good as our previous landing page").
 * The brief keeps that: "Keep the current hero style... Do not redesign the brand. Fix density and empty space." Gold
 * is for the flow line, the numbers and each band's one main button.
 *
 * ============ EVERY NUMBER IS COUNTED ============
 * Lessons, levels, tools, questions, free business tools, plan prices and the sign-up offer all come from the lists
 * and the database their own pages read. The Lab's units are checked against the Lab by scripts/verify-home-page.mjs.
 * Nothing here is typed in. The pictures are real screens (shared/lib/site/home-page.ts says where each came from).
 */

const wrap = "mx-auto max-w-7xl";
const pad = "px-5 py-12 sm:px-8 sm:py-16";
const darkRing = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c2a05a]/70 focus-visible:ring-offset-2 focus-visible:ring-offset-[#080907]";
const lightRing = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#a4823a]/60 focus-visible:ring-offset-2 focus-visible:ring-offset-[#f5efe3]";
const eyebrow = "text-[11px] font-semibold uppercase tracking-[0.18em]";
const h2 = "ah-hero-display text-[1.7rem] font-normal leading-[1.12] tracking-[-0.01em] sm:text-[2.1rem]";
const h3 = "ah-hero-display text-[1.35rem] font-normal leading-[1.15] tracking-[-0.005em] sm:text-[1.5rem]";
const darkOutlineButton = `inline-flex min-h-12 items-center justify-center gap-2 rounded-lg border border-[rgba(230,227,220,0.25)] px-6 py-3.5 text-sm font-semibold text-[#f3ebdd] transition-colors hover:border-[#c2a05a] ${darkRing}`;
/** The filled button on a cream band, for a door that is not the page's main ask. */
const inkButton = `inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-[#14120e] px-5 py-3 text-sm font-semibold text-[#fff9ea] transition-colors hover:bg-[#2a2620] ${lightRing}`;
/** A real screen on a dark band: a thin gold edge and a warm glow under it. */
const darkFrame = "rounded-xl border border-[rgba(194,160,90,0.32)] shadow-[0_30px_70px_-30px_rgba(0,0,0,0.95),0_0_80px_-30px_rgba(194,160,90,0.45)]";
/** A card that answers a hover: a slight lift and a gold edge (the brief's one motion rule for cards). */
const lift = "transition-[transform,border-color,box-shadow] duration-200 hover:-translate-y-0.5 motion-reduce:transition-none motion-reduce:hover:translate-y-0";
const freeTag = "rounded-full border border-emerald-700/25 bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-800";
const paidTag = "rounded-full border border-[#a4823a]/40 bg-[#f6ecd2] px-2 py-0.5 text-[11px] font-semibold text-[#5f4612]";

function Shot({ picture, sizes, className = "", priority = false }: { readonly picture: HomePicture; readonly sizes: string; readonly className?: string; readonly priority?: boolean }) {
  return <Image src={picture.src} alt={picture.alt} width={picture.width} height={picture.height} sizes={sizes} quality={90} priority={priority} className={className} />;
}

/** A link that is in the site's own menu, with the menu's own words. A link that has left the menu fails the build here, not on the page. */
function menuLink(href: string, label?: string): { readonly href: string; readonly label: string } {
  for (const group of SITE_MENU) {
    const found = group.links.find((l) => l.href === href) ?? group.more?.find((l) => l.href === href);
    if (found) return { href, label: label ?? found.label };
  }
  if (href === SITE_MENU_PRICING.href) return { href, label: label ?? SITE_MENU_PRICING.label };
  throw new Error(`The home page links to ${href}, which is not in the site menu.`);
}

type Door = { readonly who: string; readonly tag: "free" | "paid"; readonly picture: HomePicture; readonly at: string; readonly links: readonly { readonly href: string; readonly label: string }[]; readonly cta: { readonly href: string; readonly label: string; readonly track: string } };

/** Ids the two small client pieces look for (HomeJobFlowMotion, HomeSoftwareStickyBar). `software` is also the band's link target. */
const JOB_FLOW_ID = "home-job-flow";
const SOFTWARE_BAND_ID = "software";
const SOFTWARE_TRIAL_ID = "home-software-trial";

export function FrontDoor({ offer, directoryCount }: { readonly offer: FoundingOffer | null; /** Published listings, or null when the directory could not be read. */ readonly directoryCount: number | null }) {
  const lessons = openLessons().length;
  const levels = SCHOOL_LEVELS.length;
  const firstLesson = SCHOOL_LEVELS[0].lessons.find(isOpen);
  const levelOne = firstLesson ? schoolLessonPath(firstLesson.slug) : SCHOOL_PATH;
  const tools = TOOL_CATALOG.length;
  const utahQuestions = PRACTICE_QUESTIONS.length;
  const epaQuestions = EPA608_QUESTIONS.length;
  const fieldTools = SITE_MENU.find((g) => g.id === "tools")?.links.filter((l) => l.section === "On the job") ?? [];
  const plans = pricedPlans();
  const fromPrice = plans.length ? Math.min(...plans.map((plan) => plan.monthlyPriceUsd)) : null;
  const trialWords = offer ? `${offerLength(offer)} free, no credit card` : `${PRICING_FACTS.trialDays} days free, no credit card`;
  const trialButton = offer ? offerButtonLabel(offer) : `Start ${PRICING_FACTS.trialDays}-day free trial`;
  const firstPath = FIRST_TIME_PATH.map((step) => ({ ...step, tool: hubTool(step.toolId) }));
  const firstPathMinutes = firstPath.reduce((sum, step) => sum + step.tool.minutes, 0);
  const ownerGroups = homeOwnerGroups(["Price your work", "Pay your team", "Get paid", "Plan the business"]);

  const proof: readonly { readonly n: number; readonly label: string; readonly href: string; readonly track: string }[] = [
    { n: lessons, label: "free lessons", href: SCHOOL_PATH, track: "home-proof-lessons" },
    { n: HOME_LAB_UNITS.length, label: "units to troubleshoot", href: HVAC_LAB_PATH, track: "home-proof-lab" },
    { n: tools, label: "tools reviewed", href: TOOLS_PATH, track: "home-proof-tools" },
    { n: INTERACTIVE_TOOL_COUNT, label: "free business tools", href: RESOURCES_PATH, track: "home-proof-business" },
    { n: utahQuestions, label: "Utah exam questions", href: "/utah/practice-exam", track: "home-proof-utah" },
  ];

  const doors: readonly Door[] = [
    {
      who: "I am learning HVAC",
      tag: "free",
      picture: HOME_PICTURES.school,
      at: "object-left",
      links: [menuLink(SCHOOL_PATH), menuLink(HVAC_LAB_PATH), menuLink("/resources/epa-608-practice-test")],
      cta: { href: levelOne, label: "Start Level 1", track: "home-door-learn" },
    },
    {
      who: "I am on the equipment",
      tag: "free",
      picture: HOME_PICTURES.superheat,
      at: "object-left-top",
      links: [menuLink("/resources/superheat-subcooling-calculator", "Superheat calculator"), menuLink("/resources/pt-chart/r-454b", "PT charts"), menuLink(TOOLS_PATH)],
      cta: { href: "/resources/superheat-subcooling-calculator", label: "Open field tools", track: "home-door-field" },
    },
    {
      who: "I own the shop and need numbers",
      tag: "free",
      picture: HOME_PICTURES.labor,
      at: "object-top",
      links: [menuLink(LABOR_WORKSPACE_PATH, "Labor rate"), menuLink("/resources/calculators/break-even"), menuLink("/insights/hvac-invoice-template")],
      cta: { href: RESOURCES_PATH, label: "Run my numbers, free", track: "home-door-numbers" },
    },
    {
      who: "I own the shop and need a system",
      tag: "paid",
      picture: HOME_PICTURES.dispatch,
      at: "object-left-top",
      links: [menuLink("/hvac-dispatch-software"), menuLink("/hvac-estimating-software"), menuLink("/hvac-invoicing-software")],
      cta: { href: SOFTWARE_HOME_PATH, label: "See the software", track: "home-door-software" },
    },
  ];

  const panel = (picture: HomePicture, text: string, cta: ReactNode, href: string, track: string, at = "object-left-top") => (
    <div className={`grid h-full gap-x-8 gap-y-4 p-4 sm:p-5 lg:grid-cols-[minmax(0,3fr)_minmax(0,1.25fr)] lg:items-center ${TONE.dark.card}`}>
      <Link href={href} data-track={`${track}-picture`} className={`block overflow-hidden rounded-xl ${darkRing}`}>
        <Shot picture={picture} sizes="(min-width: 1024px) 52rem, (min-width: 640px) 90vw, 80vw" className={`aspect-[16/10] w-full object-cover ${at} ${darkFrame}`} />
      </Link>
      <div>
        <p className={`text-[15px] leading-relaxed ${TONE.dark.body}`}>{text}</p>
        <div className="mt-4">{cta}</div>
      </div>
    </div>
  );
  const goldLink = (href: string, label: string, track: string) => (
    <Link href={href} data-track={track} className={`${GOLD_PRIMARY_BUTTON} ${darkRing}`}>
      {label} <ArrowRight aria-hidden="true" className="h-4 w-4" />
    </Link>
  );

  const index = (["learn", "tools", "shop", "software", "company"] as const).map((id) => homeIndexColumn(id));

  return (
    <div className="mc-homepage relative min-h-dvh overflow-x-clip bg-[#080907] text-[#f3ebdd]">
      <HomepageNav />
      <main className="relative">
        {/* ---------- 1. the first screen: one headline, real screens, five counted numbers ---------- */}
        <section className={`${BAND.hero} px-5 pb-10 pt-24 sm:px-8 sm:pb-14 sm:pt-28`}>
          <div className={wrap}>
            <div className="grid items-center gap-x-10 gap-y-9 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
              <header>
                <p className={`inline-flex items-center rounded-full border border-[rgba(194,160,90,0.35)] bg-[rgba(164,130,58,0.12)] px-3.5 py-1.5 ${eyebrow} text-[#e8d9ac]`}>For everyone in HVAC</p>
                {/* Three short lines on a phone and beside the screens; one line on a tablet. The sizes are the landing page's own. */}
                <h1 className="ah-hero-display mt-4 text-[2.2rem] font-normal leading-[1.12] tracking-[-0.015em] text-[#fff9ea] sm:text-[3rem] sm:leading-[1.08]">
                  <span className="block sm:inline lg:block">Learn it.</span> <span className="block sm:inline lg:block">Practice it.</span> <span className="block sm:inline lg:block">Run the shop.</span>
                </h1>
                <p className={`mt-3 max-w-xl text-[15px] leading-relaxed sm:text-base ${TONE.dark.body}`}>
                  Free HVAC lessons and a troubleshooting lab for techs. Free calculators for owners. And the software that runs the whole job, from first call to paid invoice.
                </p>
                {/* Side by side on a phone too (owner, 2026-12-20: "compact button rows", not stacked), so the words are shorter there. */}
                <div className="mt-6 grid grid-cols-2 gap-2.5 sm:flex sm:flex-wrap sm:items-center">
                  <Link href={HVAC_LAB_PATH} data-track="home-hero-lab" className={`${GOLD_PRIMARY_BUTTON} max-sm:px-3 max-sm:text-[13.5px] ${darkRing}`}>
                    <span className="sm:hidden">Take a call, free</span>
                    <span className="hidden sm:inline">Take a service call, free</span> <ArrowRight aria-hidden="true" className="h-4 w-4 shrink-0" />
                  </Link>
                  <Link href="/how-it-works" data-track="home-hero-job" className={`${darkOutlineButton} max-sm:px-3 max-sm:text-[13.5px]`}>
                    Watch one job run
                  </Link>
                </div>
              </header>
              {/* The Lab on the left, the dispatch board over its corner, the tech's phone over that. All three are real screens. */}
              <div className="relative mx-auto w-full max-w-[46rem] pb-[7%]">
                <Link href={HVAC_LAB_PATH} data-track="home-hero-lab-picture" className={`block w-[82%] rounded-xl ${darkRing}`}>
                  <Shot picture={HOME_PICTURES.lab} priority sizes="(min-width: 1024px) 38rem, 80vw" className={`w-full ${darkFrame}`} />
                </Link>
                <Link href={SOFTWARE_HOME_PATH} data-track="home-hero-software-picture" className={`absolute bottom-0 right-[7%] block w-[54%] rounded-xl ${darkRing}`}>
                  <Shot picture={HOME_PICTURES.dispatch} priority sizes="(min-width: 1024px) 25rem, 52vw" className={`w-full ${darkFrame}`} />
                </Link>
                <div className="absolute bottom-[-3%] right-0 w-[14.5%]">
                  <Shot picture={HOME_PICTURES.techPhone} sizes="(min-width: 1024px) 7rem, 14vw" className="w-full rounded-[0.7rem] border border-[rgba(194,160,90,0.45)] shadow-[0_20px_40px_-18px_rgba(0,0,0,0.95)] sm:rounded-[1rem]" />
                </div>
              </div>
            </div>

            {/* One job through the software, as a thin gold line. It draws itself once, Lead to Paid, each stop
                lighting as the line reaches it: plain CSS (.home-job-* in app/globals.css) that ends exactly as it
                is written here, and does nothing for a visitor who asked for less motion. See HomeJobFlowMotion. */}
            <div id={JOB_FLOW_ID} className="mt-9 sm:mt-11" data-job-flow>
              <p className="sr-only">One job in the software goes through five stops:</p>
              <div className="relative">
              <span aria-hidden="true" className="home-job-line pointer-events-none absolute left-[10%] right-[10%] top-[5px] h-px bg-[linear-gradient(90deg,rgba(194,160,90,0.15),#c2a05a_18%,#e3c57f_50%,#c2a05a_82%,rgba(194,160,90,0.15))]" />
              <ol className="relative grid grid-cols-5">
                {HOME_JOB_STOPS.map((stop, i) => (
                  <li key={stop.step} data-job-stop style={{ "--i": i } as CSSProperties} className="relative flex flex-col items-center gap-2 text-center">
                    <span aria-hidden="true" className="home-job-dot h-[11px] w-[11px] rounded-full border border-[#e3c57f] bg-[#0b0e0a] shadow-[0_0_10px_rgba(227,197,127,0.7)]" />
                    <span className={`home-job-label text-[10.5px] font-semibold uppercase tracking-[0.05em] sm:text-[13px] sm:tracking-[0.12em] ${TONE.dark.strong}`}>{stop.step}</span>
                  </li>
                ))}
              </ol>
              </div>
              <HomeJobFlowMotion flowId={JOB_FLOW_ID} />
            </div>

            {/* Proof in numbers: each one counted from the list its own page is built from, and each a link to that page. */}
            <ul data-proof className={`mt-8 grid grid-cols-2 gap-x-6 gap-y-5 border-t pt-7 sm:grid-cols-5 ${TONE.dark.divider}`}>
              {proof.map((item, i) => (
                <li key={item.label} className={i === proof.length - 1 ? "col-span-2 sm:col-span-1" : ""}>
                  <Link href={item.href} data-track={item.track} className={`group block rounded-sm ${darkRing}`}>
                    <span className="ah-hero-display block text-[2.3rem] leading-none text-[#e3c57f] sm:text-[2.7rem]">{item.n}</span>
                    <span className={`mt-1.5 block text-[13px] leading-snug group-hover:text-[#fff9ea] ${TONE.dark.body}`}>{item.label}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* ---------- 2. four doors ---------- */}
        <section aria-labelledby="home-doors" className={`${BAND.light} ${pad}`}>
          <div className={wrap}>
            <h2 id="home-doors" className={`${h2} ${TONE.light.heading}`}>
              What brings you here?
            </h2>
            <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {doors.map((door) => (
                <li key={door.who} data-door className={`flex flex-col overflow-hidden ${TONE.light.card} ${TONE.light.cardHover} ${lift}`}>
                  <Link href={door.cta.href} data-track={`${door.cta.track}-picture`} tabIndex={-1} aria-hidden="true" className="block border-b border-[#e4d9c4] bg-[#0b0e0a]">
                    <Shot picture={door.picture} sizes="(min-width: 1024px) 19rem, (min-width: 640px) 45vw, 92vw" className={`aspect-[2/1] w-full object-cover sm:aspect-[16/10] ${door.at}`} />
                  </Link>
                  <div className="flex flex-1 flex-col p-5">
                    <div className="flex items-start justify-between gap-3">
                      <h3 className={`text-[17px] font-semibold leading-snug ${TONE.light.heading}`}>{door.who}</h3>
                      <span className={`mt-0.5 shrink-0 ${door.tag === "free" ? freeTag : paidTag}`}>{door.tag === "free" ? "Free" : "Paid"}</span>
                    </div>
                    <ul className="mt-3 flex-1 space-y-1.5">
                      {door.links.map((link) => (
                        <li key={link.href}>
                          <Link href={link.href} data-track={`${door.cta.track}-link`} className={`inline-flex min-h-8 items-center rounded-sm text-[14.5px] ${TONE.light.link} ${lightRing}`}>
                            {link.label}
                          </Link>
                        </li>
                      ))}
                    </ul>
                    <Link href={door.cta.href} data-track={door.cta.track} className={`mt-4 ${inkButton}`}>
                      {door.cta.label} <ArrowRight aria-hidden="true" className="h-4 w-4" />
                    </Link>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* ---------- 3. show it ---------- */}
        <section aria-labelledby="home-show" className={`${BAND.olive} ${pad}`}>
          <div className={wrap}>
            <p className={`${eyebrow} ${TONE.dark.eyebrow}`}>See it for yourself</p>
            <h2 id="home-show" className={`mt-2 ${h2} ${TONE.dark.heading}`}>
              Four things you can do here today.
            </h2>
            <HomeShowcase
              label="What you can do here"
              tabs={[
                {
                  id: "call",
                  label: "Take a call",
                  panel: panel(
                    HOME_PICTURES.lab,
                    `Put your meter anywhere on a furnace, an air conditioner, a heat pump, a boiler, a rooftop unit or a chiller plant, and find out why it isn't working. ${HOME_LAB_UNITS.length} units, free.`,
                    goldLink(HVAC_LAB_PATH, "Take a service call", "home-show-call-go"),
                    HVAC_LAB_PATH,
                    "home-show-call",
                  ),
                },
                {
                  id: "lesson",
                  label: "Learn a lesson",
                  panel: panel(
                    HOME_PICTURES.school,
                    `${levels} levels, from how heat moves to whole chiller plants. ${lessons} lessons, each a short 3D video with questions under it.`,
                    goldLink(levelOne, "Start Level 1", "home-show-lesson-go"),
                    SCHOOL_PATH,
                    "home-show-lesson",
                    "object-left",
                  ),
                },
                {
                  id: "price",
                  label: "Price a job",
                  panel: panel(
                    HOME_PICTURES.labor,
                    "Answer five questions and see what a billed hour has to cover in your shop. The example shop in the picture has to charge $121 an hour.",
                    goldLink(LABOR_WORKSPACE_PATH, "Work out my rate", "home-show-price-go"),
                    LABOR_WORKSPACE_PATH,
                    "home-show-price",
                    "object-top",
                  ),
                },
                {
                  id: "job",
                  label: "Run a job",
                  panel: panel(
                    HOME_PICTURES.dispatch,
                    "One job from the first call to the paid invoice, on a sample company you can click through before you sign up for anything.",
                    goldLink(SOFTWARE_HOME_PATH, "See the software", "home-show-job-go"),
                    SOFTWARE_HOME_PATH,
                    "home-show-job",
                  ),
                },
              ]}
            />
          </div>
        </section>

        {/* ---------- 4. the software ---------- */}
        <section id={SOFTWARE_BAND_ID} aria-labelledby="home-software" className={`${BAND.light} ${pad} scroll-mt-20`}>
          <div className={wrap}>
            <div className="flex flex-wrap items-center gap-2.5">
              <p className={`${eyebrow} ${TONE.light.eyebrow}`}>Altair Operating System</p>
              <span className={paidTag}>Paid software</span>
            </div>
            <h2 id="home-software" className={`mt-2 ${h2} ${TONE.light.heading}`}>
              One job. Five stops. One record.
            </h2>
            <ol data-stops className="-mx-5 mt-6 flex snap-x snap-mandatory gap-3 overflow-x-auto px-5 pb-2 [scrollbar-width:none] lg:mx-0 lg:grid lg:grid-cols-5 lg:gap-4 lg:overflow-visible lg:px-0 lg:pb-0 [&::-webkit-scrollbar]:hidden">
              {HOME_JOB_STOPS.map((stop, i) => (
                <li key={stop.step} className={`flex w-[62%] shrink-0 snap-center flex-col overflow-hidden sm:w-[36%] lg:w-auto ${TONE.light.card}`}>
                  <div className="border-b border-[#e4d9c4] bg-[#0b0e0a]">
                    <Shot picture={stop.picture} sizes="(min-width: 1024px) 15rem, (min-width: 640px) 36vw, 62vw" className={`aspect-[4/3] w-full ${stop.tall ? "object-contain" : "object-cover object-left-top"}`} />
                  </div>
                  <div className="flex-1 p-4">
                    <p className="flex items-center gap-2.5">
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[linear-gradient(180deg,#dcbd6f,#a4823a)] text-[12px] font-bold text-[#14120e]">{i + 1}</span>
                      <span className={`text-[15px] font-semibold ${TONE.light.heading}`}>{stop.step}</span>
                    </p>
                    <p className={`mt-2 text-[13.5px] leading-relaxed ${TONE.light.body}`}>{stop.text}</p>
                  </div>
                </li>
              ))}
            </ol>

            <div className="mt-7 grid gap-x-10 gap-y-6 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center">
              <div>
                <p data-software-proof className={`text-[15.5px] leading-relaxed ${TONE.light.strong}`}>
                  {fromPrice !== null ? (
                    <>
                      <b className="font-semibold text-[#14120e]">Plans from {formatUsd(fromPrice)}/month.</b>{" "}
                    </>
                  ) : null}
                  Every feature on every plan. <b className="font-semibold text-[#14120e]">{trialWords.charAt(0).toUpperCase() + trialWords.slice(1)}.</b> One-on-one setup call included.
                </p>
                {/* getFoundingOffer hands back the offer only while it is open. The seat count and the date are the database's. */}
                {offer ? (
                  <p data-offer-line className={`mt-2 text-[13.5px] leading-relaxed ${TONE.light.body}`}>
                    <b className={`font-semibold ${TONE.light.strong}`}>Founding shops:</b> the first {offer.seatsTotal} companies get {offerLength(offer)} free.
                    {offerShowsSeatCount(offer) ? ` ${offerSeatsLeft(offer)} of ${offer.seatsTotal} seats left.` : ""} Ends {offerLastDay(offer)}.{" "}
                    <Link href={FOUNDING_OFFER_HREF} data-track="home-software-terms" className={`inline-flex min-h-8 items-center rounded-sm ${TONE.light.link} ${lightRing}`}>
                      The terms
                    </Link>
                  </p>
                ) : null}
              </div>
              <div className="grid grid-cols-2 gap-2.5 sm:flex sm:flex-wrap sm:items-center">
                <Link id={SOFTWARE_TRIAL_ID} href="/signup" data-track="home-software-trial" className={`${GOLD_PRIMARY_BUTTON} max-sm:px-3 max-sm:text-[13.5px] focus-visible:ring-offset-[#f5efe3]`}>
                  {trialButton} <ArrowRight aria-hidden="true" className="h-4 w-4 shrink-0 max-sm:hidden" />
                </Link>
                <Link href={SOFTWARE_HOME_PATH} data-track="home-software-see" className={`${LIGHT_SECONDARY_BUTTON} max-sm:px-3 max-sm:text-[13.5px]`}>
                  See the software
                </Link>
              </div>
            </div>

            <ul className={`mt-6 flex flex-wrap gap-x-5 gap-y-1 border-t pt-4 text-[13.5px] ${TONE.light.divider}`}>
              {[
                menuLink("/hvac-dispatch-software"),
                menuLink("/hvac-estimating-software", "Estimating"),
                menuLink("/hvac-invoicing-software", "Invoicing"),
                menuLink("/hvac-quickbooks-integration"),
                menuLink(SITE_MENU_PRICING.href),
                menuLink("/servicetitan-alternative", "vs ServiceTitan"),
                menuLink("/jobber-housecall-pro-alternatives", "vs Jobber and Housecall Pro"),
                menuLink("/switch", "Switch"),
              ].map((link) => (
                <li key={link.href}>
                  <Link href={link.href} data-track="home-software-link" className={`inline-flex min-h-9 items-center rounded-sm ${TONE.light.link} ${lightRing}`}>
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
            <p className={`mt-2 text-[13.5px] ${TONE.light.body}`}>
              Before you decide:{" "}
              <Link href={`${SITE_MENU_PRICING.href}#not-yet`} data-track="home-software-not-yet" className={`inline-flex min-h-8 items-center rounded-sm ${TONE.light.link} ${lightRing}`}>
                what it does not do yet
              </Link>
              .
            </p>
          </div>
        </section>

        {/* ---------- 5. free for techs ---------- */}
        <section id="techs" aria-labelledby="home-techs" className={`${BAND.dark} ${pad} scroll-mt-20`}>
          <div className={wrap}>
            <p className={`${eyebrow} ${TONE.dark.eyebrow}`}>Free for techs and students</p>
            <div className="mt-4 grid gap-5 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
              <div className={`p-5 sm:p-7 ${TONE.dark.cardLit}`}>
                <div className="flex items-center gap-3">
                  <p className={`${eyebrow} ${TONE.dark.eyebrow}`}>HVAC Lab</p>
                  <span className="rounded-full bg-[#c2a05a] px-2.5 py-0.5 text-[11px] font-semibold text-[#14120e]">Start here</span>
                </div>
                <h2 id="home-techs" className={`mt-2.5 ${h2} ${TONE.dark.heading}`}>
                  Take a service call.
                </h2>
                <p className={`mt-2.5 max-w-xl text-[15px] leading-relaxed ${TONE.dark.body}`}>Pick a unit, put your meter anywhere, and find out why it isn&rsquo;t working. It is a simulator, so nothing can hurt you.</p>
                <Link href={HVAC_LAB_PATH} data-track="home-tech-lab-picture" className={`mt-5 block rounded-xl ${darkRing}`}>
                  <Shot picture={HOME_PICTURES.lab} sizes="(min-width: 1024px) 42rem, 92vw" className={`w-full ${darkFrame}`} />
                </Link>
                {/* The system chips: each opens that unit in the Lab. */}
                <ul data-units className="mt-4 flex flex-wrap gap-2">
                  {HOME_LAB_UNITS.map((unit) => (
                    <li key={unit.id}>
                      <Link
                        href={`${HVAC_LAB_PATH}?unit=${unit.id}`}
                        data-track={`home-tech-unit-${unit.id}`}
                        className={`inline-flex min-h-11 items-center gap-2 rounded-lg border border-[rgba(230,227,220,0.2)] bg-[rgba(14,17,13,0.7)] py-1 pl-1.5 pr-3 text-[13px] font-semibold text-[#f3ebdd] transition-colors hover:border-[#c2a05a]/70 ${darkRing}`}
                      >
                        <Image src={unit.image} alt="" width={64} height={64} sizes="32px" className="h-8 w-8 rounded-md bg-[#14170f] object-contain" />
                        {unit.name}
                      </Link>
                    </li>
                  ))}
                </ul>
                <Link href={HVAC_LAB_PATH} data-track="home-tech-lab" className={`mt-5 ${GOLD_PRIMARY_BUTTON} ${darkRing}`}>
                  Open the Lab <ArrowRight aria-hidden="true" className="h-4 w-4" />
                </Link>
              </div>

              <ul className="grid gap-3 lg:grid-rows-4">
                {[
                  { n: lessons, unit: "lessons", title: "HVAC School", text: `${levels} levels, from foundations to chiller plants.`, href: SCHOOL_PATH, track: "home-tech-school" },
                  { n: epaQuestions + utahQuestions, unit: "practice questions", title: "Practice exams", text: `EPA 608 Core and Types I, II and III (${epaQuestions}). Utah H100 and Business and Law (${utahQuestions}).`, href: "/resources/epa-608-practice-test", track: "home-tech-exams", also: { href: "/utah/practice-exam", label: "The Utah practice exam", track: "home-tech-utah-exam" } },
                  { n: fieldTools.length, unit: "field calculators", title: "Field tools", text: "Superheat and subcooling, PT charts for R-410A, R-454B and R-32, leak rate, SEER to SEER2.", href: "/resources/superheat-subcooling-calculator", track: "home-tech-field" },
                  { n: tools, unit: "tools", title: "Tool store", text: "What to buy first and what to skip, with a whole-bag checklist.", href: TOOLS_PATH, track: "home-tech-tools" },
                ].map((row) => (
                  <li key={row.title} data-tech-row className={`flex flex-col justify-center ${TONE.dark.card} ${TONE.dark.cardHover} ${lift}`}>
                    <Link href={row.href} data-track={row.track} className={`group grid grid-cols-[5.25rem_minmax(0,1fr)_auto] items-center gap-4 rounded-2xl p-4 sm:p-5 ${darkRing}`}>
                      <span>
                        <span className="ah-hero-display block text-[2.1rem] leading-none text-[#e3c57f]">{row.n}</span>
                        <span className={`mt-1 block text-[11.5px] leading-tight ${TONE.dark.muted}`}>{row.unit}</span>
                      </span>
                      <span>
                        <span className={`block text-base font-semibold ${TONE.dark.heading}`}>{row.title}</span>
                        <span className={`mt-1 block text-[13.5px] leading-relaxed ${TONE.dark.body}`}>{row.text}</span>
                      </span>
                      <ArrowRight aria-hidden="true" className="h-4 w-4 shrink-0 text-[#c2a05a] transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none" />
                    </Link>
                    {row.also ? (
                      <Link href={row.also.href} data-track={row.also.track} className={`-mt-2 mb-3 ml-[7.5rem] inline-flex min-h-8 items-center rounded-sm text-[13px] sm:ml-[7.75rem] ${TONE.dark.link} ${darkRing}`}>
                        {row.also.label}
                      </Link>
                    ) : null}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        {/* ---------- 6. free for owners ---------- */}
        <section id="owners" aria-labelledby="home-owners" className={`${BAND.light} ${pad} scroll-mt-20`}>
          <div className={wrap}>
            <div className="flex flex-wrap items-center gap-2.5">
              <p className={`${eyebrow} ${TONE.light.eyebrow}`}>Free for owners</p>
              <span className={freeTag}>No account</span>
            </div>
            <h2 id="home-owners" className={`mt-2 max-w-3xl ${h2} ${TONE.light.heading}`}>
              Check your numbers before you decide anything.
            </h2>
            <p className={`mt-2.5 text-[15px] ${TONE.light.body}`}>
              Start here: three tools in order, about <b className={`font-semibold ${TONE.light.strong}`}>{firstPathMinutes} minutes</b>.
            </p>
            <ol data-first-path className="mt-5 grid gap-4 md:grid-cols-3">
              {firstPath.map((step, i) => (
                <li key={step.toolId} className={`${TONE.light.card} ${TONE.light.cardHover} ${lift}`}>
                  <Link href={step.tool.href} data-track={`home-owner-first-${i + 1}`} className={`group flex h-full gap-4 rounded-2xl p-5 ${lightRing}`}>
                    <span className="ah-hero-display text-[2.6rem] leading-[0.9] text-[#a4823a]">{i + 1}</span>
                    <span className="min-w-0 flex-1">
                      <span className={`flex items-start justify-between gap-3 text-base font-semibold ${TONE.light.heading}`}>
                        {step.step}
                        <ArrowRight aria-hidden="true" className="mt-1 h-4 w-4 shrink-0 text-[#a4823a] transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none" />
                      </span>
                      <span className={`mt-1 block text-[13.5px] leading-relaxed ${TONE.light.body}`}>{step.why}</span>
                      <span className={`mt-2 block text-[12.5px] font-semibold ${TONE.light.eyebrow}`}>
                        {step.tool.shortTitle} · {step.tool.minutes} min
                      </span>
                    </span>
                  </Link>
                </li>
              ))}
            </ol>

            <div data-owner-groups className={`mt-8 grid grid-cols-2 gap-x-6 gap-y-6 border-t pt-7 lg:grid-cols-4 lg:gap-x-8 ${TONE.light.divider}`}>
              {ownerGroups.map((group) => (
                <div key={group.name}>
                  <h3 className={`text-[15px] font-semibold ${TONE.light.heading}`}>{group.name}</h3>
                  <ul className="mt-2 space-y-0.5">
                    {group.links.map((link) => (
                      <li key={link.href}>
                        <Link href={link.href} data-track="home-owner-tool" className={`inline-flex min-h-9 items-center rounded-sm text-[14.5px] ${TONE.light.link} ${lightRing}`}>
                          {link.label}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
            <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-3">
              <Link href={RESOURCES_PATH} data-track="home-owner-all" className={inkButton}>
                All {INTERACTIVE_TOOL_COUNT} free tools <ArrowRight aria-hidden="true" className="h-4 w-4" />
              </Link>
              <p className={`text-[13.5px] ${TONE.light.body}`}>
                Plus{" "}
                {[menuLink("/resources/templates", "templates"), menuLink("/resources/forms", "printable forms"), menuLink("/insights", "guides"), menuLink("/resources/library", "videos and articles"), { href: "/resources/embed", label: "a calculator for your own site" }].map((link, i, all) => (
                  <span key={link.href}>
                    <Link href={link.href} data-track="home-owner-plus" className={`inline-flex min-h-8 items-center rounded-sm ${TONE.light.link} ${lightRing}`}>
                      {link.label}
                    </Link>
                    {i < all.length - 2 ? ", " : i === all.length - 2 ? " and " : "."}
                  </span>
                ))}
              </p>
            </div>
          </div>
        </section>

        {/* ---------- 7. the directory, kept slim: homeowners are a different audience ---------- */}
        <section aria-labelledby="home-directory" className={`${BAND.olive} px-5 py-9 sm:px-8 sm:py-10`}>
          <div className={`${wrap} flex flex-wrap items-center justify-between gap-x-10 gap-y-5`}>
            <div>
              <h2 id="home-directory" className={`${h3} ${TONE.dark.heading}`}>
                Find a contractor, or list your business free.
              </h2>
              <p data-directory-line className={`mt-1.5 text-[14.5px] ${TONE.dark.body}`}>
                {directoryCount ? (
                  <>
                    <b className="font-semibold text-[#e3c57f]">{directoryCount}</b> {directoryCount === 1 ? "business" : "businesses"} listed.{" "}
                  </>
                ) : null}
                A person checks every listing.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <Link href={DIRECTORY_PATH} data-track="home-directory" className={darkOutlineButton}>
                Browse the directory
              </Link>
              <Link href={DIRECTORY_LIST_PATH} data-track="home-directory-list" className={`inline-flex min-h-12 items-center rounded-sm px-1 text-sm ${TONE.dark.link} ${darkRing}`}>
                List your business
              </Link>
            </div>
          </div>
        </section>

        {/* ---------- 8. who builds it ---------- */}
        <section aria-labelledby="home-who" className={`${BAND.light} ${pad}`}>
          <div className={`${wrap} grid gap-x-12 gap-y-8 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:items-center`}>
            <div className="flex flex-col gap-6 sm:flex-row sm:items-center">
              {/* The owner's own picture, the same small file /about shows: it is never shown larger (about.ts). */}
              <Image src={FOUNDER_PHOTO.src} alt={FOUNDER_PHOTO.alt} width={FOUNDER_PHOTO.width} height={FOUNDER_PHOTO.height} sizes="200px" unoptimized className="h-auto w-[200px] shrink-0 rounded-xl border border-[#e4d9c4] shadow-[0_14px_34px_-24px_rgba(90,68,24,0.5)]" />
              <div>
                <p className={`${eyebrow} ${TONE.light.eyebrow}`}>Who builds it</p>
                <h2 id="home-who" className={`mt-2 ${h2} ${TONE.light.heading}`}>
                  Built by an HVAC company owner, in {COMPANY_FACTS.location}.
                </h2>
                <p className={`mt-3 max-w-xl text-[15px] leading-relaxed ${TONE.light.body}`}>
                  {FOUNDER.name} has {FOUNDER.yearsInTrade} years in HVAC and owns an HVAC company. The lessons and the simulator come from that work and from the makers&rsquo; own documents.
                </p>
                <Link href={ABOUT_PATH} data-track="home-about" className={`mt-5 ${inkButton}`}>
                  About the company <ArrowRight aria-hidden="true" className="h-4 w-4" />
                </Link>
              </div>
            </div>
            <ul className="grid gap-3">
              {YOUTUBE_CHANNELS.map((channel) => (
                <li key={channel.key} className={`${TONE.light.card} ${TONE.light.cardHover} ${lift}`}>
                  <a href={channel.url} target="_blank" rel="noopener" data-track={`home-youtube-${channel.key}`} className={`group flex items-center justify-between gap-4 rounded-2xl p-5 ${lightRing}`}>
                    <span>
                      <span className={`${eyebrow} block ${TONE.light.eyebrow}`}>YouTube</span>
                      <span className={`mt-1 block text-base font-semibold ${TONE.light.heading}`}>{channel.label}</span>
                      <span className={`mt-1 block text-[13.5px] ${TONE.light.body}`}>{channel.key === "hvac-exploration" ? "How the equipment works, in 3D." : "Running the business, and the software."}</span>
                    </span>
                    <ExternalLink aria-hidden="true" className="h-4 w-4 shrink-0 text-[#a4823a]" />
                    <span className="sr-only">Opens YouTube in a new tab.</span>
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* ---------- 9. everything, in one list ---------- */}
        <section aria-labelledby="home-index" className={`${BAND.dark} ${pad}`}>
          <div className={wrap}>
            <h2 id="home-index" className={`${h2} ${TONE.dark.heading}`}>
              Everything on Altair.
            </h2>
            <div data-index className="mt-6 grid grid-cols-2 gap-x-6 gap-y-8 md:grid-cols-3 lg:grid-cols-5 lg:gap-x-8">
              {index.map(({ group, top, rest }) => (
                <div key={group.id}>
                  <h3 className="flex items-center gap-2">
                    <span className={`${eyebrow} ${TONE.dark.eyebrow}`}>{group.label}</span>
                    {group.id === "company" ? null : <span className={`rounded-full border px-1.5 py-px text-[10px] font-semibold ${group.id === "software" ? "border-[#c2a05a]/50 text-[#e3c57f]" : "border-emerald-400/30 text-emerald-300"}`}>{group.id === "software" ? "Paid" : "Free"}</span>}
                  </h3>
                  <ul className="mt-2.5">
                    {top.map((link) => (
                      <li key={link.href}>
                        <Link href={link.href} data-track={`home-index-${group.id}`} className={`inline-flex min-h-9 items-center rounded-sm text-[14px] text-[#e6dccb] underline-offset-4 hover:text-[#fff9ea] hover:underline ${darkRing}`}>
                          {link.label}
                        </Link>
                      </li>
                    ))}
                  </ul>
                  {rest.length ? (
                    <details className="group/all mt-1">
                      <summary className={`inline-flex min-h-9 cursor-pointer list-none items-center gap-1.5 rounded-sm text-[13.5px] [&::-webkit-details-marker]:hidden ${TONE.dark.link} ${darkRing}`}>
                        View all {top.length + rest.length}
                        <ArrowRight aria-hidden="true" className="h-3.5 w-3.5 transition-transform group-open/all:rotate-90 motion-reduce:transition-none" />
                      </summary>
                      <ul>
                        {rest.map((link) => (
                          <li key={link.href}>
                            <Link href={link.href} data-track={`home-index-${group.id}`} className={`inline-flex min-h-9 items-center rounded-sm text-[14px] text-[#e6dccb] underline-offset-4 hover:text-[#fff9ea] hover:underline ${darkRing}`}>
                              {link.label}
                            </Link>
                          </li>
                        ))}
                      </ul>
                    </details>
                  ) : null}
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ---------- 10. one closing ask for each audience ---------- */}
        <section aria-label="Where to start" className="grid md:grid-cols-2">
          <div className={`${BAND.olive} px-5 py-12 sm:px-10 sm:py-16`}>
            <div className="mx-auto max-w-xl md:ml-auto md:mr-0">
              <p className={`${eyebrow} ${TONE.dark.eyebrow}`}>Tech?</p>
              <h2 className={`mt-2 ${h2} ${TONE.dark.heading}`}>Take a service call.</h2>
              <p className={`mt-2.5 text-[15px] leading-relaxed ${TONE.dark.body}`}>Free. It is a simulator, so nothing can hurt you.</p>
              <Link href={HVAC_LAB_PATH} data-track="home-final-lab" className={`mt-6 ${GOLD_PRIMARY_BUTTON} ${darkRing}`}>
                Open the Lab <ArrowRight aria-hidden="true" className="h-4 w-4" />
              </Link>
            </div>
          </div>
          <div className={`${BAND.gold} px-5 py-12 sm:px-10 sm:py-16`}>
            <div className="mx-auto max-w-xl md:ml-0">
              <p className={`${eyebrow} text-[#3d2f10]`}>Owner?</p>
              <h2 className={`mt-2 ${h2} text-[#14120e]`}>Run one real job through it this week.</h2>
              <p data-final-trial className="mt-2.5 text-[15px] leading-relaxed text-[#2a2110]">{offer ? `Free for ${offerLength(offer)}, no card.` : `Free for ${PRICING_FACTS.trialDays} days, no card.`}</p>
              <Link href="/signup" data-track="home-final-trial" className={`mt-6 ${GOLD_BUTTON}`}>
                {trialButton} <ArrowRight aria-hidden="true" className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </section>
      </main>
      {/* Phones only, and only while the software band is being read: the same trial button, one tap away. */}
      <HomeSoftwareStickyBar sectionId={SOFTWARE_BAND_ID} buttonId={SOFTWARE_TRIAL_ID} label={trialButton} note="No credit card to start" />
      <MarketingFooter />
    </div>
  );
}
