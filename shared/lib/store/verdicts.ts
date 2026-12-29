/**
 * "Buy it if, skip it if": one honest line each way for every tool. This is what the store is for, and what a "10 best"
 * list never says.
 *
 * Rules: `skip` is a real reason to keep your money, never a compliment in disguise. Nothing here that the tool's own
 * entry in the catalog doesn't back up, no prices, and no claim that we tested it. `instead` names the tools people
 * weigh it against, with the difference that decides it.
 *
 * Pure data. scripts/verify-tool-store.mjs checks that every tool has one.
 */
import { PRO_VERDICTS } from "./verdicts-pro";
import { BAG_VERDICTS } from "./verdicts-bag";

export type Verdict = {
  readonly buy: string;
  readonly skip: string;
  readonly instead?: readonly { readonly slug: string; readonly text: string }[];
};

export const VERDICTS: Readonly<Record<string, Verdict>> = {
  "klein-cl320kit": {
    buy: "It's your first meter, or you mostly work on homes.",
    skip: "You need compressor starting amps or three-phase rotation. It reads neither.",
    instead: [{ slug: "fieldpiece-sc680", text: "Adds starting amps, DC amps in the clamp and phase rotation, for rooftops." }],
  },
  "fieldpiece-sc680": {
    buy: "You work on rooftops, or on compressors that struggle to start.",
    skip: "You're in your first year. It's more meter than you need yet.",
    instead: [
      { slug: "klein-cl320kit", text: "Simpler, and the box includes a voltage tester and a thermometer." },
      { slug: "fluke-902-fc", text: "Also sends readings to a phone, but has no starting amps or phase rotation." },
    ],
  },
  "fluke-902-fc": {
    buy: "Your customers want saved readings, or the site asks for a CAT IV meter.",
    skip: "You want starting amps or phase rotation. It reads neither.",
    instead: [
      { slug: "fieldpiece-sc680", text: "Reads both of those, and DC amps in the clamp." },
      { slug: "klein-cl320kit", text: "The simpler first meter for work on homes." },
    ],
  },
  "klein-ncvt3p": {
    buy: "You don't have a tester that can find 24 volts.",
    skip: "You're buying the Klein CL320KIT. One comes in the box.",
  },
  "fluke-prv240": {
    buy: "You want to prove your meter without opening a live panel to do it.",
    skip: "You always have a known live source close by to check your meter on.",
  },
  "master-lock-1457e410ka": {
    buy: "Nobody has handed you a lock that only you can open.",
    skip: "Your employer already gave you your own kit. Many have to.",
  },
  "testo-550s": {
    buy: "You have your EPA 608 card and you charge systems yourself.",
    skip: "Your shop already keeps gauges on the truck. Ask first.",
  },
  "klein-69140": {
    buy: "Your meter takes a type K probe and you want pipe temperature.",
    skip: "You're buying the Testo gauge kit. It comes with its own clamps.",
    instead: [{ slug: "fieldpiece-jl3pc", text: "No wire, but it has no screen of its own." }],
  },
  "fieldpiece-jl3pc": {
    buy: "You already use the Fieldpiece app and want the wire gone.",
    skip: "You want a clamp you can read on its own. It has no screen.",
    instead: [{ slug: "klein-69140", text: "Plugs into the meter you already own. Nothing to charge." }],
  },
  "yellow-jacket-60613": {
    buy: "You open service valves or refrigerant tanks.",
    skip: "You won't be handling refrigerant for a while.",
  },
  "fieldpiece-sr47": {
    buy: "You weigh charges in and out on your own calls.",
    skip: "There's already a scale on your truck.",
  },
  "inficon-d-tek-3": {
    buy: "You hunt leaks often, and bubbles keep missing them.",
    skip: "You look for a leak once in a while. Start with bubbles.",
  },
  "fieldpiece-mg44": {
    buy: "You pull a vacuum on anything. Gauges can't see that deep.",
    skip: "Your shop already has a micron gauge you can use.",
  },
  "yellow-jacket-69086": {
    buy: "You want to read the vacuum on the gauge itself, with a sensor you can clean.",
    skip: "You want it on your phone, or a tighter reading than 20%.",
    instead: [{ slug: "fieldpiece-mg44", text: "Wireless, so you can watch the vacuum from your phone." }],
  },
  "milwaukee-2941-21": {
    buy: "You already run M18 batteries and often have no power on site.",
    skip: "Your jobs have power. A corded pump costs less and never runs down.",
    instead: [{ slug: "fieldpiece-vp67", text: "Corded, more flow, and rated to pull deeper." }],
  },
  "appion-g5twin": {
    buy: "You work for yourself and recover often, including large charges.",
    skip: "You work for a shop. This is usually theirs to buy.",
    instead: [{ slug: "fieldpiece-mr45", text: "Lighter, with a digital screen that stops itself." }],
  },
  "uei-em720": {
    buy: "You chase airflow and want readings to a thousandth of an inch.",
    skip: "You need to test pressure switches. It has no test function for that.",
    instead: [{ slug: "fieldpiece-sdmn6", text: "Two ports with a pressure switch test built in." }],
  },
  "uei-c163": {
    buy: "You set up gas heat and will keep up with yearly recertification.",
    skip: "You haven't had the training yet. Do that first.",
    instead: [{ slug: "fieldpiece-cat85", text: "Measures oxygen with a sensor, and its sensors swap in the field." }],
  },
  "appion-mgavct": {
    buy: "You pull vacuums every week and want them done sooner.",
    skip: "You mostly do mini splits. Their 5/16 in. ports take a different one.",
  },
  "fieldpiece-vp67": {
    buy: "You install or open systems on your own.",
    skip: "You work for a shop. Most keep a pump on the truck.",
  },
  "fieldpiece-mr45": {
    buy: "You work for yourself and open systems.",
    skip: "You work for a shop. This is usually theirs to buy.",
  },
  "fieldpiece-sdmn6": {
    buy: "You chase airflow problems or test furnace pressure switches.",
    skip: "You mainly set gas pressure. Its error is too big up there.",
  },
  "fieldpiece-jl3rh": {
    buy: "You want to measure what the system really does to the air.",
    skip: "You don't want to read it on a phone. It has no screen.",
  },
  "fieldpiece-cat85": {
    buy: "You set up or sign off on gas or oil heat.",
    skip: "You haven't had the training yet. Do that first.",
  },
  "klein-32527": {
    buy: "You want one driver for panel screws and valve cores.",
    skip: "You need insulated drivers. This one gives no protection from shock.",
    instead: [{ slug: "klein-33736ins", text: "Insulated to 1,000 V for terminals, but no nut drivers for the panel." }],
  },
  "klein-646m": {
    buy: "You take panels off all day.",
    skip: "The 11-in-1 driver already does enough of your panels.",
  },
  "klein-33736ins": {
    buy: "You work on terminal strips and contactors in control panels.",
    skip: "You need something to open the panel. There are no nut drivers in it.",
    instead: [{ slug: "klein-32527", text: "Opens the panel and changes valve cores, but isn't insulated." }],
  },
  "knipex-cobra-set": {
    buy: "You hold back fittings and hate chewing them up.",
    skip: "You need cutters or strippers. There are none in the set.",
  },
  "ridgid-150": {
    buy: "You cut copper up to 1-1/8 in.",
    skip: "You run bigger commercial suction lines. Get a larger cutter.",
  },
  "dewalt-dcf850b": {
    buy: "You already own DEWALT 20V batteries.",
    skip: "Your batteries are another brand. Stay with that brand.",
  },
  "navac-ntw1": {
    buy: "You tighten flare nuts for a living and want them right every time.",
    skip: "You mostly do 1/4 in. nuts. They sit at the edge of its range.",
  },
  "veto-tech-mct": {
    buy: "You climb ladders and work on wet roofs.",
    skip: "You're just starting. A small open bag keeps you light.",
    instead: [{ slug: "klein-tradesman-tote", text: "Smaller and open, so you can see everything in it." }],
  },
  "klein-tradesman-tote": {
    buy: "You want a small first bag that stands up on its own.",
    skip: "You carry your tools up ladders. An open top can spill.",
    instead: [{ slug: "veto-tech-mct", text: "Zips shut and keeps its base dry on a wet roof." }],
  },
  "klein-mm420": {
    buy: "You're in class and want a meter to learn volts, ohms and capacitors on.",
    skip: "You're about to start work. You'll want a clamp, to read amps without opening the circuit.",
    instead: [{ slug: "klein-cl320kit", text: "A clamp meter that also reads flame signal, with a voltage tester in the box." }],
  },
  "klein-11055": {
    buy: "You'll strip thermostat wire or make up a connection. Everyone does.",
    skip: "You need insulated tools for live work. This isn't one.",
  },
  "klein-56064": {
    buy: "You work in attics, crawlspaces or closets.",
    skip: "You work winter roofs. It's rated down to 32 F only.",
  },
  "klein-et05": {
    buy: "You want supply and return air temperatures for very little money.",
    skip: "Your meter already came with a temperature probe. Use that first.",
  },
  "klein-70591": {
    buy: "You'll pull a blower wheel or a motor.",
    skip: "You work mostly on mini splits. Many take metric keys.",
  },
  "channellock-430": {
    buy: "You don't own big pliers yet.",
    skip: "You're gripping soft brass or flare nuts. The teeth mark them.",
    instead: [{ slug: "knipex-cobra-set", text: "Three sizes with a setting that doesn't slip, for more money." }],
  },
  "klein-1202s": {
    buy: "You'll cut sheet metal or strap. Installers do every day.",
    skip: "You only do service calls. You may never cut duct.",
  },
  "klein-60159": {
    buy: "You don't own safety glasses that fit. Buy these first.",
    skip: "You wear prescription glasses. Get rated ones that fit over, or rated prescription ones.",
  },
  "klein-69410": {
    buy: "You hold meter probes on live terminals by hand today.",
    skip: "Your meter isn't a Klein. Klein doesn't say the clips fit other brands.",
  },
  "klein-935r": {
    buy: "You set equipment or run drain lines.",
    skip: "You only do service calls. Borrow one when you need it.",
  },
  "refrigeration-ac-technology-book": {
    buy: "Your program assigns it, or you want the whole trade in one book.",
    skip: "Your class uses another edition. Ask first, and look at renting.",
  },
  "electricity-for-hvac-book": {
    buy: "Wiring diagrams and controls are what slow you down.",
    skip: "You can wait until February 2027. A newer edition is listed for then.",
  },
  "commercial-refrigeration-book": {
    buy: "You know AC and you're starting on walk-ins, ice machines or racks.",
    skip: "You're new to the trade. Start with the main textbook.",
    instead: [{ slug: "refrigeration-ac-technology-book", text: "The whole trade from the start, in one book." }],
  },
  // The whole bag and the pro tools added 2026-12-27 live beside their catalog files.
  ...PRO_VERDICTS,
  ...BAG_VERDICTS,
};
