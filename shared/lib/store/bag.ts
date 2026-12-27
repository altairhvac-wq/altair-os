/**
 * The whole bag (owner, 2026-12-27): "We want people to be able to build their entire tool bag with our help... There
 * are so many more tools and reasons to buy a cheaper one and when to spend the extra money on more expensive tools.
 * We are HVAC experts that are guiding people to make an entire tool kit easy for them so they can do what they are
 * good at and that's HVAC repairs."
 *
 * So the bag is a list of NEEDS, not of products: "screwdrivers", "a clamp meter", "an extension cord". Each need says
 * one of two things, "Cheap is fine" or "Spend here", and why in one sentence. Then it names our pick, and where there
 * is a real choice, the other rung: the step up, or the cheaper one, and when it makes sense.
 *
 * The calls are the owner's where he gave them ("Husky will do fine with these at all levels"; "a set of good wrenches
 * that you don't want to cheap out on") and ours where he did not. A reason is trade sense or a fact from the tool's
 * own entry in the catalog. It is never a claim that we tested something, and never a price.
 *
 * Pure data. scripts/verify-tool-store.mjs checks every slug, that no tool is picked twice, and the wording.
 */
export type SpendCall = "save" | "spend";

export const SPEND_WORDS: Readonly<Record<SpendCall, string>> = { save: "Cheap is fine", spend: "Spend here" };

export const BAG_POCKETS = [
  { id: "test", label: "Meters and testers" },
  { id: "drive", label: "Screwdrivers, bits and drills" },
  { id: "hand", label: "Pliers, cutters and wrenches" },
  { id: "roof", label: "Roof and truck basics" },
  { id: "carry", label: "Bags" },
  { id: "charge", label: "Refrigerant, vacuum and air" },
  { id: "install", label: "Install and sheet metal" },
] as const;
export type BagPocket = (typeof BAG_POCKETS)[number]["id"];

export type BagNeed = {
  readonly id: string;
  /** What you need, in plain words. */
  readonly label: string;
  readonly pocket: BagPocket;
  readonly call: SpendCall;
  /** One sentence: why cheap is fine, or why to spend. */
  readonly why: string;
  /** Our pick, by slug. */
  readonly pick: string;
  /** The other rung, where there is a real choice. `when` finishes "Or the ..., " in a few words. */
  readonly other?: { readonly slug: string; readonly when: string };
  /** Part of the bag for a first day on a service truck. */
  readonly dayOne?: boolean;
  /** Shops usually supply it. Ask before you buy. */
  readonly askShop?: boolean;
};

const need = (pocket: BagPocket, id: string, label: string, call: SpendCall, why: string, pick: string, more: Partial<Pick<BagNeed, "other" | "dayOne" | "askShop">> = {}): BagNeed => ({ id, label, pocket, call, why, pick, ...more });
const day = { dayOne: true } as const;
const shop = { askShop: true } as const;

export const BAG_NEEDS: readonly BagNeed[] = [
  // Meters and testers
  need("test", "clamp-meter", "Clamp meter", "spend", "Your diagnosis and your safety both ride on it. Buy a rated meter from a meter maker, once.", "klein-cl320kit", { ...day, other: { slug: "fieldpiece-sc680", when: "step up for rooftops and compressors that struggle to start" } }),
  need("test", "voltage-tester", "Voltage tester", "save", "It is a first look, never the proof. Your meter is the proof.", "klein-ncvt3p", day),
  need("test", "lockout", "Lock and tag", "spend", "This is what keeps the power off while your hands are in the unit.", "master-lock-410red", { ...day, other: { slug: "master-lock-1457e410ka", when: "the whole kit, once you lock out breakers and plugs yourself" } }),
  need("test", "lockout-tags", "Lockout tags", "save", "A lock with no tag does not say whose it is. Tags are cheap, so keep a few on you.", "master-lock-497a", day),
  need("test", "clip-leads", "Test leads with clips", "save", "Leads wear out. Plain ones with clips free up a hand.", "klein-69410"),
  need("test", "pipe-thermometer", "Pipe clamp thermometer", "save", "It plugs into the meter you already carry.", "klein-69140", day),
  need("test", "pocket-thermometer", "Pocket thermometer", "save", "Supply and return air is a quick check, and a pocket thermometer does it.", "klein-et05", day),
  need("test", "multimeter", "Multimeter for class", "save", "For practice at home and in class a plain multimeter is enough. On a truck you will want the clamp.", "klein-mm420"),
  need("test", "proving-unit", "Proving unit", "spend", "Only when a site makes you prove your meter where there is nothing live to test it on.", "fluke-prv240"),

  // Screwdrivers, bits and drills
  need("drive", "screwdrivers", "Screwdriver set", "save", "They get lost, loaned out and used as pry bars. Husky replaces a broken one free at any Home Depot.", "husky-246340100", { ...day, other: { slug: "klein-85076", when: "step up if you want cushioned handles and cabinet tips for deep-set screws" } }),
  need("drive", "multi-bit", "Multi-bit driver", "save", "One driver in your pocket covers most panel and control screws.", "klein-32527", day),
  need("drive", "nut-drivers", "Nut drivers, 1/4 and 5/16 in.", "save", "Those two sizes open almost every panel. Magnetic ones hold the screw you would have dropped.", "klein-646m", day),
  need("drive", "terminal-driver", "Small flathead for terminals", "save", "Control terminals take a small flat tip. The right one costs a few dollars and saves a stripped screw.", "klein-612-4", day),
  need("drive", "impact-driver", "Impact driver", "spend", "The batteries lock you into one brand for years, so pick the line once.", "milwaukee-3453-22", { other: { slug: "dewalt-dcf850b", when: "the one to buy if you already own DEWALT 20 V batteries" } }),
  need("drive", "drill", "Drill", "spend", "When you need a drill too, a two-tool kit shares the batteries and the charger.", "milwaukee-3497-22"),
  need("drive", "hex-drivers", "Hex drivers for the impact", "save", "Sheet metal screws wear drivers out. These are small money, so carry both sizes.", "malco-mshc"),
  need("drive", "bit-holder", "Bit holder on a clip", "save", "It keeps a spare of every bit on your belt and not in the truck.", "milwaukee-48-32-4537"),
  need("drive", "bits", "Driver bits", "save", "Bits are used up. Buy a set, and replace the ones you wear out.", "klein-33800"),
  need("drive", "step-bit", "Step drill bit", "spend", "For clean holes in cabinets and boxes. Buy one that is rated for steel.", "klein-ktsb14"),
  need("drive", "hex-keys", "Hex keys", "save", "Blower wheels and pulleys are held by set screws. A folding set stays together.", "klein-70591", day),
  need("drive", "insulated-drivers", "Insulated screwdrivers", "spend", "The insulation rating is the whole point. Do not trust an unrated handle near live parts.", "klein-33736ins"),

  // Pliers, cutters and wrenches
  need("hand", "adjustable-wrenches", "Adjustable wrenches", "spend", "A sloppy jaw rounds off service valves and flare nuts. This is not the place to save.", "crescent-ac2610vs", day),
  need("hand", "combination-wrenches", "Combination wrench set", "spend", "You hold one nut while you turn the other. Buy a full set that fits tight.", "gearwrench-81901", { other: { slug: "milwaukee-48-22-9411", when: "fewer sizes for less money, if you rarely go past 7/8 inch" } }),
  need("hand", "service-wrench", "Service valve wrench", "save", "A plain ratchet wrench turns every service valve stem.", "yellow-jacket-60613", day),
  need("hand", "valve-core-tool", "Valve core tool", "save", "Leaking cores are common. The tool is small and carries spare cores in the handle.", "yellow-jacket-19306"),
  need("hand", "groove-pliers", "Tongue and groove pliers", "save", "One 10 in. pair grips most of what you meet on a call.", "channellock-430", { ...day, other: { slug: "knipex-cobra-set", when: "step up for three sizes in one set" } }),
  need("hand", "needle-nose", "Needle nose pliers", "spend", "You grip, bend and cut with pliers on every call for years. Buy them once from a plier maker.", "klein-d203-8", day),
  need("hand", "diagonal-cutters", "Diagonal cutters", "spend", "A cutter that stays sharp cuts clean. Buy them once.", "klein-d228-8", day),
  need("hand", "linemans", "Lineman's pliers", "spend", "For twisting and cutting heavier wire. One good pair lasts.", "klein-d213-9ne"),
  need("hand", "wire-stripper", "Wire stripper", "save", "A plain stripper does clean work if you match the hole to the wire.", "klein-11055", day),
  need("hand", "crimper", "Crimper", "save", "A plain crimper makes a sound connection on the common terminal sizes.", "klein-1005"),
  need("hand", "knife", "Utility knife", "save", "The blade does the work, and blades are cheap. Change them often.", "milwaukee-48-22-1502", day),

  // Roof and truck basics
  need("roof", "headlamp", "Headlamp", "save", "You need both hands in an attic. A plain rechargeable one is enough.", "klein-56064", day),
  need("roof", "flashlight", "Flashlight", "save", "A penlight lives in your shirt pocket and gets lost like one.", "coast-g20", { ...day, other: { slug: "streamlight-66133", when: "step up for a brighter, rechargeable one" } }),
  need("roof", "safety-glasses", "Safety glasses", "save", "They scratch and get left behind. Buy rated ones, and keep a spare pair.", "klein-60159", day),
  need("roof", "gloves", "Work gloves", "save", "Sheet metal eats gloves. Buy cut-rated ones you can afford to replace.", "milwaukee-48-73-7132", day),
  need("roof", "knee-pads", "Knee pads", "save", "Attics, crawl spaces and roofs are hard on knees. Light ones get worn; heavy ones stay in the truck.", "klein-60184"),
  need("roof", "tape-measure", "Tape measure", "save", "Any 25 ft tape measures a filter or a line set.", "stanley-33-425", day),
  need("roof", "marker", "Marker", "save", "Write the date and the reading on the unit. Markers walk off, so buy a few.", "milwaukee-48-22-3100", day),
  need("roof", "electrical-tape", "Electrical tape", "spend", "It is a dollar or two more a roll for tape that is rated for the voltage and the weather.", "3m-super-33-plus", day),
  need("roof", "wire-nuts", "Wire connectors", "save", "You use them up. A mixed jar covers the sizes on a service call.", "ideal-30-2346j"),
  need("roof", "cable-ties", "Cable ties", "save", "You use them up tying back wire and line sets. Buy a bag and keep it full.", "klein-450-200"),
  need("roof", "extension-cord", "Extension cord", "spend", "A thin cord starves a vacuum pump or a recovery machine. Buy heavy wire, 12 gauge.", "southwire-2588sw0002"),
  need("roof", "hand-line", "Rope for the roof", "spend", "Tools go up on a rope, never in your hands on a ladder. Buy a line with a stated load, and never use it to hold a person.", "klein-1803-60"),
  need("roof", "bucket", "Tool bucket", "spend", "It rides the rope with your tools in it, so buy one with a stated load rating.", "klein-5109s"),
  need("roof", "water", "Water jug", "save", "Any half-gallon jug keeps you drinking on a roof in July.", "igloo-rival-half-gallon-jug", { ...day, other: { slug: "yeti-rambler-half-gallon-jug", when: "step up if you want it to stay cold all day" } }),
  need("roof", "mirror", "Inspection mirror", "save", "It shows you the back of a coil or a burner you cannot get your head behind.", "ullman-htc-2"),
  need("roof", "magnet", "Magnetic pickup", "save", "For the screw that fell into the unit.", "ullman-ht-5"),

  // Bags
  need("carry", "tote", "Tool bag", "save", "Start with an open tote. You will learn what you carry before you pay for pockets.", "klein-tradesman-tote", { ...day, other: { slug: "veto-tech-mct", when: "step up to a closed bag once you run calls every day" } }),
  need("carry", "backpack", "Backpack bag", "spend", "On ladders and roofs both hands stay free. A backpack that holds its shape is worth paying for.", "veto-tech-pac"),
  need("carry", "meter-pouch", "Meter pouch", "spend", "A small pouch for the meter and a few drivers is what you carry in on most calls.", "veto-mb"),

  // Refrigerant, vacuum and air
  need("charge", "gauges", "Digital manifold", "spend", "This is where a wrong reading costs a compressor. Buy for the refrigerants you will see, A2L included.", "testo-550s", { ...shop, other: { slug: "fieldpiece-sm482v", when: "four ports and a built-in vacuum gauge" } }),
  need("charge", "analog-manifold", "Analog manifold", "spend", "The plain way to read pressures, with nothing in it that needs a battery. Buy the one made for A2L refrigerants.", "yellow-jacket-42036", shop),
  need("charge", "probes", "Wireless probes", "spend", "Probes read pressure and temperature with no hoses to lose refrigerant through.", "fieldpiece-jl3kh6", shop),
  need("charge", "pipe-clamp", "Wireless pipe clamp", "spend", "Line temperature is half of superheat and subcooling. A clamp that reads right matters.", "fieldpiece-jl3pc"),
  need("charge", "scale", "Refrigerant scale", "spend", "Charge is weighed, and the scale is the proof.", "fieldpiece-sr47", shop),
  need("charge", "leak-detector", "Leak detector", "spend", "A detector that misses a leak costs you a callback.", "inficon-d-tek-3", shop),
  need("charge", "vacuum-gauge", "Vacuum gauge", "spend", "A micron gauge is the only way to know the vacuum is good.", "fieldpiece-mg44"),
  need("charge", "core-remover", "Core removal tool", "spend", "Pulling the cores is what makes a deep vacuum fast.", "appion-mgavct"),
  need("charge", "vacuum-pump", "Vacuum pump", "spend", "A pump runs on every install. Buy one you can keep in clean oil.", "fieldpiece-vp67", shop),
  need("charge", "recovery", "Recovery machine", "spend", "The law says the refrigerant comes out into a tank. The machine has to work every time.", "fieldpiece-mr45", shop),
  need("charge", "manometer", "Manometer", "spend", "Gas pressure and static pressure are small numbers, and a furnace is set by them.", "fieldpiece-sdmn6"),
  need("charge", "psychrometer", "Psychrometer", "spend", "Wet bulb is what the charging chart asks for.", "fieldpiece-jl3rh"),
  need("charge", "combustion", "Combustion analyzer", "spend", "It reads what you cannot see in the flue. Its sensors need care, so buy from a maker that services them.", "fieldpiece-cat85", shop),

  // Install and sheet metal
  need("install", "tubing-cutter", "Tubing cutter", "save", "A plain cutter makes a square cut. Keep a spare wheel.", "ridgid-150", day),
  need("install", "reamer", "Reaming pen", "save", "Every cut gets its burr taken off. A pen-size reamer is always in your pocket.", "milwaukee-48-22-4255", day),
  need("install", "pvc-cutter", "PVC cutter", "save", "Drain lines are cut on every install and most drain calls.", "milwaukee-48-22-4220"),
  need("install", "level", "Torpedo level", "save", "Drain pans and condensers have to sit right. A short magnetic level is enough.", "klein-935r"),
  need("install", "drain-gun", "Drain gun", "save", "A clogged drain is one of the most common calls, and this is made for it.", "diversitech-gg-1"),
  need("install", "nitrogen", "Nitrogen regulator", "spend", "You braze with nitrogen flowing and you pressure test with it. The regulator sets both.", "western-vn-500"),
  need("install", "flaring", "Flaring tool", "spend", "A bad flare is a leak in a wall. This is the tool mini split work is judged by.", "navac-nef6l2"),
  need("install", "torque-wrench", "Torque wrench for flare nuts", "spend", "Flare nuts have a torque on the label for a reason.", "navac-ntw1"),
  need("install", "expander", "Tube expander", "spend", "It makes a joint with no fitting to buy and one less place to leak.", "navac-nte11h2"),
  need("install", "snips", "Straight snips", "save", "One plain pair cuts flex strap, tape and light metal.", "klein-1202s", day),
  need("install", "offset-snips", "Offset snips", "spend", "Duct work is cut with a left and a right pair. Buy good ones if you install.", "malco-m2006", { other: { slug: "malco-m2007", when: "the right-cut partner to the left-cut pair" } }),
  need("install", "seamer", "Hand seamer", "spend", "It bends and flattens sheet metal by hand, where a brake cannot go.", "malco-s2r"),
];

export const bagNeedOf = (slug: string): BagNeed | undefined => BAG_NEEDS.find((n) => n.pick === slug || n.other?.slug === slug);
/** "Cheap is fine" or "Spend here", for a tool that is in the bag. */
export const callOf = (slug: string): SpendCall | null => bagNeedOf(slug)?.call ?? null;

/** A need's name inside a sentence: "Nut drivers, 1/4 and 5/16 in." reads as "nut drivers". */
const inWords = (n: BagNeed): string => { const w = n.label.split(",")[0]; return /^[A-Z]{2,}/.test(w) ? w : w[0].toLowerCase() + w.slice(1); };
const listOf = (needs: readonly BagNeed[]): string => { const w = needs.map(inWords); return w.length > 1 ? `${w.slice(0, -1).join(", ")} and ${w[w.length - 1]}` : (w[0] ?? ""); };

/**
 * The three questions the bag answers, written from the list itself so they can never disagree with it. They are on
 * the page after the list and in its FAQ data for search engines.
 */
export const BAG_QUESTIONS: readonly { readonly question: string; readonly answer: string }[] = (() => {
  const dayOne = BAG_NEEDS.filter((n) => n.dayOne);
  const everyday = BAG_NEEDS.filter((n) => !n.askShop && n.pocket !== "charge");
  return [
    {
      question: "What tools does an HVAC tech need on day one?",
      answer: `A ${listOf(dayOne)}. That is ${dayOne.length} things, and most of them are small. Ask your shop what it supplies before you buy gauges, a vacuum pump, a recovery machine or a scale.`,
    },
    {
      question: "Which HVAC tools are worth spending more on?",
      answer: `The ones where a poor tool costs you a callback, a part or your safety: ${listOf(everyday.filter((n) => n.call === "spend"))}. Anything that measures refrigerant, vacuum or gas pressure belongs on that list too.`,
    },
    {
      question: "Which HVAC tools can I buy cheap?",
      answer: `The ones that get lost, loaned out or used up, and the ones where a plain tool does the same job: ${listOf(everyday.filter((n) => n.call === "save"))}.`,
    },
  ];
})();
