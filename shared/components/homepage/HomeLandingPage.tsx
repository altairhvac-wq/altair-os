import Link from "next/link";
import { swipeItem, swipeRow } from "@/shared/components/marketing/phone/phone-classes";
import { Check } from "lucide-react";
import { listPublicSaasCatalogPlans, SAAS_TRIAL_CONFIG } from "@/lib/saas-billing/catalog";
import { HeroCommercialVideo } from "@/shared/components/auth/HeroCommercialVideo";
import { PRODUCT_TOUR_VIDEO } from "@/shared/lib/site/product-tour-video";
import { HomepageNav } from "@/shared/components/homepage/HomepageNav";
import { HomepagePricingSection } from "@/shared/components/homepage/HomepagePricingSection";
import { HomeStickyTrialBar } from "@/shared/components/homepage/HomeStickyTrialBar";
import { HomeTryItSection } from "@/shared/components/homepage/HomeTryItSection";
import { CallRequestForm } from "@/shared/components/marketing/CallRequestForm";
import { MarketingFaqSection } from "@/shared/components/marketing/MarketingFaqSection";
import { MarketingFooter } from "@/shared/components/marketing/MarketingFooter";
import { FoundingOfferNote, FoundingOfferRibbon } from "@/shared/components/marketing/FoundingOfferBlocks";
import { FoundingOfferProvider, FreeLength, OfferSwitch, TrialButtonLabel } from "@/shared/components/marketing/FoundingOfferContext";
import { ToolStrip } from "@/shared/components/resources/hub/ToolCards";
import { INTERACTIVE_TOOL_COUNT, hubTool } from "@/shared/lib/resources/tool-hub";
import { ABOUT_PATH, FOUNDER } from "@/shared/lib/site/about";
import { VIDEO_PAGE_PATH } from "@/shared/lib/site/commercial-video";
import { FIVE_USER_PRICE_COMPARISON } from "@/shared/lib/site/comparison-pages";
import type { FoundingOffer } from "@/shared/lib/site/founding-offer";
import { SOFTWARE_PAGES, SOFTWARE_PAGE_ORDER } from "@/shared/lib/site/internal-links";

/**
 * The logged-out homepage.
 *
 * ============ WHY IT IS A LANDING PAGE AGAIN ============
 * From 2026-10-31 the homepage was the sign-in form with a product panel
 * beside it. The 2026-11-12 site audit found that a stranger arriving from a
 * video or a search landed on a password box: on a phone the form filled the
 * first screen and the trial button sat under it. Most visitors are new (the
 * returning ones have the app installed or bookmarked), so the first screen
 * now says what the product is, what it costs and how to try it, and "Sign
 * in" is one tap away in the hero and in the bar at the top.
 *
 * Nothing here is typed twice: the price comes from the plan catalog, the
 * comparison from the same constant /pricing uses, and the onboarding,
 * pricing and FAQ blocks are the ones the search landing pages render.
 * The old screen is kept as LoginLandingPage; /login is unchanged.
 *
 * ============ WAYS DEEPER (2026-11-20) ============
 * 76 of the 84 visits that started here left after one page: the page
 * offered six trial buttons and little for a visitor not ready to try. Under
 * the film there is now a "Start here" strip (two free tools and the one-job
 * video, with a jump to each step of that job), and the free tools moved up
 * from the bottom with previews of what each one gives you. The trial stays
 * the main button; these are the second path.
 *
 * ============ HANDS-ON (2026-11-21) ============
 * The film moved beside the headline on wide screens, so the first screen
 * shows what the product is, what it costs, and the product itself. The five
 * tall still screenshots and the "Start here" strip were replaced by "Try it
 * right here" (HomeTryItSection): the software pages' hands-on demos, one tap
 * apart, each ending with its in-depth page and its moment in the job video.
 * The price comparison, the setup call and the founder note became one "Why
 * shops pick it" band (the setup-call card keeps id="onboarding" for old
 * links). The page got shorter and every section now leads somewhere.
 *
 * ============ A SMALLER FIRST STEP (2026-12-04) ============
 * In the 30 days to December 4, 77 visits started here and 71% left within
 * seconds having pressed nothing; 191 visitors produced one sign-up. The
 * first screen offered a software trial or nothing. The left side is now the
 * owner's 10-minute call (CallRequestForm): three things to fill in, and a
 * person with ten years in the trade on the other end. The trial is one line
 * under it, and still the button in the bar at the top.
 *
 * While the founding offer is open (migration 228, read by the page that
 * renders this) a ribbon above the first screen states it with the time left,
 * and the trial buttons carry its words. With no offer open none of that
 * renders and the buttons read as before.
 */

const focusRing =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c2a05a]/55 focus-visible:ring-offset-2 focus-visible:ring-offset-[#080907]";
const textLink = `font-semibold text-[#c2a05a] underline-offset-4 hover:text-[#e8d9ac] hover:underline ${focusRing}`;
/*
 * Light bands (2026-11-21, owner: "a little hard to look at when everything is black. I don't know where my
 * eyes should go"). The page alternates dark and warm-cream sections, with gold only where the eye should
 * land: the glow behind the film, our row in the price comparison, and the closing band.
 */
const lightBand = "bg-[linear-gradient(180deg,#f8f3ea_0%,#f2eadb_100%)] text-[#14120e]";
const lightEyebrow = "text-[11px] font-semibold uppercase tracking-[0.16em] text-[#77591B]";
const lightCard =
  "rounded-2xl border border-[#e4d9c4] bg-white shadow-[0_1px_2px_rgba(20,18,14,0.04),0_14px_34px_-24px_rgba(90,68,24,0.35)]";
const lightFocus =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#a4823a]/60 focus-visible:ring-offset-2 focus-visible:ring-offset-[#f5efe3]";
const lightLink =
  "font-semibold text-[#77591B] underline-offset-4 hover:text-[#14120e] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#a4823a]/60";

const HOME_TRAINING = [
  {
    href: "/hvac-lab",
    title: "HVAC Lab",
    text: "A no-heat call on a 3D gas furnace. Put the meter leads on it, prove the fault, get a score.",
    cta: "Take a call",
    image: "/marketing/hvac-lab/furnace-open.webp",
    // A close crop of the open cabinet: burners, inducer and board.
    fit: "object-[54%_50%] scale-[1.7]",
    track: "home-training-lab",
  },
  {
    href: "/school",
    title: "HVAC School",
    text: "3D video lessons in seven levels, from how heat moves to chiller plants, with questions in every one.",
    cta: "Open the school",
    image: "https://i.ytimg.com/vi/J0k2OtBatww/mqdefault.jpg",
    fit: "",
    track: "home-training-school",
  },
] as const;

function lowestMonthlyPrice(): number | null {
  const prices = listPublicSaasCatalogPlans()
    .map((plan) => plan.monthlyPriceUsd)
    .filter((price): price is number => typeof price === "number");
  return prices.length ? Math.min(...prices) : null;
}

/** The short promises under the hero buttons; each one is stated in the FAQ (shared/lib/site/faq.ts). */
function trustPoints(fromPrice: number | null): string[] {
  return [
    "No credit card to start",
    fromPrice !== null ? `From $${fromPrice}/month after` : "Monthly or annual plans",
    "No long-term contract",
  ];
}

/**
 * The home page's own headline (owner picked option A, 2026-11-24): what an owner gets back, then what the
 * product is. The sign-in page keeps LOGIN_HERO_TITLE.
 */
const HOME_HERO_TITLE = "Get your evenings back. Every job, from first call to paid, in one place.";

/** The phone trial bar shows once the first of these has scrolled past, and hides while any is on screen. */
const STICKY_WATCH_IDS = ["home-hero-cta", "home-closing-cta"] as const;

/** The tools shown on the homepage strip; the hub has the rest. */
const HOME_TOOLS = ["labor-workspace", "invoice-builder", "technician-pay", "break-even"].map(hubTool);

export function HomeLandingPage({ offer = null }: { offer?: FoundingOffer | null }) {
  const fromPrice = lowestMonthlyPrice();
  const trialDays = SAAS_TRIAL_CONFIG.durationDays;
  const comparison = FIVE_USER_PRICE_COMPARISON;

  return (
    <FoundingOfferProvider offer={offer}>
    <div className="mc-homepage relative min-h-dvh overflow-x-clip bg-[#080907] text-[#f3ebdd]">
      <HomepageNav />
      <main className="relative">
        {/* 1. DARK, with one warm light behind the film: the first place the eye goes. */}
        <section className="relative isolate px-5 pb-14 pt-24 sm:px-8 sm:pt-28 lg:pb-16 lg:pt-24">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(55%_65%_at_72%_42%,rgba(194,160,90,0.22)_0%,rgba(194,160,90,0.06)_45%,transparent_75%),linear-gradient(180deg,#0d110c_0%,#080907_100%)]"
          />
          <FoundingOfferRibbon />
          <div className="mx-auto grid max-w-7xl items-center gap-x-12 gap-y-7 lg:grid-cols-[minmax(0,0.92fr)_minmax(0,1.28fr)] lg:gap-y-0">
            <div className="text-center lg:col-start-1 lg:row-start-1 lg:self-end lg:text-left">
              <p className="inline-flex items-center rounded-full border border-[rgba(194,160,90,0.35)] bg-[rgba(164,130,58,0.12)] px-3.5 py-1.5 text-[11px] font-semibold uppercase tracking-[0.18em] text-[#e8d9ac]">
                HVAC and field service software
              </p>
              <h1 className="ah-hero-display mt-4 text-[2.2rem] font-normal leading-[1.12] tracking-[-0.015em] text-[#fff9ea] sm:text-[3rem] sm:leading-[1.08] lg:text-[2.9rem] [@media(max-height:820px)]:lg:text-[2.4rem]">
                {HOME_HERO_TITLE}
              </h1>
              <p className="mt-3 text-[13px] leading-relaxed text-[#c9bfae] sm:text-sm">
                Built by {FOUNDER.name}: {FOUNDER.yearsInTrade} years in HVAC, passed on to small shops.
              </p>
            </div>
            {/* The product tour (owner 2026-11-25: "I want it on our homepage ... a little bit better of a presence"):
                every feature, one by one, on the real app. A short preview loops muted; "Watch" plays the full tour with
                sound. The step-by-step one-job demo lives on VIDEO_PAGE_PATH. */}
            <section aria-labelledby="home-video-heading" className="lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:self-center">
              <h2 id="home-video-heading" className="mb-3 text-center text-[11px] font-semibold uppercase tracking-[0.2em] text-[#e8d9ac] lg:text-left">
                Everything you get, in {PRODUCT_TOUR_VIDEO.durationLabel}
              </h2>
              <figure className="relative overflow-hidden rounded-[1.4rem] border border-[rgba(194,160,90,0.32)] bg-[#131712] shadow-[0_50px_120px_-40px_rgba(0,0,0,0.95),0_0_110px_-30px_rgba(194,160,90,0.55)]">
                <HeroCommercialVideo
                  video={{
                    preview: PRODUCT_TOUR_VIDEO.preview,
                    full: PRODUCT_TOUR_VIDEO.file,
                    poster: PRODUCT_TOUR_VIDEO.poster,
                    watchLabel: "Watch the product tour",
                    watchDetail: `${PRODUCT_TOUR_VIDEO.durationLabel} · with sound`,
                    ariaLabel: "The Altair Operating System product tour: every feature on the real app, with sample data.",
                    button: "center",
                  }}
                />
              </figure>
              <p className="mt-3 text-center text-xs text-[#8e826f] lg:text-left">
                Every screen is the real product with a made-up sample company.{" "}
                <Link href={VIDEO_PAGE_PATH} className={textLink}>
                  Watch one job from first call to paid (2:27)
                </Link>
              </p>
            </section>

            <div className="text-center lg:col-start-1 lg:row-start-2 lg:self-start lg:text-left">
              {/* id="call": "request a call" links on other pages land here (CALL_FORM_HREF). */}
              <div id="call" className="mx-auto max-w-[34rem] scroll-mt-24 lg:mx-0 lg:mt-5">
                <CallRequestForm source="home" />
              </div>
              {/* The trial is the second path on this screen, one line under the call. */}
              <p className="mt-5 text-sm text-[#d6ccba]">
                Or skip the call:{" "}
                <Link id="home-hero-cta" href="/signup" data-cta="home-hero" className={textLink}>
                  <OfferSwitch when="closed">start your {trialDays}-day free trial</OfferSwitch>
                  <OfferSwitch when="open">
                    <TrialButtonLabel>start free</TrialButtonLabel>
                  </OfferSwitch>
                </Link>{" "}
                or{" "}
                <Link href="#home-try-heading" data-track="home-hero-try" className={textLink}>
                  try it here first
                </Link>
                .
              </p>
              <ul className="mx-auto mt-4 flex max-w-[34rem] flex-wrap justify-center gap-x-5 gap-y-2 text-left text-[13px] text-[#d6ccba] lg:mx-0 lg:justify-start">
                {trustPoints(fromPrice).map((point) => (
                  <li key={point} className="flex items-start gap-1.5">
                    <Check aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-[#c2a05a]" />
                    {point}
                  </li>
                ))}
              </ul>
              <p className="mt-4 text-[13px] text-[#8e826f]">
                Already a customer?{" "}
                <Link href="/login" className={textLink}>
                  Sign in
                </Link>
              </p>
            </div>

          </div>
        </section>

        {/* 2. LIGHT: the hands-on part, then one card per software page. */}
        <div className={`${lightBand} pb-16 sm:pb-24`}>
          <HomeTryItSection />

          {/* One link per software page, in the words owners search with. */}
          <section aria-labelledby="home-software-heading" className="px-5 pt-16 sm:px-8 sm:pt-20">
            <div className="mx-auto max-w-6xl">
              <p className={lightEyebrow}>Each part of the job</p>
              <h2
                id="home-software-heading"
                className="mt-3 text-[1.4rem] font-semibold tracking-tight text-[#14120e] sm:text-[1.75rem]"
              >
                Dispatch, estimates and invoices on one record.
              </h2>
              {/* Five pages: one row on a computer, so no card is left alone under the other four (2026-12-04). */}
              <ul className={`mt-6 grid gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 ${swipeRow}`}>
                {SOFTWARE_PAGE_ORDER.map((path) => {
                  const page = SOFTWARE_PAGES[path];
                  return (
                    <li key={path} className={swipeItem}>
                      <Link
                        href={page.href}
                        className={`group flex h-full flex-col p-5 transition-[border-color,box-shadow] hover:border-[#c2a05a] hover:shadow-[0_18px_40px_-22px_rgba(120,90,30,0.45)] ${lightCard} ${lightFocus}`}
                      >
                        <span className="block text-base font-semibold text-[#14120e]">{page.label}</span>
                        <span className="mt-2 block text-sm leading-relaxed text-stone-600">{page.text}</span>
                        <span className="mt-auto pt-4 text-[13px] font-semibold text-[#77591B] group-hover:text-[#14120e]">
                          See how it works →
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          </section>
        </div>

        {/* 3. DARK OLIVE: the free tools. */}
        <div className="relative isolate px-5 py-16 sm:px-8 sm:py-24">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(50%_60%_at_15%_0%,rgba(194,160,90,0.14)_0%,transparent_70%),linear-gradient(180deg,#10150f_0%,#0b0e0a_100%)]"
          />
          <div className="mx-auto max-w-6xl">
            <ToolStrip
              id="home-tools-heading"
              tone="dark"
              tools={HOME_TOOLS}
              eyebrow="Free, no account"
              heading="Free tools for the numbers that run a shop."
              intro="Each one opens with a worked example you can change. Your numbers stay in your browser."
              hubLabel={`All ${INTERACTIVE_TOOL_COUNT} free tools`}
            />

            {/* The School and the Lab draw most of the site's people (2026-12-17): owners should see them as something their techs get. */}
            <section aria-labelledby="home-training-heading" className="mt-14 border-t border-white/10 pt-12">
              <p className="text-[12px] font-semibold uppercase tracking-[0.16em] text-[#c2a05a]">Free for your techs</p>
              <h2 id="home-training-heading" className="mt-3 text-[1.4rem] font-semibold tracking-tight text-[#fff9ea] sm:text-[1.75rem]">
                Train your crew on the same site.
              </h2>
              <ul className="mt-6 grid gap-4 md:grid-cols-2">
                {HOME_TRAINING.map((item) => (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      data-track={item.track}
                      className="group grid h-full grid-cols-[7.5rem_minmax(0,1fr)] items-center gap-4 rounded-2xl border border-white/12 bg-white/[0.04] p-4 transition-colors hover:border-[#c2a05a] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c2a05a]/60 sm:grid-cols-[10rem_minmax(0,1fr)]"
                    >
                      <span className="block overflow-hidden rounded-xl bg-black/30">
                        {/* eslint-disable-next-line @next/next/no-img-element -- small static picture, already sized */}
                        <img src={item.image} alt="" width={320} height={200} loading="lazy" decoding="async" className={`aspect-[16/10] w-full object-cover ${item.fit}`} />
                      </span>
                      <span className="min-w-0">
                        <span className="block text-base font-semibold text-[#fff9ea]">{item.title}</span>
                        <span className="mt-1.5 block text-sm leading-relaxed text-[#d6ccb6]">{item.text}</span>
                        <span className="mt-2 block text-[13px] font-semibold text-[#e2c27e] group-hover:text-[#fff9ea]">{item.cta} →</span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          </div>
        </div>

        {/* 4. LIGHT: why shops pick it. */}
        <section aria-labelledby="home-why-heading" className={`${lightBand} px-5 py-16 sm:px-8 sm:py-24`}>
          <div className="mx-auto max-w-6xl">
            <p className={lightEyebrow}>Why shops pick it</p>
            <h2
              id="home-why-heading"
              className="mt-3 text-[1.6rem] font-semibold tracking-tight text-[#14120e] sm:text-[2.1rem]"
            >
              Priced for small shops. Set up with you. Built by one of you.
            </h2>
            {/* The price card on the left, the two short cards stacked beside it, so none sits half empty (2026-12-04). */}
            <div className={`mt-8 grid gap-4 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] ${swipeRow}`}>
              <div className={`flex flex-col p-5 sm:p-6 lg:row-span-2 ${lightCard} ${swipeItem}`}>
                <p className="text-sm font-semibold text-[#14120e]">What a {comparison.users}-person shop pays each month</p>
                <ul className="mt-3 space-y-1.5">
                  {comparison.rows.map((row) => (
                    <li
                      key={row.name}
                      className={`flex items-baseline justify-between gap-4 rounded-lg px-3 py-2.5 lg:py-3.5 ${
                        row.ours ? "bg-[#14120e] text-[#fff9ea]" : "bg-[#f7f2e8]"
                      }`}
                    >
                      <span className="min-w-0">
                        <span className={`block text-[15px] font-semibold ${row.ours ? "text-[#fff9ea]" : "text-stone-700"}`}>
                          {row.name}
                        </span>
                        <span className={`block text-xs ${row.ours ? "text-[#c9bfae]" : "text-stone-500"}`}>
                          {row.plan} plan
                        </span>
                      </span>
                      <span
                        className={`shrink-0 text-lg font-semibold tabular-nums ${row.ours ? "text-[#e8d9ac]" : "text-stone-700"}`}
                      >
                        ${row.monthlyUsd}/mo
                      </span>
                    </li>
                  ))}
                </ul>
                <p className="mt-auto pt-4 text-xs leading-relaxed text-stone-500">
                  Monthly list prices for {comparison.users} users, checked {comparison.checkedOn} on each company&apos;s
                  own pricing page. Plans differ in what they include.{" "}
                  <Link href={comparison.comparisonPath} className={lightLink}>
                    Full comparison
                  </Link>
                </p>
              </div>

              <div id="onboarding" className={`flex scroll-mt-24 flex-col p-5 sm:p-6 ${lightCard} ${swipeItem}`}>
                <p className="text-sm font-semibold text-[#14120e]">A one-on-one setup call, included</p>
                <p className="mt-3 text-sm leading-relaxed text-stone-600">
                  Every plan includes a free setup call on Zoom, booked at a time that suits you: setup, workflow
                  guidance and your questions. You book it from your workspace after you sign up.
                </p>
                <ul className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-sm text-stone-700">
                  {["Business setup", "Workflow guidance", "Your own questions"].map((item) => (
                    <li key={item} className="flex items-center gap-2">
                      <Check aria-hidden="true" className="h-4 w-4 shrink-0 text-[#a4823a]" />
                      {item}
                    </li>
                  ))}
                </ul>
                <p className="mt-auto pt-4 text-sm">
                  <Link href={VIDEO_PAGE_PATH} className={lightLink}>
                    How it works →
                  </Link>
                </p>
              </div>

              <div className={`flex flex-col p-5 sm:p-6 ${lightCard} ${swipeItem}`}>
                <p className="text-sm font-semibold text-[#14120e]">Built by an HVAC company owner</p>
                <p className="mt-3 text-sm leading-relaxed text-stone-600">
                  Altair Operating System is built by {FOUNDER.name}, who owns an HVAC company. Support email and the
                  one-on-one setup call both go to the founder.
                </p>
                <p className="mt-auto pt-4 text-sm">
                  <Link href={ABOUT_PATH} className={lightLink}>
                    About the company →
                  </Link>
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* 5. DARK with a warm light under the plans. */}
        <div className="relative isolate py-6 sm:py-10">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(45%_55%_at_50%_60%,rgba(194,160,90,0.16)_0%,transparent_70%),linear-gradient(180deg,#0b0e0a_0%,#080907_100%)]"
          />
          <HomepagePricingSection />
        </div>

        {/* 6. LIGHT: questions, and where else to go. */}
        <div className={`${lightBand} pb-12 pt-4 sm:pt-8`}>
          <MarketingFaqSection variant="light" />
          <nav aria-label="More for owners and technicians" className="px-5 pt-6 sm:px-8">
            <p className={`text-center ${lightEyebrow}`}>More on this site</p>
            <p className="mx-auto mt-2 flex max-w-3xl flex-wrap justify-center gap-x-6 text-sm">
              <Link href="/resources" className={`inline-flex min-h-9 items-center ${lightLink}`}>
                All free tools
              </Link>
              <Link href="/resources/templates" className={`inline-flex min-h-9 items-center ${lightLink}`}>
                Free templates
              </Link>
              <Link href="/for-techs" className={`inline-flex min-h-9 items-center ${lightLink}`}>
                For technicians
              </Link>
              <Link href="/directory" className={`inline-flex min-h-9 items-center ${lightLink}`}>
                Contractor directory
              </Link>
            </p>
          </nav>
        </div>

        {/* 7. GOLD: the one closing ask. */}
        <section className="relative isolate overflow-hidden px-5 py-16 text-center sm:px-8 sm:py-20">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(70%_120%_at_50%_0%,#e2c27e_0%,#b8954a_55%,#8f6f2c_100%)]"
          />
          <div className="mx-auto max-w-2xl">
            <h2 className="text-[1.6rem] font-semibold tracking-tight text-[#14120e] sm:text-[2.1rem]">
              Try it on your own jobs for <FreeLength>{trialDays} days</FreeLength>.
            </h2>
            <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-[#2a2416] sm:text-base">
              The whole system, no credit card. On the last day nothing is charged: pick a plan to keep going, or let
              it end.
            </p>
            <Link
              id="home-closing-cta"
              href="/signup"
              data-cta="home-closing"
              className="mt-7 inline-flex min-h-12 items-center justify-center rounded-lg bg-[#14120e] px-8 py-3.5 text-sm font-semibold text-[#fff9ea] shadow-[0_18px_40px_-18px_rgba(20,18,14,0.7)] transition-colors hover:bg-[#2a2620] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14120e]/60 focus-visible:ring-offset-2 focus-visible:ring-offset-[#c9a65c]"
            >
              <TrialButtonLabel>Start Your {trialDays}-Day Free Trial</TrialButtonLabel>
            </Link>
            <FoundingOfferNote className="mx-auto mt-6 max-w-md" />
          </div>
        </section>
      </main>
      <MarketingFooter />
      <HomeStickyTrialBar trialDays={trialDays} watchIds={STICKY_WATCH_IDS} />
    </div>
    </FoundingOfferProvider>
  );
}
