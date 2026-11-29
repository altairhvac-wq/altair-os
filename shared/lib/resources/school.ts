/**
 * The HVAC School (/school): the curriculum, in the order a student learns it.
 *
 * ============ A FIXED SPOT FOR EVERY LESSON ============
 * The owner's rule (2026-11-29): plan the school so it covers HVAC in good
 * order, and show a lesson's video only when it meets the School production
 * standard (whole topic taught correctly, Gold 3D, natural voice, opens on the
 * thing itself, no open complaint). A spot without such a video still holds
 * its place as a placeholder, tagged with where the replacement stands:
 *   - "production": being built now (rendering or rendered, not public yet)
 *   - "planned": on the School backlog or the topic roadmap, not started
 *   - "coming": a gap found while planning, on no list yet
 * When a remake goes public, set its spot to "live" with the new video id.
 *
 * ============ ONLY OUR OWN, CHECKED FACTS ============
 * Every live video id below is a PUBLIC long-form on the Altair HVAC
 * Exploration channel. `seconds` and `uploaded` were read from each watch
 * page on 2026-11-29; they feed the page's lesson lengths and the VideoObject
 * structured data, so correct them if a video is re-uploaded or trimmed.
 * No Shorts, and no two spots teach the same lesson.
 *
 * Pure (no imports): read by the page, the sitemap and the library page.
 */

export const SCHOOL_PATH = "/school";

export type SchoolVideo = {
  /** YouTube's 11-character id. */
  readonly youtubeId: string;
  readonly seconds: number;
  /** YYYY-MM-DD, the date YouTube shows. */
  readonly uploaded: string;
};

export type SchoolSlotStatus = "live" | "production" | "planned" | "coming";

type SlotBase = {
  /** Our own slug: the analytics label and the card's anchor. Lowercase, digits and hyphens. */
  readonly slug: string;
  readonly title: string;
  /** One line: what you'll learn. */
  readonly learn: string;
};

export type SchoolLesson = SlotBase & { readonly status: "live"; readonly video: SchoolVideo };
export type SchoolPlaceholder = SlotBase & { readonly status: Exclude<SchoolSlotStatus, "live"> };
export type SchoolSlot = SchoolLesson | SchoolPlaceholder;

export type SchoolCourse = {
  readonly id: string;
  readonly title: string;
  readonly summary: string;
  readonly lessons: readonly SchoolSlot[];
};

export const PLACEHOLDER_LABEL: Record<SchoolPlaceholder["status"], string> = {
  production: "In production",
  planned: "Planned",
  coming: "Coming",
};

export function youtubeWatchUrl(youtubeId: string): string {
  return `https://www.youtube.com/watch?v=${youtubeId}`;
}

/** YouTube's 320x180 and 480x360 covers. Both always exist for a public video. */
export function youtubeThumbnail(youtubeId: string, size: "mq" | "hq"): string {
  return `https://i.ytimg.com/vi/${youtubeId}/${size}default.jpg`;
}

/** "6 min" for a card. Rounded, never below 1. */
export function lessonMinutes(seconds: number): string {
  return `${Math.max(1, Math.round(seconds / 60))} min`;
}

/** ISO 8601 duration for structured data: PT6M19S. */
export function isoDuration(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `PT${m > 0 ? `${m}M` : ""}${s > 0 || m === 0 ? `${s}S` : ""}`;
}

export function liveLessons(course: SchoolCourse): SchoolLesson[] {
  return course.lessons.filter((slot): slot is SchoolLesson => slot.status === "live");
}

export const SCHOOL_COURSES: readonly SchoolCourse[] = [
  {
    id: "basics",
    title: "HVAC basics: heat and the refrigeration cycle",
    summary: "What heat is, how it moves, and the cycle every air conditioner and heat pump runs.",
    lessons: [
      { status: "coming", slug: "what-heat-is", title: "What Heat Is and How It Moves", learn: "Conduction, convection and radiation, and why heat always runs from hot to cold." },
      { status: "live", slug: "sensible-latent-heat", title: "Sensible Heat vs Latent Heat", learn: "Why the thermometer stops moving while water boils, and why a cold glass sweats.", video: { youtubeId: "7MgmUCrMuAk", seconds: 194, uploaded: "2026-10-18" } },
      { status: "live", slug: "pt-chart", title: "How to Read a PT Chart", learn: "Turn a gauge reading into the temperature the refrigerant is boiling at.", video: { youtubeId: "Z87PbpgtQVk", seconds: 187, uploaded: "2026-10-20" } },
      { status: "coming", slug: "refrigeration-cycle", title: "The Refrigeration Cycle: The Four Main Parts", learn: "Compressor, condenser, metering device and evaporator, and what the refrigerant does in each." },
      { status: "live", slug: "superheat-subcooling", title: "Superheat and Subcooling Explained", learn: "What the two numbers mean, seen inside the coil, and what each one tells you.", video: { youtubeId: "I5PXP8LxDBk", seconds: 379, uploaded: "2026-11-19" } },
    ],
  },
  {
    id: "on-the-job",
    title: "On the job: safety, tools and procedures",
    summary: "The safe habits, meters and procedures a tech uses on every call.",
    lessons: [
      { status: "coming", slug: "electrical-safety", title: "Electrical Safety and Lockout", learn: "How to prove a circuit is dead before you touch it, and why off is not always safe." },
      { status: "coming", slug: "multimeter-clamp-meter", title: "Using a Multimeter and a Clamp Meter", learn: "Volts, amps, ohms and capacitance: what each reading means and how to take it." },
      { status: "coming", slug: "hooking-up-gauges", title: "Hooking Up Gauges", learn: "Connecting a manifold or probes without losing refrigerant or reading it wrong." },
      { status: "coming", slug: "brazing-nitrogen", title: "Brazing With a Nitrogen Purge", learn: "Why nitrogen flows while you braze, and what happens inside the pipe when it doesn't." },
      { status: "coming", slug: "pulling-a-vacuum", title: "Pulling a Vacuum and Reading a Micron Gauge", learn: "Getting air and moisture out of a system, and proving it with a decay test." },
      { status: "coming", slug: "refrigerant-recovery", title: "Recovering Refrigerant", learn: "Moving refrigerant out of a system into a recovery cylinder, the legal and safe way." },
      { status: "coming", slug: "charging-a-system", title: "Charging a System Correctly", learn: "Charging by superheat or subcooling, and why the nameplate charge is only the start." },
    ],
  },
  {
    id: "electrical",
    title: "Electrical and controls",
    summary: "Read the drawing, follow the power, and understand the parts it runs.",
    lessons: [
      { status: "live", slug: "read-any-schematic", title: "How to Read Any HVAC Schematic", learn: "Straighten the wiring into a ladder diagram, and learn the three rules every ladder follows.", video: { youtubeId: "9eO1H_bx36A", seconds: 303, uploaded: "2026-11-13" } },
      { status: "planned", slug: "24-volt-control-circuit", title: "The 24-Volt Control Circuit", learn: "What R, C, W, Y and G do, and where the circuit usually breaks." },
      { status: "coming", slug: "contactors-relays", title: "Contactors and Relays", learn: "How a small coil switches a big load, and how to tell a bad one from a good one." },
      { status: "live", slug: "capacitors-fail", title: "Why AC Capacitors Fail", learn: "A run capacitor cut open, and why the unit hums but won't start when it fails.", video: { youtubeId: "J2hv10g6fNA", seconds: 491, uploaded: "2026-11-06" } },
      { status: "live", slug: "electric-motor", title: "How an Electric Motor Works", learn: "The rotating magnetic field, the squirrel-cage rotor, and why a motor hums.", video: { youtubeId: "uPrn4STjOdE", seconds: 304, uploaded: "2026-10-26" } },
      { status: "coming", slug: "ecm-motors", title: "ECM and Variable-Speed Motors", learn: "How a motor with its own electronics changes speed, and how to test one." },
      { status: "live", slug: "vfd-how-it-works", title: "How a VFD Works", learn: "How a variable frequency drive turns AC into DC and back to run a motor at any speed.", video: { youtubeId: "Y9wx5adCtJ0", seconds: 502, uploaded: "2026-11-04" } },
      { status: "planned", slug: "rooftop-wiring-schematic", title: "Reading a Real Rooftop Unit Schematic", learn: "Walk a real rooftop unit drawing from incoming power to every load." },
    ],
  },
  {
    id: "compressors",
    title: "Compressors and refrigerant parts",
    summary: "The machines that move refrigerant, and the parts that control it.",
    lessons: [
      { status: "live", slug: "five-compressor-types", title: "The 5 Types of HVAC Compressors", learn: "Reciprocating, rotary, scroll, screw and centrifugal, each cut open and running.", video: { youtubeId: "lnyaqX37WRA", seconds: 305, uploaded: "2026-10-28" } },
      { status: "live", slug: "scroll-compressor", title: "How a Scroll Compressor Works", learn: "One fixed spiral and one orbiting spiral walk pockets of gas to the centre.", video: { youtubeId: "v8FXdnY6Ikk", seconds: 221, uploaded: "2026-11-16" } },
      { status: "live", slug: "reciprocating-compressor", title: "How a Reciprocating Compressor Works", learn: "Pistons, a crankshaft, and reed valves that open on pressure alone.", video: { youtubeId: "7qnhgoorF1w", seconds: 202, uploaded: "2026-11-21" } },
      { status: "live", slug: "screw-compressor", title: "How a Screw Compressor Works", learn: "Two meshing rotors trap a pocket of gas and shrink it along their length.", video: { youtubeId: "dpg_jVWY8Kc", seconds: 225, uploaded: "2026-11-20" } },
      { status: "coming", slug: "metering-devices", title: "Metering Devices: Piston, TXV and Electronic Valve", learn: "How each one feeds the evaporator, and what it does when the load changes." },
      { status: "coming", slug: "reversing-valve", title: "How a Reversing Valve Works", learn: "How a heat pump swaps its indoor and outdoor coils with one sliding valve." },
      { status: "planned", slug: "inverter-compressors", title: "Inverter Compressors", learn: "How a variable-speed compressor ramps up and down to match the load." },
      { status: "coming", slug: "driers-sight-glasses", title: "Filter Driers, Sight Glasses and Accumulators", learn: "The small parts in the lines that keep a system clean, dry and safe." },
    ],
  },
  {
    id: "refrigerants",
    title: "Refrigerants",
    summary: "What refrigerants are, why they keep changing, and how to work with each one safely.",
    lessons: [
      { status: "coming", slug: "what-makes-a-refrigerant", title: "What Makes a Refrigerant", learn: "How the R-numbers, safety classes and global-warming ratings work." },
      { status: "coming", slug: "refrigerant-changes", title: "From R-22 to R-410A to R-454B and R-32", learn: "Why refrigerants change, and what each change means for the equipment." },
      { status: "planned", slug: "blends-and-glide", title: "Blends and Glide", learn: "Why some refrigerants boil over a range of temperatures, and why they charge as liquid." },
      { status: "coming", slug: "a2l-safety", title: "Working Safely With A2L Refrigerants", learn: "What mildly flammable means, and the habits that keep the job safe." },
      { status: "coming", slug: "big-system-refrigerants", title: "Big-System Refrigerants: Chillers, CO2 and Ammonia", learn: "The refrigerants big plants use, and why each one fits its job." },
    ],
  },
  {
    id: "home-systems",
    title: "Home systems",
    summary: "The systems in houses, how they are installed, and how they work together.",
    lessons: [
      { status: "live", slug: "five-home-systems", title: "5 Home HVAC Systems: Which Do You Have?", learn: "The five systems in most homes, side by side, and how to tell which one you have.", video: { youtubeId: "J0k2OtBatww", seconds: 304, uploaded: "2026-11-12" } },
      { status: "live", slug: "central-air-conditioner", title: "How a Central Air Conditioner Works", learn: "Every part of a split-system AC, shown where it is installed, inside and out.", video: { youtubeId: "y-o1AZlXUCc", seconds: 415, uploaded: "2026-10-06" } },
      { status: "production", slug: "heat-pump-whole-house", title: "How a Heat Pump Heats and Cools a Whole House", learn: "One heat pump in a real house, in summer and in winter." },
      { status: "planned", slug: "heat-pump-defrost", title: "Heat Pump Defrost", learn: "A normal defrost cycle, next to a heat pump that is iced up and really broken." },
      { status: "planned", slug: "mini-split", title: "How a Mini Split Works, and How It's Installed", learn: "The ductless system from the outdoor unit to the wall head, and how it goes in." },
      { status: "production", slug: "geothermal", title: "How a Geothermal Heat Pump Works", learn: "How a loop in the ground heats and cools a house." },
      { status: "live", slug: "duct-sizing-install", title: "Complete HVAC Duct Sizing and Install Guide", learn: "A real load calculation for a new house, then sizing and installing its ductwork.", video: { youtubeId: "MI3wR8C2s8U", seconds: 1572, uploaded: "2026-11-10" } },
      { status: "coming", slug: "thermostats-zoning", title: "Thermostats and Zoning", learn: "What a thermostat really controls, and how one system heats different rooms differently." },
      { status: "coming", slug: "indoor-air-quality", title: "Indoor Air Quality: Filters, Humidity and Fresh Air", learn: "What cleans, dries, wets and freshens the air in a house." },
    ],
  },
  {
    id: "furnaces",
    title: "Gas furnaces",
    summary: "How a gas furnace runs its sequence, and how to find where it stops.",
    lessons: [
      { status: "live", slug: "furnace-sequence", title: "Gas Furnace Order of Operations", learn: "The full sequence from a call for heat to a finished cycle, and how to find the last step that worked.", video: { youtubeId: "ua73vA1qNWc", seconds: 447, uploaded: "2026-10-22" } },
      { status: "live", slug: "thermostat-calls-no-heat", title: "Thermostat Calls for Heat, But Nothing Happens", learn: "Check for power and for the call at the furnace before you blame the control board.", video: { youtubeId: "4t_qRDJ42Co", seconds: 320, uploaded: "2026-10-23" } },
      { status: "live", slug: "inducer-runs-no-heat", title: "Furnace Inducer Runs, But No Heat", learn: "How the pressure switch proves the draft before the furnace is allowed to light.", video: { youtubeId: "Ne-j20VPSwQ", seconds: 315, uploaded: "2026-10-25" } },
      { status: "live", slug: "lights-then-shuts-off", title: "Furnace Lights Then Shuts Off? Check This First", learn: "How a flame sensor proves the flame, and how it is measured and cleaned.", video: { youtubeId: "So30hEn7vK4", seconds: 271, uploaded: "2026-11-13" } },
      { status: "live", slug: "furnace-overheating", title: "Furnace Keeps Overheating", learn: "Heat in versus heat carried away, and why the high limit keeps opening.", video: { youtubeId: "eo2euH1oqFA", seconds: 304, uploaded: "2026-10-24" } },
      { status: "live", slug: "case-file-cracked-heat-exchanger", title: "The Furnace Worked Fine. The Family Got Sick.", learn: "A carbon monoxide case: how a cracked heat exchanger is found, and why it matters.", video: { youtubeId: "C9-0NlgMxEc", seconds: 520, uploaded: "2026-11-15" } },
      { status: "coming", slug: "venting-combustion", title: "Venting and Combustion Analysis", learn: "Where the exhaust goes, and how a combustion analyzer proves a clean, safe burn." },
    ],
  },
  {
    id: "boilers",
    title: "Boilers and hot-water heat",
    summary: "Hydronic heat, from a house loop to a commercial boiler and a city steam system.",
    lessons: [
      { status: "production", slug: "hydronic-system", title: "How a Boiler Heating System Works", learn: "A complete hot-water heating system built inside a house, one part at a time." },
      { status: "live", slug: "boiler-relief-valve", title: "Why Your Boiler's Relief Valve Drips", learn: "How the expansion tank and fill valve hold the pressure, and the usual real cause of a drip.", video: { youtubeId: "OzX2LFBO-Ls", seconds: 193, uploaded: "2026-10-13" } },
      { status: "live", slug: "commercial-boiler", title: "How a Commercial Boiler Works", learn: "Inside a firetube boiler, and the difference between condensing and non-condensing.", video: { youtubeId: "ov-Q8r0jb4Q", seconds: 434, uploaded: "2026-10-13" } },
      { status: "planned", slug: "nyc-steam", title: "How New York City's Steam System Works", learn: "One steam plant heating a city's buildings through pipes under the streets." },
    ],
  },
  {
    id: "troubleshooting",
    title: "Troubleshooting cooling",
    summary: "Real no-cool calls, worked in order, with the meter and the gauges.",
    lessons: [
      { status: "live", slug: "condenser-fan-not-spinning", title: "AC Condenser Fan Not Spinning? Test It in This Order", learn: "The safe test order: power, capacitor, free spin, then the windings.", video: { youtubeId: "yPNgo7NqL28", seconds: 332, uploaded: "2026-10-16" } },
      { status: "live", slug: "compressor-wont-start", title: "Compressor Won't Start? 4 Faults That Look Identical", learn: "Four faults with the same symptom, and the meter readings that tell them apart.", video: { youtubeId: "FgOF34Wufk8", seconds: 481, uploaded: "2026-10-13" } },
      { status: "planned", slug: "coil-freezes", title: "Why the Coil Freezes", learn: "The airflow and charge problems that turn an evaporator into a block of ice." },
      { status: "planned", slug: "locked-compressor", title: "Inside a Locked Compressor", learn: "What seizes inside a compressor, and how to prove it before you condemn it." },
      { status: "coming", slug: "low-charge-or-restriction", title: "Low Charge or a Restriction?", learn: "Two faults that both read low pressure, and the numbers that tell them apart." },
      { status: "live", slug: "rtu-fails-at-3pm", title: "Why This Rooftop Unit Only Fails at 3 PM", learn: "A real diagnosis with gauges, where the part the screen blamed was not the broken one.", video: { youtubeId: "bXiAiq_FYDo", seconds: 430, uploaded: "2026-10-31" } },
      { status: "live", slug: "vfd-troubleshooting", title: "How to Troubleshoot a VFD", learn: "Work an overcurrent trip safely, in order: the fault, the supply, the DC bus, the motor.", video: { youtubeId: "LoLwe0lmQ7w", seconds: 548, uploaded: "2026-11-05" } },
    ],
  },
  {
    id: "commercial-air",
    title: "Rooftop units and air handlers",
    summary: "The packaged units and air handlers that heat and cool commercial buildings.",
    lessons: [
      { status: "live", slug: "inside-40-ton-rtu", title: "Inside a 40-Ton Rooftop Unit", learn: "The air path, the three scroll compressors and the control panel of a big packaged unit.", video: { youtubeId: "QSSr7aX1WoQ", seconds: 368, uploaded: "2026-10-27" } },
      { status: "live", slug: "rtu-cooling-to-heating", title: "How Rooftop Units Switch From Cooling to Heating", learn: "Read the model number, and see how heating models change over from cooling.", video: { youtubeId: "IXqQjqtUOSg", seconds: 265, uploaded: "2026-10-27" } },
      { status: "live", slug: "air-handler", title: "How an Air Handler Works", learn: "Follow the air through the dampers, filters, coil and fan of a commercial air handler.", video: { youtubeId: "QkdpsG5a8aM", seconds: 340, uploaded: "2026-10-13" } },
      { status: "coming", slug: "economizers", title: "Economizers: Free Cooling", learn: "How a rooftop unit uses cool outdoor air instead of its compressors." },
      { status: "planned", slug: "rooftop-units-big-store", title: "How Rooftop Units Heat and Cool a Big Store", learn: "A row of rooftop units working together over one big building." },
      { status: "production", slug: "commercial-building", title: "How a Commercial Building's HVAC Works", learn: "Every system in an office building, from the roof to the basement." },
      { status: "planned", slug: "vrf", title: "How a VRF System Works", learn: "One outdoor unit feeding many indoor units, each at its own temperature." },
    ],
  },
  {
    id: "chillers",
    title: "Chillers and refrigeration plants",
    summary: "How big buildings make cold water, and the plants that keep ice and food cold.",
    lessons: [
      { status: "live", slug: "complete-chiller-plant", title: "How a Complete Chiller Plant Works", learn: "Follow one building's heat from the room, through the chiller, and out the cooling tower.", video: { youtubeId: "V8K58Oi1Er4", seconds: 799, uploaded: "2026-10-15" } },
      { status: "live", slug: "chiller-plant-room", title: "Inside a Chiller Plant Room", learn: "The three loops in a plant room, and the job each one does.", video: { youtubeId: "c45LYX1HjEk", seconds: 542, uploaded: "2026-11-22" } },
      { status: "live", slug: "centrifugal-chiller", title: "How a Centrifugal Chiller Works", learn: "Inside the two-stage compressor, the impellers, the condenser and the evaporator.", video: { youtubeId: "mhHCu9nA2AI", seconds: 383, uploaded: "2026-10-10" } },
      { status: "live", slug: "chiller-evaporator", title: "How a Chiller Evaporator Works", learn: "Building water in copper tubes, while refrigerant boils around them.", video: { youtubeId: "feTaPmkuoCQ", seconds: 240, uploaded: "2026-10-11" } },
      { status: "live", slug: "water-vs-air-cooled-chiller", title: "Water-Cooled vs Air-Cooled Chillers", learn: "The two ways a chiller gets rid of its heat, side by side.", video: { youtubeId: "IPiCmiT0eio", seconds: 370, uploaded: "2026-10-11" } },
      { status: "live", slug: "cooling-tower", title: "How Cooling Towers Work", learn: "How evaporation pulls the heat out of the condenser water.", video: { youtubeId: "Qj5-9uaBrqY", seconds: 313, uploaded: "2026-10-10" } },
      { status: "live", slug: "centrifugal-pump", title: "How a Centrifugal Pump Works", learn: "The impeller, volute and seal that move water through the plant.", video: { youtubeId: "cuxT0amGsp8", seconds: 332, uploaded: "2026-10-10" } },
      { status: "production", slug: "ice-rink", title: "How an Ice Rink Works", learn: "The refrigeration plant under the ice, from the floor pipes to the machine room." },
      { status: "production", slug: "supermarket-refrigeration", title: "How Supermarket Refrigeration Works", learn: "One rack of compressors keeping every case in a store cold." },
      { status: "planned", slug: "cold-storage-ammonia", title: "How a Cold Storage Warehouse Works", learn: "Ammonia refrigeration built from the ground up, in a frozen-food warehouse." },
      { status: "planned", slug: "district-cooling", title: "How District Cooling Works", learn: "One plant that cools a whole city block through pipes under the street." },
    ],
  },
  {
    id: "controls",
    title: "Controls and big buildings",
    summary: "The automation that runs a building, and buildings that can never go down.",
    lessons: [
      { status: "live", slug: "building-automation", title: "Building Automation Systems Explained", learn: "One control loop built on a real pipe, and the words controls techs use every day.", video: { youtubeId: "3y7XY5uEHBQ", seconds: 605, uploaded: "2026-11-25" } },
      { status: "live", slug: "data-center", title: "How a Data Center Works", learn: "Power and cooling for a building that can never go down, from the substation to the rack.", video: { youtubeId: "g2vgdMQf5pQ", seconds: 930, uploaded: "2026-11-23" } },
      { status: "planned", slug: "ai-data-center-cooling", title: "How AI Data Centers Are Cooled", learn: "Liquid cooling for AI servers, built from the ground up." },
    ],
  },
];

/** The business channel's lessons, for /resources/library (not the School). */
export const BUSINESS_LESSONS: readonly SchoolLesson[] = [
  { status: "live", slug: "best-hvac-software-2026", title: "The Best HVAC Software in 2026: An Honest Comparison", learn: "ServiceTitan, Housecall Pro, Jobber and others, compared by people who make one.", video: { youtubeId: "NJJPHAuxCoY", seconds: 294, uploaded: "2026-11-24" } },
  { status: "live", slug: "labor-rate", title: "What Should Your HVAC Labor Rate Really Be?", learn: "Work your hourly rate out from wages, unbilled time, overhead and margin.", video: { youtubeId: "0F8lDCA5XIs", seconds: 252, uploaded: "2026-11-24" } },
  { status: "live", slug: "service-call-price", title: "How to Price an HVAC Service Call", learn: "What a $79, a $49 or a free service call really costs the shop.", video: { youtubeId: "AhCfaN9OipA", seconds: 193, uploaded: "2026-11-24" } },
  { status: "live", slug: "break-even", title: "How Many Jobs Does Your HVAC Shop Need to Break Even?", learn: "The monthly break-even, worked out on paper.", video: { youtubeId: "EWbCUQfuJBQ", seconds: 197, uploaded: "2026-11-24" } },
  { status: "live", slug: "job-profit", title: "Did That HVAC Job Actually Make Money?", learn: "A paid $2,500 job, line by line, to see what it really left.", video: { youtubeId: "8ZJVhItzKA0", seconds: 190, uploaded: "2026-11-24" } },
  { status: "live", slug: "callback-cost", title: "What Does One HVAC Callback Really Cost You?", learn: "A dollar number on one job done twice.", video: { youtubeId: "7pfyXtxvjhQ", seconds: 194, uploaded: "2026-11-24" } },
  { status: "live", slug: "maintenance-agreement-cost", title: "What Does an HVAC Maintenance Agreement Really Cost You?", learn: "What one maintenance agreement costs the shop to keep.", video: { youtubeId: "tGTpiNQYVIo", seconds: 194, uploaded: "2026-11-24" } },
  { status: "live", slug: "tech-pay", title: "Hourly, Flat Rate or Commission?", learn: "The same week of work paid three ways, to compare how to pay techs.", video: { youtubeId: "oAmE1VKj868", seconds: 196, uploaded: "2026-11-24" } },
  { status: "live", slug: "call-to-payment", title: "Where HVAC Shops Lose Money Between the Call and the Payment", learn: "Every step from the phone ringing to money in the bank, and where it leaks.", video: { youtubeId: "Ai1lI6uVWWc", seconds: 205, uploaded: "2026-11-24" } },
  { status: "live", slug: "jobber-vs-housecall-pro", title: "Jobber vs Housecall Pro for HVAC (2026)", learn: "What each one actually costs a small HVAC shop, and our pick.", video: { youtubeId: "HBio3Xbhw1g", seconds: 224, uploaded: "2026-11-24" } },
  { status: "live", slug: "servicetitan-small-shop", title: "ServiceTitan for a Small HVAC Shop?", learn: "What a small shop signs up for with ServiceTitan, and our pick.", video: { youtubeId: "AeV4i0S83mc", seconds: 204, uploaded: "2026-11-24" } },
];
