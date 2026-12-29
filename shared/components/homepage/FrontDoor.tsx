import Image from "next/image";
import Link from "next/link";
import { AltairLogo } from "@/shared/components/brand/AltairLogo";
import { ArrowRight, ExternalLink } from "lucide-react";
import type { CSSProperties } from "react";
import { MarketingFooter } from "@/shared/components/marketing/MarketingFooter";
import { PRICING_FACTS, formatUsd, pricedPlans } from "@/shared/lib/pricing/plan-calculator";
import { RESOURCES_PATH } from "@/shared/lib/resources/catalog";
import { EPA608_QUESTIONS } from "@/shared/lib/resources/exam-prep/epa608-questions";
import { PRACTICE_QUESTIONS } from "@/shared/lib/resources/exam-prep/questions";
import { SCHOOL_LEVELS, SCHOOL_PATH, isOpen, openLessons, schoolLessonPath } from "@/shared/lib/resources/school";
import { FIRST_TIME_PATH, INTERACTIVE_TOOL_COUNT, LABOR_WORKSPACE_PATH, hubTool } from "@/shared/lib/resources/tool-hub";
import { YOUTUBE_CHANNELS } from "@/shared/lib/resources/youtube-feed";
import { ABOUT_PATH, COMPANY_FACTS, FOUNDER, FOUNDER_PHOTO, SOFTWARE_HOME_PATH } from "@/shared/lib/site/about";
import { FOUNDING_OFFER_HREF, offerButtonLabel, offerLastDay, offerLength, offerSeatsLeft, offerShowsSeatCount, type FoundingOffer } from "@/shared/lib/site/founding-offer";
import { HOME_JOB_STOPS, HOME_LAB_UNITS, HOME_PICTURES, homeOwnerGroups, type HomePicture } from "@/shared/lib/site/home-page";
import { HVAC_LAB_PATH } from "@/shared/lib/site/hvac-lab-path";
import { SITE_MENU, SITE_MENU_PRICING } from "@/shared/lib/site/site-menu";
import { TOOL_CATALOG } from "@/shared/lib/store/catalog";
import { TOOL_CATEGORIES } from "@/shared/lib/store/types";
import { TOOLS_PATH } from "@/shared/lib/store/paths";
import { DIRECTORY_LIST_PATH, DIRECTORY_PATH } from "@/shared/types/directory";
import { homeLabShowcase } from "@/shared/lib/site/home-lab-showcase";
import { premiumHeading, premiumUi } from "@/shared/lib/site/premium-font";
import { HomepageNav } from "./HomepageNav";
import { HomeEcosystem, type EcosystemCard, type EcosystemPlace } from "./premium/HomeEcosystem";
import { HERO_ICON, PremiumHero, type HeroFact } from "./premium/PremiumHero";
import { HomeJobFlowMotion } from "./HomeJobFlowMotion";
import { HomeSoftwareStickyBar } from "./HomeSoftwareStickyBar";
import premium from "./premium/home-premium.module.css";
import room from "./premium/rooms.module.css";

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
 * The first screen is the owner's design (premium/PremiumHero, premium/HomeEcosystem): the headline, the Lab as a
 * working window, three cards and one row naming every place. Under it each place gets its own room, laid out its own
 * way (owner's redesign brief, 2026-12-27: "Avoid repeating the same generic card layout... Every section should have
 * a clear purpose and its own visual composition"): the Lab's units as a wall of equipment, the School as a wall of
 * stills from its own lessons beside its levels, the software as one job in five stops, the field tools and the store
 * as a bench and a set of shelves, the owners' calculators beside a worked example, the directory, who builds it, and
 * one closing ask for each audience. The footer under them lists every page.
 *
 * ============ THE LOOK ============
 * premium/rooms.module.css: the first screen's two faces, its near-black and warm cream taken in turn, thin gold rules
 * and one gold button to a room.
 *
 * ============ EVERY NUMBER IS COUNTED ============
 * Lessons, levels, tools, questions, free business tools, plan prices and the sign-up offer all come from the lists
 * and the database their own pages read. The Lab's units are checked against the Lab by scripts/verify-home-page.mjs.
 * Nothing here is typed in. The pictures are real screens (shared/lib/site/home-page.ts says where each came from).
 */

function Shot({ picture, sizes, className, priority = false }: { readonly picture: HomePicture; readonly sizes: string; readonly className?: string; readonly priority?: boolean }) {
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

/**
 * The student and technician pictures were made for these two cards (2026-12-28, the owner: "Make the pictures").
 * The people are generated, so they are never captioned or quoted as real ones. Preview builds show them; production
 * shows our own equipment pictures until the owner has seen them and said yes. Set this true only on his word.
 */
const CARD_PHOTOS_APPROVED: boolean = false;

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

  // The School's wall: stills from its own lessons, each under the lesson's own name.
  const stills = ["commercial-building", "screw-compressor", "scroll-compressor", "geothermal", "ice-rink"].map((slug) => {
    const lesson = openLessons().find((l) => l.slug === slug);
    if (!lesson) throw new Error(`The home page shows a picture of a lesson that is not open: ${slug}`);
    return { slug, title: lesson.title };
  });
  const ladder = SCHOOL_LEVELS.map((level) => ({ id: level.id, title: level.title, count: level.lessons.filter(isOpen).length }));
  // The store's shelves, each with what is on it. A shelf with nothing on it is left off.
  const shelves = TOOL_CATEGORIES.map((c) => ({ id: c.id, label: c.label, count: TOOL_CATALOG.filter((t) => t.category === c.id).length })).filter((c) => c.count > 0);
  // The wall of equipment. The furnace and the chiller have the showcase renders; the rest, their portraits in the same Lab bay.
  const wall = HOME_LAB_UNITS.map((unit) =>
    unit.id === "furnace" ? { ...unit, image: "/marketing/hero/lab-furnace.webp", at: "16% 50%" } : unit.id === "ch" ? { ...unit, image: "/marketing/hero/lab-chiller.webp", at: "12% 50%" } : { ...unit, image: `/marketing/hvac-lab/tile-${unit.id}.webp`, at: "50% 60%" },
  );

  // The four short facts under the headline. Each is something the site already states and can show:
  // the founder's ten years in the trade (/about), and that the School and the Lab are free with no sign-in.
  // "Veteran-Owned" is in the owner's brief "after verifying [its] accuracy". He has not confirmed it in his own
  // words yet, so it shows on preview builds for him to see and CANNOT reach production until FOUNDER.veteranOwned
  // is set on his word (shared/lib/site/about.ts).
  const showVeteran = FOUNDER.veteranOwned ?? process.env.VERCEL_ENV !== "production";
  const facts: readonly HeroFact[] = [
    ...(showVeteran ? [{ Icon: HERO_ICON.veteran, top: "Veteran-", bottom: "Owned" }] : []),
    { Icon: HERO_ICON.technician, top: "Built by an", bottom: "HVAC Tech" },
    { Icon: HERO_ICON.training, top: "Free", bottom: "Training" },
    { Icon: HERO_ICON.noAccount, top: "No Account", bottom: "Required" },
  ];

  // Three kinds of visitor, in the design's words. The phone design has a shorter sentence for three side by side.
  const drawn = CARD_PHOTOS_APPROVED || process.env.VERCEL_ENV !== "production";
  const cards: readonly EcosystemCard[] = [
    {
      id: "students",
      who: "Students",
      text: "Build real skills with interactive labs, lessons, and exam prep.",
      shortText: "Learn skills, practice on real equipment, and prep for exams.",
      picture: drawn ? { src: "/marketing/home/audience-apprentice.webp", wideSrc: "/marketing/home/audience-apprentice-wide.webp", alt: "A student in safety glasses looking over the equipment" } : HOME_PICTURES.school,
      cta: { href: SCHOOL_PATH, label: "Start Learning" },
    },
    {
      id: "technicians",
      who: "Technicians",
      text: "Troubleshoot real equipment, practice scenarios, and sharpen your diagnostics.",
      shortText: "Troubleshoot, run scenarios, and sharpen diagnostics.",
      picture: drawn ? { src: "/marketing/home/audience-meter.webp", wideSrc: "/marketing/home/audience-meter-wide.webp", alt: "A technician reading a meter at an open electrical panel" } : HOME_PICTURES.rooftop,
      cta: { href: HVAC_LAB_PATH, label: "Enter the HVAC Lab" },
    },
    {
      id: "owners",
      who: "Business Owners",
      text: "Run calls, estimates, dispatch, and invoicing with Altair Operating System.",
      shortText: "Run calls, estimates, dispatch, and invoicing with Altair.",
      // The owner's pick (2026-12-28: "a business photo there of profits going through the roof"). The chart carries no figures.
      picture: {
        src: "/marketing/home/audience-owner-profit.webp",
        wideSrc: "/marketing/home/audience-owner-profit-wide.webp",
        alt: "A shop owner smiling at a laptop while a glowing chart climbs through the ceiling behind",
      },
      cta: { href: SOFTWARE_HOME_PATH, label: "Explore the Software" },
    },
  ];

  // The places, in the design's order, each with a number counted from that place's own list (never typed).
  const places: readonly EcosystemPlace[] = [
    { id: "school", href: SCHOOL_PATH, name: "HVAC School", detail: `${lessons} Lessons` },
    { id: "lab", href: HVAC_LAB_PATH, name: "HVAC Lab", detail: `${HOME_LAB_UNITS.length} Equipment Types` },
    { id: "exams", href: "/resources/epa-608-practice-test", name: "Exam Prep", detail: `${utahQuestions + epaQuestions} Practice Questions` },
    { id: "store", href: TOOLS_PATH, name: "Tool Store", detail: `${tools} Tools` },
    { id: "software", href: SOFTWARE_HOME_PATH, name: "Business Software", short: "Software", detail: fromPrice !== null ? `From ${formatUsd(fromPrice)}/month` : "Dispatch to paid" },
    { id: "directory", href: DIRECTORY_PATH, name: "Contractor Directory", short: "Directory", detail: directoryCount !== null ? `${directoryCount} ${directoryCount === 1 ? "Business" : "Businesses"}` : "Find or list a business" },
  ];

  return (
    <div className={`${premiumHeading.variable} ${premiumUi.variable} mc-homepage relative min-h-dvh overflow-x-clip bg-[#0b0a08] text-[#f7f2e6]`}>
      <HomepageNav />
      {/* The phone's ridge behind the headline is a CSS background, which a browser only finds after the styles:
          asked for up front it shows with the words (measured 2026-12-28). */}
      <link rel="preload" as="image" href="/marketing/home/hero-ridge.webp" media="(max-width: 639px)" fetchPriority="high" />
      <main className="relative">
        {/* ---------- 1. the first screen, as the owner's design draws it: the headline and the Lab as a working application ---------- */}
        <PremiumHero
          units={homeLabShowcase()}
          facts={facts}
          labHref={HVAC_LAB_PATH}
          secondary={{ href: SOFTWARE_HOME_PATH, label: "Explore the Software" }}
          phoneOffer={offer ? { href: FOUNDING_OFFER_HREF, label: `Get ${offer.freeMonths} ${offer.freeMonths === 1 ? "Month" : "Months"} of Free Business Software` } : null}
        />

        {/* ---------- 2. three cards, one for each kind of visitor, and one row naming every place ---------- */}
        <HomeEcosystem cards={cards} places={places} />

        {/* ---------- 3. the Lab: a wall of equipment ---------- */}
        <section id="techs" aria-labelledby="home-techs" className={`${room.room} ${room.dark} ${room.glow}`}>
          <div className={room.wrap}>
            <div className={room.head}>
              <div>
                <h2 id="home-techs" className={room.title}>
                  Take a service call.
                </h2>
                <p className={room.sub}>Pick a unit, put your meter anywhere, and find out why it isn&rsquo;t working.</p>
              </div>
              <Link href={HVAC_LAB_PATH} data-track="home-tech-lab" className={room.gold}>
                Open the Lab <ArrowRight aria-hidden="true" />
              </Link>
            </div>
            <ul data-units className={room.wall}>
              {wall.map((unit) => (
                <li key={unit.id}>
                  <Link href={`${HVAC_LAB_PATH}?unit=${unit.id}`} data-track={`home-tech-unit-${unit.id}`} className={room.unit}>
                    <Image src={unit.image} alt="" fill sizes="(min-width: 1024px) 18rem, (min-width: 640px) 30vw, 46vw" style={{ objectPosition: unit.at }} />
                    <span>
                      {unit.name}
                      <ArrowRight aria-hidden="true" />
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* ---------- 4. the School and the practice exams ---------- */}
        <section id="school" aria-labelledby="home-school" className={`${room.room} ${room.cream}`}>
          <div className={room.wrap}>
            <div className={room.head}>
              <div>
                <h2 id="home-school" className={room.title}>
                  HVAC School
                </h2>
                <p className={room.sub}>
                  {levels} levels and {lessons} lessons, from how heat moves to whole chiller plants.
                </p>
              </div>
              <Link href={levelOne} data-track="home-tech-level-one" className={room.gold}>
                Start Level 1 <ArrowRight aria-hidden="true" />
              </Link>
            </div>
            <div className={room.schoolGrid}>
              <ul className={room.stills}>
                {stills.map((still) => (
                  <li key={still.slug}>
                    <Link href={schoolLessonPath(still.slug)} data-track="home-tech-lesson" className={room.still}>
                      <Image src={`/images/school/${still.slug}/1.webp`} alt="" fill sizes="(min-width: 1024px) 30rem, (min-width: 640px) 45vw, 92vw" />
                      <span>{still.title}</span>
                    </Link>
                  </li>
                ))}
              </ul>
              <div className={room.ladder}>
                <ol>
                  {ladder.map((level, i) => (
                    <li key={level.id}>
                      <Link href={`${SCHOOL_PATH}#${level.id}`} data-track="home-tech-level">
                        <b>{i + 1}</b>
                        <span>{level.title}</span>
                        {/* A level whose lessons are still being made says so, not "0 lessons". */}
                        <em>{level.count === 0 ? "being made" : `${level.count} ${level.count === 1 ? "lesson" : "lessons"}`}</em>
                      </Link>
                    </li>
                  ))}
                </ol>
                <Link href={SCHOOL_PATH} data-track="home-tech-school" className={room.more}>
                  See the whole School <ArrowRight aria-hidden="true" />
                </Link>
              </div>
            </div>

            <div className={room.exams}>
              <h3 className={room.subTitle}>Practice exams</h3>
              <ul>
                <li data-tech-row>
                  <Link href="/resources/epa-608-practice-test" data-track="home-tech-exams">
                    <b>{epaQuestions}</b>
                    <span>
                      <strong>EPA 608</strong>
                      Core and Types I, II and III
                    </span>
                    <ArrowRight aria-hidden="true" />
                  </Link>
                </li>
                <li data-tech-row>
                  <Link href="/utah/practice-exam" data-track="home-tech-utah-exam">
                    <b>{utahQuestions}</b>
                    <span>
                      <strong>Utah practice exam</strong>
                      H100, and Business and Law
                    </span>
                    <ArrowRight aria-hidden="true" />
                  </Link>
                </li>
              </ul>
            </div>
          </div>
        </section>

        {/* ---------- 5. the software ---------- */}
        <section id={SOFTWARE_BAND_ID} aria-labelledby="home-software" className={`${room.room} ${room.dark} ${room.glow} scroll-mt-20`}>
          <div className={room.wrap}>
            <div className={room.softGrid}>
              <div>
                <p className={room.kicker}>Altair Operating System, paid software</p>
                <h2 id="home-software" className={room.title}>
                  One job. Five stops. One record.
                </h2>
                <p data-software-proof className={room.price}>
                  {fromPrice !== null ? (
                    <>
                      <b>Plans from {formatUsd(fromPrice)}/month.</b>{" "}
                    </>
                  ) : null}
                  Every feature on every plan. <b>{trialWords.charAt(0).toUpperCase() + trialWords.slice(1)}.</b> One-on-one setup call included.
                </p>
                {/* getFoundingOffer hands back the offer only while it is open. The seat count and the date are the database's. */}
                {offer ? (
                  <p data-offer-line className={room.fine}>
                    <b>Founding shops:</b> the first {offer.seatsTotal} companies get {offerLength(offer)} free.
                    {offerShowsSeatCount(offer) ? ` ${offerSeatsLeft(offer)} of ${offer.seatsTotal} seats left.` : ""} Ends {offerLastDay(offer)}.{" "}
                    <Link href={FOUNDING_OFFER_HREF} data-track="home-software-terms">
                      The terms
                    </Link>
                  </p>
                ) : null}
                <div className={room.pair}>
                  <Link id={SOFTWARE_TRIAL_ID} href="/signup" data-track="home-software-trial" className={room.gold}>
                    {trialButton} <ArrowRight aria-hidden="true" />
                  </Link>
                  <Link href={SOFTWARE_HOME_PATH} data-track="home-software-see" className={room.ghost}>
                    See the software
                  </Link>
                </div>
              </div>
              <Link href={SOFTWARE_HOME_PATH} data-track="home-software-picture" className={room.screen}>
                <Shot picture={HOME_PICTURES.dispatch} sizes="(min-width: 1024px) 54rem, 92vw" />
              </Link>
            </div>

            {/* One job through the software, as a thin gold line over the five stops it names. It draws itself once, Lead to Paid, each stop
                lighting as the line reaches it: plain CSS (.home-job-* in app/globals.css) that ends exactly as it
                is written here, and does nothing for a visitor who asked for less motion. See HomeJobFlowMotion. */}
            <div id={JOB_FLOW_ID} className={room.flow} data-job-flow>
              <p className="sr-only">One job in the software goes through five stops:</p>
              <div className="relative">
                <span aria-hidden="true" className="home-job-line pointer-events-none absolute left-[10%] right-[10%] top-[5px] h-px bg-[linear-gradient(90deg,rgba(212,175,88,0.15),#b8924a_18%,#f2d58a_50%,#b8924a_82%,rgba(212,175,88,0.15))]" />
                <ol className="relative grid grid-cols-5">
                  {HOME_JOB_STOPS.map((stop, i) => (
                    <li key={stop.step} data-job-stop style={{ "--i": i } as CSSProperties} className="relative flex flex-col items-center gap-2 text-center">
                      <span aria-hidden="true" className="home-job-dot h-[11px] w-[11px] rounded-full border border-[#f2d58a] bg-[#1b1710] shadow-[0_0_0_3px_rgba(212,175,88,0.22)]" />
                      <span className="home-job-label text-[10.5px] font-semibold uppercase tracking-[0.05em] text-[#efe4c9] sm:text-[13px] sm:tracking-[0.14em]">{stop.step}</span>
                    </li>
                  ))}
                </ol>
              </div>
              <HomeJobFlowMotion flowId={JOB_FLOW_ID} />
            </div>
            <ol data-stops className={room.stops}>
              {HOME_JOB_STOPS.map((stop) => (
                <li key={stop.step}>
                  <div>
                    <Shot picture={stop.picture} sizes="(min-width: 1024px) 18rem, (min-width: 640px) 36vw, 62vw" className={stop.tall ? room.tall : undefined} />
                  </div>
                  <p>{stop.text}</p>
                </li>
              ))}
            </ol>

            <ul className={room.links}>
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
                  <Link href={link.href} data-track="home-software-link">
                    {link.label}
                  </Link>
                </li>
              ))}
              <li>
                Before you decide:{" "}
                <Link href={`${SITE_MENU_PRICING.href}#not-yet`} data-track="home-software-not-yet">
                  what it does not do yet
                </Link>
              </li>
            </ul>
          </div>
        </section>

        {/* ---------- 6. the field tools and the tool store ---------- */}
        <section id="field" aria-labelledby="home-field" className={`${room.room} ${room.cream}`}>
          <div className={`${room.wrap} ${room.fieldGrid}`}>
            <div data-tech-row className={room.bench}>
              <h2 id="home-field" className={room.title}>
                Field tools
              </h2>
              <p className={room.sub}>Free, on your phone, no account.</p>
              <Link href="/resources/superheat-subcooling-calculator" data-track="home-tech-field" className={room.screen}>
                <Shot picture={HOME_PICTURES.superheat} sizes="(min-width: 1024px) 44rem, 92vw" />
              </Link>
              <ul className={room.chips}>
                {fieldTools.map((tool) => (
                  <li key={tool.href}>
                    <Link href={tool.href} data-track="home-tech-field-tool">
                      {tool.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
            <div data-tech-row className={room.shelves}>
              <h3 className={room.title}>Tool store</h3>
              <p className={room.sub}>{tools} tools: what to buy first, and what to skip.</p>
              <ul>
                {shelves.map((shelf) => (
                  <li key={shelf.id}>
                    <Link href={`${TOOLS_PATH}#shelf-${shelf.id}`} data-track="home-tech-shelf">
                      <span>{shelf.label}</span>
                      <b>{shelf.count}</b>
                    </Link>
                  </li>
                ))}
              </ul>
              <div className={room.pair}>
                <Link href={TOOLS_PATH} data-track="home-tech-tools" className={room.ink}>
                  Open the store <ArrowRight aria-hidden="true" />
                </Link>
                <Link href={`${TOOLS_PATH}/bag`} data-track="home-tech-bag" className={room.inkGhost}>
                  Whole-bag checklist
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* ---------- 7. free for owners ---------- */}
        <section id="owners" aria-labelledby="home-owners" className={`${room.room} ${room.olive} scroll-mt-20`}>
          <div className={room.wrap}>
            <div className={room.head}>
              <div>
                <h2 id="home-owners" className={room.title}>
                  Check your numbers first.
                </h2>
                <p className={room.sub}>
                  Three free tools in order, about <b>{firstPathMinutes} minutes</b>. No account.
                </p>
              </div>
              <Link href={RESOURCES_PATH} data-track="home-owner-all" className={room.ghost}>
                All {INTERACTIVE_TOOL_COUNT} free tools <ArrowRight aria-hidden="true" />
              </Link>
            </div>
            <div className={room.ownerGrid}>
              <Link href={LABOR_WORKSPACE_PATH} data-track="home-owner-example" className={room.screen}>
                <Shot picture={HOME_PICTURES.labor} sizes="(min-width: 1024px) 36rem, 92vw" />
                <span>The example shop has to charge $121 an hour. Put your own numbers in.</span>
              </Link>
              <ol data-first-path className={room.steps}>
                {firstPath.map((step, i) => (
                  <li key={step.toolId}>
                    <Link href={step.tool.href} data-track={`home-owner-first-${i + 1}`}>
                      <b>{i + 1}</b>
                      <span>
                        <strong>{step.step}</strong>
                        {step.why}
                        <em>
                          {step.tool.shortTitle} · {step.tool.minutes} min
                        </em>
                      </span>
                      <ArrowRight aria-hidden="true" />
                    </Link>
                  </li>
                ))}
              </ol>
            </div>
            <div data-owner-groups className={room.groups}>
              {ownerGroups.map((group) => (
                <div key={group.name}>
                  <h3>{group.name}</h3>
                  <ul>
                    {group.links.map((link) => (
                      <li key={link.href}>
                        <Link href={link.href} data-track="home-owner-tool">
                          {link.label}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
            <p className={room.plus}>
              Plus{" "}
              {[menuLink("/resources/templates", "templates"), menuLink("/resources/forms", "printable forms"), menuLink("/insights", "guides"), menuLink("/resources/library", "videos and articles"), { href: "/resources/embed", label: "a calculator for your own site" }].map((link, i, all) => (
                <span key={link.href}>
                  <Link href={link.href} data-track="home-owner-plus">
                    {link.label}
                  </Link>
                  {i < all.length - 2 ? ", " : i === all.length - 2 ? " and " : "."}
                </span>
              ))}
            </p>
          </div>
        </section>

        {/* ---------- 8. the directory, kept slim: homeowners are a different audience ---------- */}
        <section aria-labelledby="home-directory" className={`${room.strip} ${room.cream}`}>
          <div className={`${room.wrap} ${room.stripRow}`}>
            <div>
              <h2 id="home-directory" className={room.subTitle}>
                Find a contractor, or list your business free.
              </h2>
              <p data-directory-line className={room.sub}>
                {directoryCount ? (
                  <>
                    <b>{directoryCount}</b> {directoryCount === 1 ? "business" : "businesses"} listed.{" "}
                  </>
                ) : null}
                A person checks every listing.
              </p>
            </div>
            <div className={room.pair}>
              <Link href={DIRECTORY_PATH} data-track="home-directory" className={room.ink}>
                Browse the directory
              </Link>
              <Link href={DIRECTORY_LIST_PATH} data-track="home-directory-list" className={room.inkGhost}>
                List your business
              </Link>
            </div>
          </div>
        </section>

        {/* ---------- 9. who builds it ---------- */}
        <section aria-labelledby="home-who" className={`${room.room} ${room.dark}`}>
          <div className={`${room.wrap} ${room.whoGrid}`}>
            {/* The owner's own picture, the same small file /about shows: it is never shown larger (about.ts). */}
            <Image src={FOUNDER_PHOTO.src} alt={FOUNDER_PHOTO.alt} width={FOUNDER_PHOTO.width} height={FOUNDER_PHOTO.height} sizes="200px" unoptimized className="h-auto w-[200px] shrink-0 rounded-xl border border-[rgba(212,175,88,0.45)]" />
            <div>
              <h2 id="home-who" className={room.title}>
                Built by an HVAC company owner, in {COMPANY_FACTS.location}.
              </h2>
              <p className={room.sub}>
                {FOUNDER.name} has {FOUNDER.yearsInTrade} years in HVAC and owns an HVAC company. The lessons and the simulator come from that work and from the makers&rsquo; own documents.
              </p>
              <Link href={ABOUT_PATH} data-track="home-about" className={room.more}>
                About the company <ArrowRight aria-hidden="true" />
              </Link>
            </div>
            <ul className={room.channels}>
              {YOUTUBE_CHANNELS.map((channel) => (
                <li key={channel.key}>
                  <a href={channel.url} target="_blank" rel="noopener" data-track={`home-youtube-${channel.key}`}>
                    <span>
                      <em>YouTube</em>
                      <strong>{channel.label}</strong>
                      {channel.key === "hvac-exploration" ? "How the equipment works, in 3D." : "Running the business, and the software."}
                    </span>
                    <ExternalLink aria-hidden="true" />
                    <span className="sr-only">Opens YouTube in a new tab.</span>
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* ---------- 10. one closing ask for each audience ---------- */}
        <section aria-label="Where to start" className={room.close}>
          <div className={room.closeTech}>
            <div>
              <h2 className={room.title}>Take a service call.</h2>
              <p className={room.sub}>Free. It is a simulator, so nothing can hurt you.</p>
              <Link href={HVAC_LAB_PATH} data-track="home-final-lab" className={room.gold}>
                Open the Lab <ArrowRight aria-hidden="true" />
              </Link>
            </div>
          </div>
          <div className={room.closeOwner}>
            <div>
              <h2 className={room.title}>Run one real job through it this week.</h2>
              <p data-final-trial className={room.sub}>
                {offer ? `Free for ${offerLength(offer)}, no card.` : `Free for ${PRICING_FACTS.trialDays} days, no card.`}
              </p>
              <Link href="/signup" data-track="home-final-trial" className={room.ink}>
                {trialButton} <ArrowRight aria-hidden="true" />
              </Link>
            </div>
          </div>
        </section>
      </main>
      {/* Phones only, and only while the software band is being read: the same trial button, one tap away. */}
      <HomeSoftwareStickyBar sectionId={SOFTWARE_BAND_ID} buttonId={SOFTWARE_TRIAL_ID} label={trialButton} note="No credit card to start" />
      {/* The same lockup as the top bar, over the footer's list of every page. */}
      <div className={room.foot}>
        <MarketingFooter
          brand={
            <span className={`${premium.bar} ${premium.logo}`}>
              <span className={premium.emblem}>
                <AltairLogo variant="white" size="lg" showWordmark={false} className="h-full w-full" />
              </span>
              <span className={premium.wordmark} aria-hidden="true">
                <span className={premium.name}>ALTAIR</span>
                <span className={premium.sub}>HVAC OPERATING SYSTEM</span>
              </span>
            </span>
          }
        />
      </div>
    </div>
  );
}
