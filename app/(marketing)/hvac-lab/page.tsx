import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { HomepageNav } from "@/shared/components/homepage/HomepageNav";
import { MarketingFooter } from "@/shared/components/marketing/MarketingFooter";
import { InstallAppButton } from "@/shared/components/pwa/InstallAppButton";
import { LabAppCover } from "@/shared/components/resources/hvac-lab/LabAppShell";
import { LabHome } from "@/shared/components/resources/hvac-lab/LabHome";
import { BulletList, DataTable, FaqList, type FaqItem, GuideLayout, GuideSection, RelatedGrid, type Source, SourceList } from "@/shared/components/resources/tools/ToolGuide";
import { JsonLdScript } from "@/shared/components/site/JsonLdScript";
import { FAULTS, SECTIONS } from "@/shared/lib/hvac-lab/faults";
import { GOOD_PARTS, startFurnace, stepFurnace } from "@/shared/lib/hvac-lab/furnace";
import { takeReading } from "@/shared/lib/hvac-lab/evidence";
import { TERMINALS } from "@/shared/lib/hvac-lab/points";
import { TOUR } from "@/shared/lib/hvac-lab/tour";
import { SCHOOL_PATH } from "@/shared/lib/resources/school";
import { ARTICLE_AUTHOR } from "@/shared/lib/site/about";
import { HVAC_LAB_PATH } from "@/shared/lib/site/hvac-lab-path";
import { LAB_APP_METADATA } from "@/shared/lib/site/lab-app";
import { PRICE_THE_CALL_PATH } from "@/shared/lib/site/price-the-call-path";
import { buildPublicSocialMetadata, PUBLIC_SITE_NAME, PUBLIC_SITE_ORIGIN } from "@/shared/lib/site/public-site";

/**
 * /hvac-lab: a gas furnace to troubleshoot in the browser. The bench is a
 * client component that loads on demand; everything on this page is static
 * HTML, including the table of readings, which is worked out at build time by
 * the same furnace model the bench runs (shared/lib/hvac-lab).
 *
 * Inside the installed Lab app this page is never seen: the app has its own front (a title screen, a board of units,
 * the player's card, rooms to play a call together), drawn over it by LabAppShell. The page stays as it is for
 * search and for a browser tab.
 */

const TITLE = "Free HVAC Troubleshooting Simulator: Furnace, AC, Heat Pump, Boiler, Rooftop Unit and More";
const H1 = "Free HVAC troubleshooting simulator";
const DESCRIPTION =
  "Troubleshoot a gas furnace, an air conditioner, a heat pump, a mini split, a gas pack, a boiler, a 40-ton commercial rooftop unit, a restaurant walk-in, a 500-ton chiller plant and a school's air handler in your browser. Put a meter on the test points, read volts, ohms, amps, pressures, temperatures and error codes, and prove what's wrong. 282 problems, free, no account.";
const PUBLISHED = "2026-12-13T00:00:00.000Z";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  ...buildPublicSocialMetadata({ path: HVAC_LAB_PATH, title: TITLE, description: DESCRIPTION }),
  // This page offers the HVAC Lab app, not the business software's (shared/lib/site/lab-app.ts).
  ...LAB_APP_METADATA,
};

const UNITS = { volts: "volts", ohms: "ohms", microamps: "microamps", amps: "amps", pressure: "in. w.c.", temperature: "°F", look: "" } as const;

/** The healthy furnace's own readings, step by step. */
function healthyReadings(): readonly (readonly string[])[] {
  return TOUR.map((stop) => {
    const controls = { serviceSwitch: true, callForHeat: stop.call, lifted: [] };
    let f = startFurnace(GOOD_PARTS, controls);
    for (let i = 0; i < 4000 && !(f.phase === stop.phase && f.phaseTime >= stop.seconds); i += 1) f = stepFurnace(f, GOOD_PARTS, controls, 0.1);
    const value = takeReading(f, GOOD_PARTS, stop.test);
    const digits = stop.test.tool === "pressure" ? 2 : stop.test.tool === "temperature" ? 0 : 1;
    return [stop.title, typeof value === "number" ? `${value.toFixed(digits)} ${UNITS[stop.test.tool]}` : value, stop.rule];
  });
}

const FAQ: readonly FaqItem[] = [
  { question: "Is the HVAC simulator free?", answer: "Yes. There is no account, no trial and no card. It runs in a web browser on a computer, a tablet or a phone." },
  {
    question: "What can I measure?",
    answer: `AC volts and ohms at ${new Set(TERMINALS.map((t) => t.node)).size} terminals, the flame signal in microamps, amps with a clamp, gas pressure in and out of the valve, draft pressure at the inducer and the pressure switch, vent and duct pressure, and supply and return air temperature. You can also look closely at parts like the filter, the hose and the igniter.`,
  },
  {
    question: "Do the readings change while the furnace runs?",
    answer: "Yes. The lab runs the furnace's whole sequence in real seconds, and every reading is worked out from its wiring at that moment. The igniter only has 120 volts during warm-up. The gas valve only has 24 volts after it. You can hold time at any step to take your reading.",
  },
  {
    question: "How does it know I proved the problem?",
    answer: `It runs all ${FAULTS.length} problems through the same furnace and checks which ones could have given the readings you took. When only one answer is left, you proved it. Fault codes don't count as proof, because a code tells you what the board saw, not which part failed.`,
  },
  {
    question: "Can I use it in class?",
    answer: "Yes, free. Put it on the projector or send students the link to this page. Pick one part of the furnace to practice, or let the lab choose at random. If your program would like something it doesn't do yet, tell us through the contact page.",
  },
  {
    question: "Is there an air conditioner too?",
    answer: "Yes. Pick the air conditioner on the lab and you get 30 no-cooling calls on a 3-ton R-410A split system: the 240 volt side, the contactor, the capacitor, the compressor, the fan, the safeties, and the refrigerant side with gauges, superheat and subcooling. Each call happens on its own summer day, from 84 to 100 degrees outside, so the readings change from call to call.",
  },
  {
    question: "Is there a heat pump?",
    answer: "Yes. 30 calls on a 3-ton R-410A heat pump with an electric air handler and two stages of heat strips, in winter and in summer: the reversing valve, defrost and its board, aux and emergency heat, the thermostat's O/B setting, and the refrigerant side read the heat pump way. Each call happens on its own day, from 22 to 92 degrees outside.",
  },
  {
    question: "Is there a mini split?",
    answer: "Yes. 31 calls on a single-zone inverter mini split (an outdoor unit and one wall head), in summer and in winter: power through S1 and S2, the S2 to S3 signal between the boards, the inverter and indoor boards, thermistors, the inverter compressor, the fans, the expansion valve, the reversing valve and defrost, and the drain, filters and remote. You read DC volts and the blink codes on the head and the outdoor board. The codes are the training unit's own, modeled on a common manufacturer's, so on a real unit always use its service manual.",
  },
  {
    question: "Is there a gas pack or package unit?",
    answer: "Yes. 31 calls on a 3-ton packaged gas/electric unit (gas heat, cooling and the blower in one cabinet), in winter and in summer: the inducer and pressure switch, a blocked flue hood, the spark igniter, the gas valve and gas pressure, the flame sensor, the limit and rollout switches, the contactor and capacitor, the refrigerant side, and the blower and ductwork. You read the board's red and amber lights, put a manometer on the gas valve's taps and read the flame signal in microamps. Its sequence, timings and codes follow a published gas pack manual.",
  },
  {
    question: "Is there a boiler?",
    answer: "Yes. 24 winter calls on a cast-iron gas boiler with a spark-lit pilot, heating radiators with hot water: the service switch and the low-water cutoff, system pressure (the expansion tank, the fill valve, air in the pipes), the circulator and a closed valve, the vent damper and its end switch, the spill switch, rollout and aux limit, the pilot, the flame rod, the gas valve and the gas supply. You read the control's status codes, the boiler's pressure gauge and the pipe temperatures as well as volts, ohms, amps, microamps and gas pressure.",
  },
  {
    question: "Is there a commercial rooftop unit?",
    answer: "Yes. 26 calls on a 40-ton commercial rooftop unit: 208 volt three-phase, three scroll compressors on one R-454B circuit, a supply fan on a variable-speed drive holding duct static for VAV boxes, an economizer, and a controller that names its alarms and keeps an alarm history. The calls cover phase loss and reversed phases, the 24 volt circuit and the fire alarm shutdown, a broken belt and a grounded fan motor, a closed fire damper, the economizer, contactor proving and lockouts, high and low pressure trips, charge and airflow problems, the condensate switch and the refrigerant leak sensor. You read volts, DC volts, amps on every compressor lead, gauges, duct static and the pressure drops across the filters and the coil, as well as the controller's screens.",
  },
  {
    question: "Is there a walk-in cooler or freezer?",
    answer: "Yes. 22 calls on a restaurant walk-in: a packaged top-mount unit on the box's roof running R-404A, electric defrost with its heaters, limit and probes, a controller with alarm codes, and the box itself (the door, its gasket and its heaters). Freezer and cooler calls, from a dead breaker to a defrost that never finishes.",
  },
  {
    question: "Is there a chiller?",
    answer: "Yes. 22 calls on a 500-ton water-cooled centrifugal chiller plant on R-134a, with a variable speed drive, its chilled and condenser water pumps and a cooling tower. The controller starts the pumps, proves flow and oil pressure and closes the guide vanes before the compressor starts, and names its alarms; the calls run from a lost phase and a failed flow switch to fouled tubes, a low charge and a stuck tower bypass.",
  },
  {
    question: "Is there an air handler?",
    answer: "Yes. 22 calls on a school's VAV air handler: a variable speed drive on the supply fan with its 24 V start and safety string, a freezestat and a duct smoke detector, 2-10 V actuators on the chilled water valve, the hot water valve and the outdoor air damper, an economizer, and duct static control. Summer, spring and winter calls, from a drive fault and a broken belt to a leaking valve, a slipped damper linkage and a sensor that reads wrong, and one where the problem is the chiller plant upstream.",
  },
  {
    question: "Which furnace is it?",
    answer: "A training furnace: a single-stage 80% gas furnace with a hot surface igniter and a multi-speed blower. Its wiring and sequence follow a published manufacturer service manual. Wire colors and some values are the lab's own, so on a real furnace always use that furnace's manual and diagram.",
  },
];

const SOURCES: readonly Source[] = [
  { label: "Goodman, GM9S80 / GC9S80 service manual (RS6621008)", detail: "The wiring diagram, sequence of operation, test procedures, pressure switch set points and fault codes the lab's furnace follows.", href: "https://hvacdirect.com/media/pdf/GM9S80%20GC9S80%20Service%20Manual.pdf" },
  { label: "Goodman, GPG 16 SEER \"M\" series package gas/electric unit, installation instructions", detail: "The gas pack's sequence of operation, timings, ignition control codes, gas pressures and flame signal range.", href: "https://res.cloudinary.com/wholesale-plumbing/image/upload/Documents2/Goodman_GPG1660140M41_Manual.pdf" },
  { label: "Burnham (U.S. Boiler Company), ES2 boiler installation, operating and service instructions (103780-07)", detail: "The boiler's sequence of operation, status codes, damper and limit timings, retries, recycles and soft lockout.", href: "https://res.cloudinary.com/dzhpkjoqj/US%20Boiler%20-%20Burnham/ES2_IO_Manual_ht4xvg.pdf" },
  { label: "Trane, Voyager 3 rooftop units with Symbio 700 controls: installation, operation and maintenance (RT-SVX089) and the Symbio 700 application guide (BAS-APG048)", detail: "The rooftop unit's sequence of operation, staging, compressor proving, low pressure, duct static and leak-mitigation rules and its controller's diagnostics.", href: "https://support.trane.com/hc/en-us/sections/16061980467597" },
  { label: "Heatcraft, PRO3 packaged top-mount refrigeration systems and their controller (H-IM-81E)", detail: "The walk-in's controller: its outputs, probes, defrost sequence and alarm codes.", href: "https://www.heatcraftrpd.com/service/publibrary.asp" },
  { label: "Carrier, AquaEdge 19XR centrifugal chillers with PIC6 controls: controls operation and troubleshooting (19XR-CLT-7T)", detail: "The chiller's start sequence, its timers, capacity overrides, alarms and alerts.", href: "https://www.shareddocs.com/hvac/docs/1005/Public/08/19XR-CLT-7T.pdf" },
  { label: "Carrier, AquaEdge 19XR with PIC6 controls: start-up, operation and maintenance (19XR-CLT-24SS)", detail: "The chiller's running values, its start and stop timing, and the R-134a pressure-temperature table its gauges read.", href: "https://www.shareddocs.com/hvac/docs/1005/Public/00/19XR-CLT-24SS.pdf" },
  { label: "ASHRAE, Guideline 36 (High-Performance Sequences of Operation), Addendum g", detail: "The air handler's alarm rules: the fan failure alarm and the filter alarm.", href: "https://www.ashrae.org/file%20library/technical%20resources/standards%20and%20guidelines/standards%20addenda/g36_2018_g_20200128.pdf" },
  { label: "Lawrence Berkeley National Laboratory, the Guideline 36 sequences for multiple-zone VAV air handlers (Modelica Buildings Library)", detail: "The air handler's freeze protection, economizer, supply air and duct static sequences.", href: "https://simulationresearch.lbl.gov/modelica/releases/v12.1.0/help/Buildings_Controls_OBC_ASHRAE_G36_AHUs_MultiZone_VAV_SetPoints.html" },
  { label: "ABB, ACH580 HVAC control program firmware manual (3AXD50000027537)", detail: "The air handler's drive: its start, interlock and speed terminals, its fault relay and its fault codes.", href: "https://search.abb.com/library/Download.aspx?DocumentID=3AXD50000027537&LanguageCode=en&DocumentPartId=1&Action=Launch" },
  { label: "Lawrence Berkeley National Laboratory, Empirical Analysis of the Prevalence of HVAC Faults in Commercial Buildings (2023)", detail: "Which air handler faults are most common, from about 3,660 units, so the calls are the ones techs really see.", href: "https://eta-publications.lbl.gov/sites/default/files/empirical_analysis_of_the_prevalence_.pdf" },
  { label: "Chemours, Thermodynamic Properties of Opteon XL41 (R-454B)", detail: "The R-454B pressures the rooftop unit's gauges read.", href: "https://opteon.com/es/-/media/files/opteon/opteon-xl41-thermo-properties-eng-031522.pdf?rev=-1" },
];

export default function HvacLabPage() {
  const url = `${PUBLIC_SITE_ORIGIN}${HVAC_LAB_PATH}`;
  return (
    <div className="relative min-h-dvh bg-white">
      <JsonLdScript
        data={{
          "@context": "https://schema.org",
          "@graph": [
            {
              "@type": ["WebApplication", "LearningResource"],
              name: "Altair HVAC Lab",
              headline: H1,
              description: DESCRIPTION,
              url,
              applicationCategory: "EducationalApplication",
              operatingSystem: "Any web browser",
              learningResourceType: "Simulation",
              educationalUse: "Troubleshooting practice",
              teaches: "Gas furnace sequence of operation and electrical troubleshooting",
              isAccessibleForFree: true,
              offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
              datePublished: PUBLISHED,
              author: { "@type": "Person", name: ARTICLE_AUTHOR.name, url: `${PUBLIC_SITE_ORIGIN}${ARTICLE_AUTHOR.href}` },
              publisher: { "@type": "Organization", name: PUBLIC_SITE_NAME, url: PUBLIC_SITE_ORIGIN },
            },
            {
              "@type": "BreadcrumbList",
              itemListElement: [
                { "@type": "ListItem", position: 1, name: "HVAC School", item: `${PUBLIC_SITE_ORIGIN}${SCHOOL_PATH}` },
                { "@type": "ListItem", position: 2, name: "HVAC Lab", item: url },
              ],
            },
            { "@type": "FAQPage", mainEntity: FAQ.map((f) => ({ "@type": "Question", name: f.question, acceptedAnswer: { "@type": "Answer", text: f.answer } })) },
          ],
        }}
      />
      {/* Only an installed app window shows this (a CSS rule): the Lab app opens on its own title picture, never on the website. */}
      <LabAppCover />
      <HomepageNav />
      <main>
        <header className="bg-[radial-gradient(52%_60%_at_78%_30%,rgba(194,160,90,0.2)_0%,transparent_72%),linear-gradient(180deg,#0d110c_0%,#080907_100%)] text-[#c9bfae]">
          <div className="mx-auto grid max-w-[90rem] items-start gap-x-14 px-4 pb-14 pt-[5.25rem] sm:px-8 sm:pt-28 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)] lg:px-12 lg:pb-20">
            <div className="min-w-0 lg:col-start-1">
              <p className="font-semibold text-[#c2a05a]">Altair HVAC Lab</p>
              <h1 className="mt-1.5 text-[1.85rem] font-semibold sm:mt-2 leading-[1.06] tracking-tight text-[#fff9ea] sm:text-5xl">{H1}</h1>
              <p className="mt-3 max-w-2xl text-[15.5px] leading-normal sm:mt-4 sm:text-lg sm:leading-relaxed">
                Open up a gas furnace, an air conditioner, a heat pump, a mini split, a gas pack, a boiler, a commercial rooftop unit, a walk-in cooler, a chiller plant or an air handler, put your meter anywhere, and find out why it isn{"’"}t working. Then prove it.
              </p>
            </div>
            <Image
              src="/marketing/hvac-lab/furnace-open.webp"
              alt="The lab's gas furnace with both doors off, showing the burners, inducer, control board and blower"
              width={1100}
              height={1380}
              priority
              sizes="(min-width: 1024px) 36vw, 1px"
              className="hidden max-h-[34rem] w-full object-contain drop-shadow-[0_30px_50px_rgba(0,0,0,0.6)] lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:block"
            />
            <div className="contents [&>div]:mt-5 sm:[&>div]:mt-7 [&>div]:min-w-0 lg:[&>div]:col-start-1">
              <LabHome />
            </div>
            {/* Under the units, so it never pushes them down the first screen. Not shown inside the installed app. */}
            <div className="mt-6 min-w-0 lg:col-start-1">
              <InstallAppButton
                app="lab"
                place="lab"
                className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-[rgba(230,227,220,0.22)] bg-[rgba(14,17,13,0.6)] px-3.5 text-[13.5px] font-semibold text-[#f3ebdd] transition-colors hover:border-[#c2a05a]/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c2a05a]/70 focus-visible:ring-offset-2 focus-visible:ring-offset-[#080907]"
              >
                Install the Lab app
              </InstallAppButton>
            </div>
          </div>
        </header>

        <GuideLayout
          eyebrow="About the lab"
          title="Troubleshooting you can practice as many times as you need"
          nav={[
            { id: "how", label: "How a call works" },
            { id: "readings", label: "Normal furnace readings" },
            { id: "problems", label: "The 44 problems" },
            { id: "schools", label: "For instructors" },
            { id: "faq", label: "Questions" },
            { id: "sources", label: "Where it comes from" },
          ]}
        >
          <GuideSection id="how" n={1} title="How a call works">
            <p>
              The lab breaks one thing on the furnace and doesn{"’"}t tell you what. You watch where the sequence stops, then test your way to the cause with the same{" "}
              <Link href="/tools" data-track="lab-tool-store" className="font-semibold text-[#77591B] underline-offset-4 hover:underline">tools you carry</Link>.
            </p>
            <BulletList
              items={[
                <>
                  <strong>Every reading is calculated.</strong> The furnace{"’"}s wiring is solved as a real circuit, so any two points give the reading that fault would give, at that
                  moment of the cycle.
                </>,
                <>
                  <strong>The picture and the wiring diagram work together.</strong> Put a lead on one and it shows on the other. Turn on {"“"}Show live wires{"”"} to see where the
                  voltage stops.
                </>,
                <>
                  <strong>You have to prove it.</strong> The lab tells you which of your readings ruled something out, and what your readings still couldn{"’"}t tell apart.
                </>,
                <>
                  <strong>Then you run it.</strong> Make the repair and watch a full heat cycle, the way you would before you leave a house.
                </>,
              ]}
            />
          </GuideSection>

          <GuideSection id="readings" n={2} title="What a healthy gas furnace reads at each step">
            <p>
              These come from the lab{"’"}s own furnace with nothing wrong, in the order a heat cycle runs. Your furnace will read a little differently. What matters is where a reading
              should be there and isn{"’"}t.
            </p>
            <DataTable caption="Single-stage 80% gas furnace, one heat cycle" head={["Step", "Reading", "What to remember"]} rows={healthyReadings()} />
          </GuideSection>

          <GuideSection id="problems" n={3} title={`All ${FAULTS.length} problems, by part of the furnace`}>
            <p>Several of these look exactly alike until you put a meter on them. That is the point.</p>
            <div className="grid gap-x-8 gap-y-5 sm:grid-cols-2">
              {SECTIONS.map((s) => (
                <div key={s.id}>
                  <h3 className="font-semibold text-stone-900">{s.title}</h3>
                  <ul className="mt-1.5 list-disc space-y-1 pl-5 text-[15px] leading-relaxed marker:text-[#a4823a]">
                    {FAULTS.filter((f) => f.section === s.id).map((f) => (
                      <li key={f.id}>{f.name}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </GuideSection>

          <GuideSection id="schools" n={4} title="For HVAC instructors">
            <p>
              The lab is free to use in class and free for your students at home. It runs in a browser, so there is nothing to install and no accounts to manage. Start with {"“"}See
              how it works,{"”"} which walks a healthy furnace through its whole sequence with the meter in place, then assign one part of the furnace at a time.
            </p>
            <p>
              Every problem has a call number, 1 to {FAULTS.length}, shown at the top of the lab. To give the whole class the same call without saying what{"’"}s wrong, add it to the
              address: <code className="rounded bg-stone-100 px-1.5 py-0.5 text-[0.92em]">altair-op.com/hvac-lab?call=12</code>.
            </p>
            <p>
              You{"’"}re welcome to link to this page from your program{"’"}s website or course. If there is something your class needs that it doesn{"’"}t do,{" "}
              <Link href="/contact" className="font-semibold text-[#77591B] underline-offset-4 hover:underline">
                tell us
              </Link>
              .
            </p>
          </GuideSection>

          <GuideSection id="faq" n={5} title="Questions">
            <FaqList items={FAQ} />
          </GuideSection>

          <GuideSection id="sources" n={6} title="Where it comes from">
            <p>
              The lab was built for technicians by {ARTICLE_AUTHOR.name}, who spent 10 years in HVAC. Its furnace is tested against the service manual below every time the lab changes, by taking
              more than 100,000 readings across every problem.
            </p>
            <SourceList sources={SOURCES} />
            <p className="text-sm text-stone-600">
              This is training on a simulated furnace. On real equipment follow the manufacturer{"’"}s manual, turn off the power before you touch wiring, and never bypass a safety.
            </p>
          </GuideSection>

          <RelatedGrid
            title="Keep learning"
            links={[
              { href: SCHOOL_PATH, title: "HVAC School", text: "Free 3D lessons on furnaces, refrigeration, electrical and more." },
              { href: "/resources/epa-608-practice-test", title: "EPA 608 practice test", text: "Core and Types I, II and III, with the rule quoted under each answer." },
              { href: "/resources/superheat-subcooling-calculator", title: "Superheat and subcooling", text: "From your gauge and clamp readings." },
              { href: PRICE_THE_CALL_PATH, title: "Own a shop? Price the Call", text: "Price five real service calls against your own cost per hour." },
            ]}
          />
        </GuideLayout>
        <div className="h-16" />
      </main>
      <MarketingFooter />
    </div>
  );
}
