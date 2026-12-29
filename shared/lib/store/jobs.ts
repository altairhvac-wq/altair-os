/**
 * The store's one question: "What do you need tools for?" Each answer is a short list in the order to buy it.
 *
 * Six tools at most. A longer list is a catalog again, and the catalog is right below. The `answer` is one or two plain
 * sentences that would still help somebody who never scrolled further.
 *
 * `STORE_WANTS` is the other half: things we don't carry, so visitors can tell us with one tap what to add. Together
 * with "I have it", these counts are what to read before buying any stock (owner, 2026-12-25).
 *
 * Pure data. scripts/verify-tool-store.mjs checks every slug.
 */
export type ToolJob = {
  readonly id: string;
  /** On the button. Short. */
  readonly label: string;
  readonly answer: string;
  readonly picks: readonly string[];
  readonly more?: { readonly href: string; readonly label: string };
};

export const DEFAULT_JOB = "start";

/**
 * "Featured Tools" before a visitor has picked anything: the five the owner's mockup shows (2026-12-28; the mockup's
 * cordless pump is not in our catalog, so the pump we do recommend stands in). Each badge says what our own advice
 * says: gauges wait for the EPA 608 card and most shops supply the pump, and the card says so.
 */
export const FEATURED: readonly { readonly slug: string; readonly badge: string }[] = [
  { slug: "fieldpiece-sc680", badge: "Altair Recommended" },
  { slug: "klein-mm420", badge: "Best Value" },
  { slug: "yellow-jacket-42036", badge: "After EPA 608" },
  { slug: "milwaukee-2941-21", badge: "Ask Your Shop" },
  { slug: "testo-550s", badge: "After EPA 608" },
];

export const TOOL_JOBS: readonly ToolJob[] = [
  {
    id: "school",
    label: "In school",
    answer: "Ask for your school's tool list before you buy anything. If it doesn't have one, these cover a first class, and none of them is wasted when you start work.",
    picks: ["klein-60159", "klein-mm420", "klein-ncvt3p", "klein-32527", "klein-11055", "refrigeration-ac-technology-book"],
    more: { href: "/tools/guides/hvac-school-tool-list", label: "The class list, and what to ask your school" },
  },
  {
    id: "start",
    label: "Starting work",
    answer: "Ask your shop what it supplies first. Then buy what leaves your pocket every hour: a meter, drivers, a stripper, your own lock and a small bag. Gauges and a vacuum pump can wait.",
    picks: ["klein-cl320kit", "klein-32527", "klein-646m", "klein-11055", "master-lock-410red", "klein-tradesman-tote"],
    more: { href: "/tools/guides/hvac-apprentice-tool-list", label: "The full first-month list, and what can wait" },
  },
  {
    id: "solo",
    label: "Running calls solo",
    answer: "You find it and fix it on your own now. Get your EPA 608 card before you buy anything for refrigerant. Then: a meter you trust all day, gauges, a micron gauge, a manometer, a service wrench and a bag that closes.",
    picks: ["fluke-902-fc", "testo-550s", "fieldpiece-mg44", "fieldpiece-sdmn6", "yellow-jacket-60613", "veto-tech-mct"],
    more: { href: "/tools/guides/refrigerant-diagnostic-tools", label: "Refrigerant and vacuum tools, step by step" },
  },
  // By the call (owner's redesign brief, 2026-12-26: "Shop by bag and by call"). Added 2026-12-27.
  {
    id: "maintenance",
    label: "Maintenance",
    answer: "A tune-up is mostly looking, cleaning and measuring: the capacitor, the amps, the temperature split and the drain. Carry a small pouch in and leave the big bag in the truck.",
    picks: ["klein-cl320kit", "klein-646m", "klein-et05", "klein-69140", "diversitech-gg-1", "veto-mb"],
  },
  {
    id: "nocool",
    label: "No-cool call",
    answer: "Most no-cool calls are power, a capacitor, a contactor or airflow, not refrigerant. Prove the power, test the parts, check the filter and the temperature split. Probes or gauges come last, and only with your EPA 608 card.",
    picks: ["klein-cl320kit", "master-lock-410red", "klein-646m", "klein-et05", "klein-69140", "fieldpiece-jl3kh6"],
  },
  {
    id: "noheat",
    label: "No-heat call",
    answer: "Follow the order the furnace starts in: call for heat, inducer, pressure switch, igniter, gas, flame, blower. A meter checks each step, and a manometer checks the pressure switch and the gas. An analyzer comes later, with training.",
    picks: ["klein-cl320kit", "klein-ncvt3p", "klein-69410", "fieldpiece-sdmn6", "klein-32527", "fieldpiece-cat85"],
  },
  {
    id: "electrical",
    label: "Electrical",
    answer: "Warn, measure, lock, prove. A tester tells you something is live, a meter tells you where the voltage stops, and a lock keeps it off while your hands are in.",
    picks: ["klein-ncvt3p", "klein-cl320kit", "master-lock-1457e410ka", "fluke-prv240", "klein-69410", "klein-33736ins"],
    more: { href: "/tools/guides/hvac-electrical-troubleshooting-tools", label: "Electrical troubleshooting tools, in order of use" },
  },
  {
    // (Its id is still "refrigerant": videos link to /tools?for=refrigerant.)
    id: "refrigerant",
    label: "Charging",
    answer: "Get your EPA 608 card first: you need it to put gauges on a system. Charge is set by superheat or subcooling and proven by weight, so you need pressures, line temperatures and a scale. The scale is usually the shop's to buy.",
    picks: ["testo-550s", "klein-69140", "yellow-jacket-60613", "yellow-jacket-19306", "fieldpiece-sr47", "fieldpiece-jl3kh6"],
    more: { href: "/tools/guides/refrigerant-diagnostic-tools", label: "Refrigerant and vacuum tools, step by step" },
  },
  {
    id: "evac",
    label: "Vacuum and recovery",
    answer: "Recover into a tank on a scale. Then pull the cores, pull a vacuum, and prove it with a micron gauge that holds. All of it takes an EPA 608 card, and most shops supply the pump and the machine.",
    picks: ["fieldpiece-mr45", "fieldpiece-sr47", "appion-mgavct", "fieldpiece-vp67", "fieldpiece-mg44", "southwire-2588sw0002"],
    more: { href: "/tools/guides/refrigerant-diagnostic-tools", label: "Refrigerant and vacuum tools, step by step" },
  },
  {
    id: "airflow",
    label: "Airflow and gas",
    answer: "Start with air temperature in and out, which costs almost nothing. Then static pressure. A combustion analyzer comes last, with the training that goes with it.",
    picks: ["klein-et05", "fieldpiece-sdmn6", "fieldpiece-jl3rh", "fieldpiece-cat85"],
  },
  {
    id: "install",
    label: "Install and braze",
    answer: "Cut square, ream it, and braze with nitrogen flowing. Flare it right, torque it, then prove the vacuum. The flaring tool and torque wrench only pay off if you install mini splits most weeks.",
    picks: ["ridgid-150", "milwaukee-48-22-4255", "western-vn-500", "navac-nef6l2", "navac-ntw1", "fieldpiece-mg44"],
  },
  {
    id: "commercial",
    label: "Commercial",
    answer: "Three-phase power, drives and other trades in the building. Buy a meter that reads phase rotation and starting amps, and carry your own lock and a way to prove your meter on the roof.",
    picks: ["fieldpiece-sc680", "master-lock-1457e410ka", "fluke-prv240", "klein-33736ins", "fieldpiece-sdmn6", "veto-tech-mct"],
    more: { href: "/tools/guides/commercial-hvac-tool-list", label: "The commercial tool list" },
  },
  // The service call cards (owner's storefront brief, 2026-12-28, Phase 7).
  {
    id: "rtu",
    label: "Rooftop units",
    answer: "Three-phase power, fan drives and a roof to get to. A meter that reads phase rotation, your own lock, static pressure, and both hands free on the ladder.",
    picks: ["fieldpiece-sc680", "master-lock-1457e410ka", "klein-646m", "fieldpiece-sdmn6", "klein-1803-60", "veto-tech-pac"],
    more: { href: "/tools/guides/commercial-hvac-tool-list", label: "The commercial tool list" },
  },
  {
    id: "chiller",
    label: "Chiller service",
    answer: "Chiller work is electrical checks, water and refrigerant temperatures, leak checks and the machine's own controls. Big recovery gear, meggers and tube tools are the shop's, and we don't carry the last two.",
    picks: ["fieldpiece-sc680", "master-lock-1457e410ka", "fluke-prv240", "fieldpiece-jl3pc", "inficon-d-tek-3", "veto-tech-mct"],
    more: { href: "/tools/guides/commercial-hvac-tool-list", label: "The commercial tool list" },
  },
  {
    id: "boiler",
    label: "Boiler service",
    answer: "Prove the call and the safeties with a meter, check gas pressure with a manometer, and watch water temperatures. Combustion testing needs an analyzer and the training that goes with it.",
    picks: ["klein-cl320kit", "klein-ncvt3p", "fieldpiece-sdmn6", "klein-69140", "channellock-430", "fieldpiece-cat85"],
  },
  {
    // The storefront's "Safety Equipment" tile (owner's mockups, 2026-12-28).
    id: "safety",
    label: "Safety",
    answer: "Eyes, hands and a lock come first, and none of it is the place to save. Ask your shop what it supplies before you buy.",
    picks: ["klein-60159", "milwaukee-48-73-7132", "master-lock-410red", "master-lock-497a", "fluke-prv240", "klein-60184"],
  },
  {
    id: "class",
    label: "Teaching",
    answer: "Buy by how many you need: glasses, a driver and a tester for every student, a meter for every pair, gauges for every four, and one pump for the room.",
    picks: ["klein-60159", "klein-32527", "klein-ncvt3p", "klein-cl320kit", "testo-550s", "fieldpiece-vp67"],
    more: { href: "/tools/guides/hvac-training-lab-equipment", label: "The classroom list, matched to free lab exercises" },
  },
];

export const jobById = (id: string): ToolJob | undefined => TOOL_JOBS.find((j) => j.id === id);

/**
 * The three doors at the top of the store (owner's redesign brief, 2026-12-26): who is buying, in their own words. Each
 * opens one of the lists above. The other lists are still there (a video about contactors links to /tools?for=electrical)
 * and sit under the cards as "more short lists". They are one line of small buttons, never big cards with a sentence
 * each: the tools have to start right under them (owner, 2026-12-26).
 */
export const STORE_DOORS: readonly { readonly job: string; readonly label: string; /** The same in two words, for a phone, so the three sit on one line. */ readonly short: string; /** The list's name, for a screen reader. */ readonly title: string }[] = [
  { job: "school", label: "I am in school", short: "In school", title: "For school" },
  { job: "start", label: "First service job", short: "First job", title: "Start here" },
  { job: "solo", label: "I run calls solo", short: "Solo calls", title: "Running calls solo" },
];
export const doorByJob = (job: string) => STORE_DOORS.find((d) => d.job === job);

/** Things people ask for that we don't carry. Ids are counted, so never reuse one for something else. */
export const STORE_WANTS: readonly { readonly id: string; readonly label: string }[] = [
  { id: "cheaper", label: "Cheaper options" },
  { id: "kits", label: "Whole kits in one box" },
  { id: "torch", label: "Torch kit" },
  { id: "hoses", label: "Hoses" },
  { id: "flare", label: "Hand flaring tool" },
  { id: "co", label: "Personal CO monitor" },
  { id: "camera", label: "Thermal camera" },
  { id: "boots", label: "Boots and gloves" },
  { id: "used", label: "Used tools" },
];
