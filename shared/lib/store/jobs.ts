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
    picks: ["klein-cl320kit", "klein-32527", "klein-646m", "klein-11055", "master-lock-1457e410ka", "klein-tradesman-tote"],
    more: { href: "/tools/guides/hvac-apprentice-tool-list", label: "The full first-month list, and what can wait" },
  },
  {
    id: "solo",
    label: "Running calls solo",
    answer: "You find it and fix it on your own now. Get your EPA 608 card before you buy anything for refrigerant. Then: a meter you trust all day, gauges, a micron gauge, a manometer, a service wrench and a bag that closes.",
    picks: ["fluke-902-fc", "testo-550s", "fieldpiece-mg44", "fieldpiece-sdmn6", "yellow-jacket-60613", "veto-tech-mct"],
    more: { href: "/tools/guides/refrigerant-diagnostic-tools", label: "Refrigerant and vacuum tools, step by step" },
  },
  {
    id: "electrical",
    label: "Electrical",
    answer: "Warn, measure, lock, prove. A tester tells you something is live, a meter tells you where the voltage stops, and a lock keeps it off while your hands are in.",
    picks: ["klein-ncvt3p", "klein-cl320kit", "master-lock-1457e410ka", "fluke-prv240", "klein-69410", "klein-33736ins"],
    more: { href: "/tools/guides/hvac-electrical-troubleshooting-tools", label: "Electrical troubleshooting tools, in order of use" },
  },
  {
    id: "refrigerant",
    label: "Refrigerant",
    answer: "Get your EPA 608 card first: you need it to put gauges on a system. Then buy gauges, a service wrench and a micron gauge. The scale, pump and recovery machine are usually the shop's to buy.",
    picks: ["testo-550s", "yellow-jacket-60613", "fieldpiece-mg44", "fieldpiece-sr47", "fieldpiece-vp67", "fieldpiece-mr45"],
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
    label: "Installs",
    answer: "Cut square, set it level, flare it right, torque it, then prove the vacuum. The flaring tool and torque wrench only pay off if you install mini splits most weeks.",
    picks: ["ridgid-150", "klein-1202s", "klein-935r", "fieldpiece-mg44", "navac-nef6lm", "navac-ntw1"],
  },
  {
    id: "commercial",
    label: "Commercial",
    answer: "Three-phase power, drives and other trades in the building. Buy a meter that reads phase rotation and starting amps, and carry your own lock and a way to prove your meter on the roof.",
    picks: ["fieldpiece-sc680", "master-lock-1457e410ka", "fluke-prv240", "klein-33736ins", "fieldpiece-sdmn6", "veto-tech-mct"],
    more: { href: "/tools/guides/commercial-hvac-tool-list", label: "The commercial tool list" },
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
 * and sit under the cards as "more short lists".
 */
export const STORE_DOORS: readonly { readonly job: string; readonly label: string; readonly hint: string; readonly title: string; /** Over the cards, where the list's own answer would repeat the line above the doors. */ readonly lead?: string }[] = [
  { job: "school", label: "I am in school", hint: "Six to get through a first class.", title: "For school" },
  { job: "start", label: "First service job", hint: "The six that leave your pocket every hour.", title: "Start here", lead: "Six tools, in the order to buy them: a meter, drivers, a stripper, your own lock and a small bag. Gauges and a vacuum pump can wait." },
  { job: "solo", label: "I run calls solo", hint: "What you carry when nobody is coming to help.", title: "Running calls solo" },
];
export const doorByJob = (job: string) => STORE_DOORS.find((d) => d.job === job);

/** Things people ask for that we don't carry. Ids are counted, so never reuse one for something else. */
export const STORE_WANTS: readonly { readonly id: string; readonly label: string }[] = [
  { id: "cheaper", label: "Cheaper options" },
  { id: "kits", label: "Whole kits in one box" },
  { id: "nitrogen", label: "Nitrogen regulator" },
  { id: "torch", label: "Torch kit" },
  { id: "hoses", label: "Hoses" },
  { id: "flare", label: "Hand flaring tool" },
  { id: "co", label: "Personal CO monitor" },
  { id: "camera", label: "Thermal camera" },
  { id: "boots", label: "Boots and gloves" },
  { id: "used", label: "Used tools" },
];
