import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import type { ReactNode } from "react";
import { MarketingFooter } from "@/shared/components/marketing/MarketingFooter";
import { RESOURCES_EPA608_PATH, RESOURCES_LEAK_RATE_PATH, RESOURCES_PATH, RESOURCES_SUPERHEAT_PATH } from "@/shared/lib/resources/catalog";
import { SCHOOL_LEVELS, SCHOOL_PATH, isOpen } from "@/shared/lib/resources/school";
import { INTERACTIVE_TOOL_COUNT } from "@/shared/lib/resources/tool-hub";
import { ABOUT_PATH, COMPANY_FACTS, FOUNDER, SOFTWARE_HOME_PATH } from "@/shared/lib/site/about";
import { BAND, GOLD_PRIMARY_BUTTON, TONE } from "@/shared/lib/site/bands";
import { FOUNDING_OFFER_HREF, offerLastDay, offerLength, type FoundingOffer } from "@/shared/lib/site/founding-offer";
import { HVAC_LAB_PATH } from "@/shared/lib/site/hvac-lab-path";
import { PRICE_THE_CALL_PATH } from "@/shared/lib/site/price-the-call-path";
import { SITE_MENU_PRICING } from "@/shared/lib/site/site-menu";
import { UTAH_PRACTICE_EXAM_PATH } from "@/shared/lib/site/utah-pages";
import { TOOL_CATALOG } from "@/shared/lib/store/catalog";
import { TOOLS_PATH } from "@/shared/lib/store/paths";
import { DIRECTORY_LIST_PATH, DIRECTORY_PATH } from "@/shared/types/directory";
import { FrontDoorPicker } from "./FrontDoorPicker";
import { HomepageNav } from "./HomepageNav";

/**
 * The home page: the front door for everyone in HVAC.
 *
 * ============ WHY (owner, 2026-12-25) ============
 * "This is going to be the biggest name in HVAC. We have a lot of avenues that we want to connect properly and making
 * people feel like they need to know this website if they are HVAC." The audit that day: 322 of the month's visits
 * started in the HVAC Lab and 156 here, and half of the 156 left at once, because this page spoke only to shop owners.
 * Asked whether the home page should become the front door with the software one click in, the owner said "Yes, front
 * door". The sales page moved to /software unchanged.
 *
 * ============ HOW IT WORKS ============
 * One headline for the whole of Altair, then one question with two doors. Each door answers with one place to start
 * (in the dark first screen) and four more (in the warm-cream band under it). The footer already lists every page, so
 * the page stops after one band about who builds it.
 *
 * ============ THE LOOK: THE LANDING PAGE'S OWN COLORS ============
 * The first build of this page used the tool store's white ground and a 64 px headline. The owner, the same hour:
 * "it looks like we are zoomed in a little too far. It makes it hard for the eyes to read", then "It also doesn't look
 * as good as our previous landing page. I feel like it downgraded the colors we were using and now is a lot of white."
 * So this page is built from shared/lib/site/bands.ts, the same dark, warm-cream and premium-gold bands the landing
 * page (now /software) is built from, with that page's headline sizes. Nothing counts down here: the sign-up offer is
 * one plain line on the owner's side, in the ribbon's own words.
 *
 * Every number here is counted from the same lists the pages themselves are built from.
 */

const darkRing = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c2a05a]/70 focus-visible:ring-offset-2 focus-visible:ring-offset-[#080907]";
const lightRing = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#a4823a]/60 focus-visible:ring-offset-2 focus-visible:ring-offset-[#f5efe3]";
const eyebrow = "text-[11px] font-semibold uppercase tracking-[0.18em]";
const darkOutlineButton = `inline-flex min-h-12 items-center justify-center gap-2 rounded-lg border border-[rgba(230,227,220,0.25)] px-6 py-3.5 text-sm font-semibold text-[#f3ebdd] transition-colors hover:border-[#c2a05a] ${darkRing}`;

type Row = { readonly kind: string; readonly title: string; readonly text: string; readonly href: string; readonly track: string; readonly also?: { readonly href: string; readonly label: string; readonly track: string } };

/** The one place to start: the lit card of the dark band. The picture shows from a tablet up, so a phone's first screen stays words and one button. */
function Lead({ kind, title, text, picture, children }: { readonly kind: string; readonly title: string; readonly text: string; readonly picture: ReactNode; readonly children: ReactNode }) {
  return (
    <div className={`grid items-center gap-x-10 p-5 sm:grid-cols-[minmax(0,1fr)_minmax(0,14rem)] sm:p-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,25rem)] ${TONE.dark.cardLit}`}>
      <div>
        <div className="flex items-center gap-3">
          <p className={`${eyebrow} ${TONE.dark.eyebrow}`}>{kind}</p>
          <span className="rounded-full bg-[#c2a05a] px-2.5 py-0.5 text-[11px] font-semibold text-[#14120e]">Start here</span>
        </div>
        <h3 className={`ah-hero-display mt-2.5 text-[1.7rem] font-normal leading-[1.12] tracking-[-0.01em] sm:text-[2.1rem] ${TONE.dark.heading}`}>{title}</h3>
        <p className={`mt-2.5 max-w-xl text-[15px] leading-relaxed ${TONE.dark.body}`}>{text}</p>
        <div className="mt-5 flex flex-wrap items-center gap-2.5">{children}</div>
      </div>
      <div className="hidden sm:block">{picture}</div>
    </div>
  );
}

/** Four more places, as cards on the warm-cream band. */
function More({ heading, rows }: { readonly heading: string; readonly rows: readonly Row[] }) {
  return (
    <>
      <p className={`${eyebrow} ${TONE.light.eyebrow}`}>Also here</p>
      <h2 className={`ah-hero-display mt-2 text-[1.7rem] font-normal leading-[1.12] tracking-[-0.01em] sm:text-[2.1rem] ${TONE.light.heading}`}>{heading}</h2>
      <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {rows.map((row) => (
          <li key={row.href} className={`flex flex-col p-5 transition-[border-color,box-shadow] ${TONE.light.card} ${TONE.light.cardHover}`}>
            <Link href={row.href} data-track={row.track} className={`group block rounded-sm ${lightRing}`}>
              <span className={`${eyebrow} block ${TONE.light.eyebrow}`}>{row.kind}</span>
              <span className={`mt-2 flex items-start justify-between gap-3 text-base font-semibold ${TONE.light.heading}`}>
                {row.title}
                <ArrowRight aria-hidden="true" className="mt-1 h-4 w-4 shrink-0 text-[#a4823a] transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none" />
              </span>
              <span className={`mt-2 block text-sm leading-relaxed ${TONE.light.body}`}>{row.text}</span>
            </Link>
            {row.also ? (
              <Link href={row.also.href} data-track={row.also.track} className={`mt-auto inline-block rounded-sm pt-4 text-[13px] ${TONE.light.link} ${lightRing}`}>
                {row.also.label}
              </Link>
            ) : null}
          </li>
        ))}
      </ul>
    </>
  );
}

export function FrontDoor({ offer }: { readonly offer: FoundingOffer | null }) {
  const lessons = SCHOOL_LEVELS.reduce((count, level) => count + level.lessons.filter(isOpen).length, 0);

  const techRows: readonly Row[] = [
    { kind: "HVAC School", title: "Learn it step by step", text: `${lessons} free lessons in ${SCHOOL_LEVELS.length} levels, from heat and volts to whole chiller plants.`, href: SCHOOL_PATH, track: "home-tech-school" },
    {
      kind: "Practice exams",
      title: "EPA 608 practice test",
      text: "Core and Types I, II and III, with the rule quoted under each answer.",
      href: RESOURCES_EPA608_PATH,
      track: "home-tech-epa608",
      also: { href: UTAH_PRACTICE_EXAM_PATH, label: "In Utah? The state practice exam", track: "home-tech-utah-exam" },
    },
    {
      kind: "Field tools",
      title: "Superheat and subcooling",
      text: "R-410A, R-454B and R-32, from your gauge and clamp readings.",
      href: RESOURCES_SUPERHEAT_PATH,
      track: "home-tech-superheat",
      also: { href: RESOURCES_LEAK_RATE_PATH, label: "Refrigerant leak rate, both EPA methods", track: "home-tech-leak-rate" },
    },
    { kind: "Tool store", title: "What to buy first, and what to skip", text: `${TOOL_CATALOG.length} tools, each with when to buy it and when to skip it.`, href: TOOLS_PATH, track: "home-tech-tools" },
  ];

  const shopRows: readonly Row[] = [
    { kind: "Pricing game", title: "Price the Call", text: "Price five real service calls against your own shop's numbers. About three minutes.", href: PRICE_THE_CALL_PATH, track: "home-shop-price-the-call" },
    { kind: "Free tools", title: "Know your numbers", text: `${INTERACTIVE_TOOL_COUNT} free tools for the business side: labor rate, flat-rate price list, invoices, break-even. No account.`, href: RESOURCES_PATH, track: "home-shop-tools" },
    { kind: "Guides", title: "Guides with the math done in the page", text: "Pricing, invoicing and growing past the first truck.", href: "/insights", track: "home-shop-guides" },
    {
      kind: "Contractor directory",
      title: "List your business free",
      text: "A link to your website. A person checks every listing.",
      href: DIRECTORY_LIST_PATH,
      track: "home-shop-list",
      also: { href: DIRECTORY_PATH, label: "Or find a trade pro near you", track: "home-shop-directory" },
    },
  ];

  const intro = (
    <header className="max-w-3xl">
      <p className={`inline-flex items-center rounded-full border border-[rgba(194,160,90,0.35)] bg-[rgba(164,130,58,0.12)] px-3.5 py-1.5 ${eyebrow} text-[#e8d9ac]`}>For everyone in HVAC</p>
      {/* Three short lines on a phone, one line from a tablet up. The sizes are the landing page's own. */}
      <h1 className="ah-hero-display mt-4 text-[2.2rem] font-normal leading-[1.12] tracking-[-0.015em] text-[#fff9ea] sm:text-[3rem] sm:leading-[1.08]">
        <span className="block sm:inline">Learn it.</span> <span className="block sm:inline">Practice it.</span> <span className="block sm:inline">Run the shop.</span>
      </h1>
      <p className={`mt-3 max-w-2xl text-[15px] leading-relaxed sm:text-base ${TONE.dark.body}`}>
        Free HVAC lessons, a troubleshooting simulator, field tools, and the software that runs a shop. Built by an HVAC tech of {FOUNDER.yearsInTrade} years.
      </p>
    </header>
  );

  const techLead = (
    <Lead
      kind="HVAC Lab"
      title="Take a service call."
      text="Pick a gas furnace, an air conditioner, a heat pump, a boiler, a rooftop unit or a chiller plant. Put your meter anywhere, and find out why it isn't working. Free."
      picture={
        <Image
          src="/marketing/hvac-lab/furnace-open.webp"
          alt="The lab's gas furnace with both doors off, showing the burners, inducer, control board and blower"
          width={1100}
          height={1380}
          priority
          sizes="(min-width: 1024px) 25rem, (min-width: 640px) 14rem, 1px"
          className="mx-auto max-h-[21rem] w-auto object-contain drop-shadow-[0_30px_50px_rgba(0,0,0,0.6)]"
        />
      }
    >
      <Link href={HVAC_LAB_PATH} data-track="home-tech-lab" className={`${GOLD_PRIMARY_BUTTON} ${darkRing}`}>
        Open the Lab <ArrowRight aria-hidden="true" className="h-4 w-4" />
      </Link>
    </Lead>
  );

  const shopLead = (
    <Lead
      kind="Altair Operating System"
      title="Every job, from first call to paid, in one place."
      text="Calls, estimates, dispatch, the technician's phone, invoices and payments on one record. See the whole product, or try it with a sample company."
      picture={
        <Image
          src="/marketing/screenshots/tour/dispatch-board.webp"
          alt="Altair Operating System dispatch board: a map of today's jobs above a timeline with one row per technician"
          width={3840}
          height={2160}
          sizes="(min-width: 1024px) 25rem, (min-width: 640px) 14rem, 1px"
          className="w-full rounded-xl border border-[rgba(194,160,90,0.32)] shadow-[0_30px_70px_-30px_rgba(0,0,0,0.95),0_0_80px_-30px_rgba(194,160,90,0.5)]"
        />
      }
    >
      <Link href={SOFTWARE_HOME_PATH} data-track="home-shop-software" className={`${GOLD_PRIMARY_BUTTON} ${darkRing}`}>
        See the software <ArrowRight aria-hidden="true" className="h-4 w-4" />
      </Link>
      <Link href={SITE_MENU_PRICING.href} data-track="home-shop-pricing" className={darkOutlineButton}>
        Pricing
      </Link>
      {/* getFoundingOffer hands back the offer only while it is open. */}
      {offer ? (
        <p className={`basis-full text-[13.5px] leading-relaxed ${TONE.dark.body}`}>
          <b className={`font-semibold ${TONE.dark.strong}`}>Founding shops:</b> the first {offer.seatsTotal} get {offerLength(offer)} free, no card. Ends {offerLastDay(offer)}.{" "}
          <Link href={FOUNDING_OFFER_HREF} data-track="home-shop-offer-terms" className={`rounded-sm ${TONE.dark.link} ${darkRing}`}>
            The terms
          </Link>
        </p>
      ) : null}
    </Lead>
  );

  return (
    <div className="mc-homepage relative min-h-dvh overflow-x-clip bg-[#080907] text-[#f3ebdd]">
      <HomepageNav />
      <main className="relative">
        <FrontDoorPicker
          intro={intro}
          tech={{ lead: techLead, more: <More heading="More for the person on the equipment." rows={techRows} /> }}
          shop={{ lead: shopLead, more: <More heading="More for the person running the shop." rows={shopRows} /> }}
        />

        <section aria-labelledby="front-door-who" className={`${BAND.olive} px-5 py-14 sm:px-8 sm:py-20`}>
          <div className="mx-auto max-w-6xl">
            <p className={`${eyebrow} ${TONE.dark.eyebrow}`}>Who builds it</p>
            <h2 id="front-door-who" className={`ah-hero-display mt-2 max-w-3xl text-[1.7rem] font-normal leading-[1.12] tracking-[-0.01em] sm:text-[2.1rem] ${TONE.dark.heading}`}>
              Built by an HVAC company owner, in {COMPANY_FACTS.location}.
            </h2>
            <p className={`mt-3 max-w-2xl text-[15px] leading-relaxed ${TONE.dark.body}`}>
              {FOUNDER.name} has {FOUNDER.yearsInTrade} years in HVAC and owns an HVAC company. The lessons and the simulator come from that work and from the makers&rsquo; own documents.
            </p>
            <Link href={ABOUT_PATH} data-track="home-about" className={`mt-6 ${darkOutlineButton}`}>
              About the company <ArrowRight aria-hidden="true" className="h-4 w-4" />
            </Link>
          </div>
        </section>
      </main>
      <MarketingFooter />
    </div>
  );
}
