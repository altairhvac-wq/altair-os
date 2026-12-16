/**
 * The HVAC School (/school): the curriculum, in the order a student learns it.
 *
 * ============ ONE SCHOOL, SEVEN LEVELS (owner, 2026-12-15) ============
 * "They need to connect and get more advanced as we build out the theories and
 * electrical as we go." So the lessons run in one line from the first day to a
 * chiller plant. Theory and electrical lessons alternate from level 1, and
 * `needs` names the lessons each one builds on. A lesson may only need lessons
 * that come before it (scripts/verify-school.mjs fails the build otherwise).
 * It replaced twelve separate topic courses.
 *
 * ============ WHAT A SPOT CAN BE ============
 *   - "live": a public video that plays on its own lesson page
 *   - "written": taught on the page now with words, something to try and
 *     questions, while its video is made
 *   - "production" / "planned" / "coming": not open yet. Listed by name on one
 *     line per level, never as an empty card.
 * When a video goes public, set its spot to "live" with the new video id.
 *
 * ============ ONLY OUR OWN, CHECKED FACTS ============
 * Every live video id is a PUBLIC long-form on the Altair HVAC Exploration
 * channel. `seconds` and `uploaded` were read from YouTube (2026-11-29 and
 * 2026-12-15). Each must allow embedding, because the lesson page
 * plays it. No Shorts, and no two spots teach the same lesson.
 *
 * Pure (no imports): read by the pages, the sitemap and the library page.
 */

export const SCHOOL_PATH = "/school";

export type SchoolVideo = {
  /** YouTube's 11-character id. */
  readonly youtubeId: string;
  readonly seconds: number;
  /** YYYY-MM-DD, the date YouTube shows. */
  readonly uploaded: string;
};

export type SchoolStrand = "theory" | "electrical" | "equipment" | "handson" | "troubleshooting";

export const STRAND_LABEL: Record<SchoolStrand, string> = {
  theory: "Theory",
  electrical: "Electrical",
  equipment: "Equipment",
  handson: "Hands-on",
  troubleshooting: "Troubleshooting",
};

type SlotBase = {
  /** Our own slug: the page address, the analytics label and the anchor. Lowercase, digits and hyphens. */
  readonly slug: string;
  readonly title: string;
  /** One line: what you'll learn. */
  readonly learn: string;
};
type InSchool = SlotBase & {
  readonly strand: SchoolStrand;
  /** Slugs of the lessons this one builds on. Every one comes earlier in the school. */
  readonly needs: readonly string[];
};

export type VideoLesson = SlotBase & { readonly status: "live"; readonly video: SchoolVideo };
export type SchoolLesson = InSchool & { readonly status: "live"; readonly video: SchoolVideo };
export type WrittenLesson = InSchool & { readonly status: "written"; readonly video?: undefined };
export type OpenLesson = SchoolLesson | WrittenLesson;
export type SchoolPlaceholder = InSchool & { readonly status: "production" | "planned" | "coming" };
export type SchoolSlot = OpenLesson | SchoolPlaceholder;

export type SchoolLevel = {
  readonly id: string;
  readonly title: string;
  /** What you can do when you finish it. */
  readonly goal: string;
  readonly lessons: readonly SchoolSlot[];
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

export function isOpen(slot: SchoolSlot): slot is OpenLesson {
  return slot.status === "live" || slot.status === "written";
}

export function schoolLessonPath(slug: string): string {
  return `${SCHOOL_PATH}/${slug}`;
}

export type FoundLesson = { readonly level: SchoolLevel; readonly levelNumber: number; readonly lesson: OpenLesson; readonly next: OpenLesson | undefined };

/** Every open lesson in school order. */
export function openLessons(): OpenLesson[] {
  return SCHOOL_LEVELS.flatMap((level) => level.lessons.filter(isOpen));
}

/** An open lesson with its level and the open lesson that follows it. */
export function findOpenLesson(slug: string): FoundLesson | undefined {
  const all = openLessons();
  const index = all.findIndex((lesson) => lesson.slug === slug);
  const lesson = all[index];
  if (!lesson) return undefined;
  const levelIndex = SCHOOL_LEVELS.findIndex((level) => level.lessons.some((slot) => slot.slug === slug));
  return { level: SCHOOL_LEVELS[levelIndex], levelNumber: levelIndex + 1, lesson, next: all[index + 1] };
}

/** Any spot, open or not: used to name the lessons another one builds on. */
export function findSlot(slug: string): SchoolSlot | undefined {
  return SCHOOL_LEVELS.flatMap((level) => level.lessons).find((slot) => slot.slug === slug);
}

export const SCHOOL_LEVELS: readonly SchoolLevel[] = [
  {
    id: "foundations",
    title: "Foundations",
    goal: "Know what heat and electricity do, and how one machine uses both to cool a house.",
    lessons: [
      { status: "written", slug: "what-heat-is", strand: "theory", needs: [], title: "What Heat Is and How It Moves", learn: "Conduction, convection and radiation, and why heat always runs from hot to cold." },
      { status: "written", slug: "volts-amps-ohms", strand: "electrical", needs: [], title: "Volts, Amps and Ohms", learn: "What pushes, what flows and what resists, and the one rule that ties them together." },
      { status: "live", slug: "sensible-latent-heat", strand: "theory", needs: ["what-heat-is"], title: "Sensible Heat vs Latent Heat", learn: "Why the thermometer stops moving while water boils, and why a cold glass sweats.", video: { youtubeId: "7MgmUCrMuAk", seconds: 194, uploaded: "2026-10-18" } },
      { status: "written", slug: "switches-and-loads", strand: "electrical", needs: ["volts-amps-ohms"], title: "Switches and Loads: How a Circuit Works", learn: "Every circuit in HVAC is a source, a path, a load and a switch." },
      { status: "written", slug: "pressure-and-boiling", strand: "theory", needs: ["sensible-latent-heat"], title: "Pressure and Boiling Point", learn: "Why a refrigerant can boil at 40°F, and how pressure decides it." },
      { status: "coming", slug: "electrical-safety", strand: "electrical", needs: ["switches-and-loads"], title: "Electrical Safety and Lockout", learn: "How to prove a circuit is dead before you touch it, and why off is not always safe." },
      { status: "coming", slug: "multimeter-clamp-meter", strand: "electrical", needs: ["electrical-safety"], title: "Using a Multimeter and a Clamp Meter", learn: "Volts, amps, ohms and capacitance: what each reading means and how to take it." },
      { status: "written", slug: "refrigeration-cycle", strand: "theory", needs: ["pressure-and-boiling"], title: "The Refrigeration Cycle: The Four Main Parts", learn: "Compressor, condenser, metering device and evaporator, and what the refrigerant does in each." },
      { status: "live", slug: "five-home-systems", strand: "equipment", needs: ["refrigeration-cycle"], title: "5 Home HVAC Systems: Which Do You Have?", learn: "The five systems in most homes, side by side, and how to tell which one you have.", video: { youtubeId: "J0k2OtBatww", seconds: 304, uploaded: "2026-11-12" } },
    ],
  },
  {
    id: "cooling-and-controls",
    title: "The cooling system and its controls",
    goal: "Follow the refrigerant and the electricity through an air conditioner, and read its wiring diagram.",
    lessons: [
      { status: "written", slug: "pt-chart", strand: "theory", needs: ["pressure-and-boiling"], title: "How to Read a PT Chart", learn: "Turn a gauge reading into the temperature the refrigerant is boiling at." },
      { status: "coming", slug: "contactors-relays", strand: "electrical", needs: ["switches-and-loads"], title: "Contactors and Relays", learn: "How a small coil switches a big load, and how to tell a bad one from a good one." },
      { status: "live", slug: "five-compressor-types", strand: "equipment", needs: ["refrigeration-cycle"], title: "The 5 Types of HVAC Compressors", learn: "Reciprocating, rotary, scroll, screw and centrifugal, each cut open and running.", video: { youtubeId: "lnyaqX37WRA", seconds: 305, uploaded: "2026-10-28" } },
      { status: "planned", slug: "24-volt-control-circuit", strand: "electrical", needs: ["contactors-relays"], title: "The 24-Volt Control Circuit", learn: "What R, C, W, Y and G do, and where the circuit usually breaks." },
      { status: "live", slug: "scroll-compressor", strand: "equipment", needs: ["five-compressor-types"], title: "How a Scroll Compressor Works", learn: "One fixed spiral and one orbiting spiral walk pockets of gas to the centre.", video: { youtubeId: "v8FXdnY6Ikk", seconds: 221, uploaded: "2026-11-16" } },
      { status: "live", slug: "read-any-schematic", strand: "electrical", needs: ["switches-and-loads", "24-volt-control-circuit"], title: "How to Read Any HVAC Schematic", learn: "Straighten the wiring into a ladder diagram, and learn the three rules every ladder follows.", video: { youtubeId: "9eO1H_bx36A", seconds: 303, uploaded: "2026-11-13" } },
      { status: "coming", slug: "metering-devices", strand: "equipment", needs: ["refrigeration-cycle", "pt-chart"], title: "Metering Devices: Piston, TXV and Electronic Valve", learn: "How each one feeds the evaporator, and what it does when the load changes." },
      { status: "live", slug: "electric-motor", strand: "electrical", needs: ["volts-amps-ohms"], title: "How an Electric Motor Works", learn: "The rotating magnetic field, the squirrel-cage rotor, and why a motor hums.", video: { youtubeId: "uPrn4STjOdE", seconds: 304, uploaded: "2026-10-26" } },
      { status: "live", slug: "superheat-subcooling", strand: "theory", needs: ["pt-chart", "refrigeration-cycle"], title: "Superheat and Subcooling Explained", learn: "What the two numbers mean, seen inside the coil, and what each one tells you.", video: { youtubeId: "I5PXP8LxDBk", seconds: 379, uploaded: "2026-11-19" } },
      { status: "live", slug: "capacitors-fail", strand: "electrical", needs: ["electric-motor"], title: "Why AC Capacitors Fail", learn: "A run capacitor cut open, and why the unit hums but won't start when it fails.", video: { youtubeId: "J2hv10g6fNA", seconds: 491, uploaded: "2026-11-06" } },
      { status: "coming", slug: "driers-sight-glasses", strand: "equipment", needs: ["refrigeration-cycle"], title: "Filter Driers, Sight Glasses and Accumulators", learn: "The small parts in the lines that keep a system clean, dry and safe." },
      { status: "live", slug: "central-air-conditioner", strand: "equipment", needs: ["refrigeration-cycle", "five-compressor-types"], title: "How a Central Air Conditioner Works", learn: "Every part of a split-system AC, shown where it is installed, inside and out.", video: { youtubeId: "y-o1AZlXUCc", seconds: 415, uploaded: "2026-10-06" } },
    ],
  },
  {
    id: "home-systems",
    title: "Home heating and heat pumps",
    goal: "Explain how any system in a house runs, from the call for heat to the warm air or water.",
    lessons: [
      { status: "live", slug: "furnace-sequence", strand: "equipment", needs: ["read-any-schematic"], title: "Gas Furnace Order of Operations", learn: "The full sequence from a call for heat to a finished cycle, and how to find the last step that worked.", video: { youtubeId: "ua73vA1qNWc", seconds: 447, uploaded: "2026-10-22" } },
      { status: "coming", slug: "venting-combustion", strand: "theory", needs: ["furnace-sequence"], title: "Venting and Combustion Analysis", learn: "Where the exhaust goes, and how a combustion analyzer proves a clean, safe burn." },
      { status: "coming", slug: "airflow-static-pressure", strand: "theory", needs: ["five-home-systems"], title: "Airflow and Static Pressure", learn: "How much air a system needs, what pushes back on it, and how to measure both." },
      { status: "live", slug: "duct-sizing-install", strand: "handson", needs: ["airflow-static-pressure"], title: "Complete HVAC Duct Sizing and Install Guide", learn: "A real load calculation for a new house, then sizing and installing its ductwork.", video: { youtubeId: "MI3wR8C2s8U", seconds: 1572, uploaded: "2026-11-10" } },
      { status: "coming", slug: "reversing-valve", strand: "equipment", needs: ["refrigeration-cycle", "five-compressor-types"], title: "How a Reversing Valve Works", learn: "How a heat pump swaps its indoor and outdoor coils with one sliding valve." },
      { status: "live", slug: "heat-pump-whole-house", strand: "equipment", needs: ["refrigeration-cycle", "central-air-conditioner"], title: "How a Heat Pump Heats and Cools a Whole House", learn: "One heat pump in a real house, in summer and in winter.", video: { youtubeId: "CuXcx8UiUqc", seconds: 595, uploaded: "2026-12-05" } },
      { status: "planned", slug: "heat-pump-defrost", strand: "electrical", needs: ["heat-pump-whole-house", "reversing-valve"], title: "Heat Pump Defrost", learn: "A normal defrost cycle, next to a heat pump that is iced up and really broken." },
      { status: "live", slug: "mini-split", strand: "equipment", needs: ["heat-pump-whole-house"], title: "How a Mini Split Works: Inside Both Units", learn: "What is inside the wall head and the outdoor unit, and the two copper lines between them.", video: { youtubeId: "NWitwQdagLs", seconds: 655, uploaded: "2026-12-10" } },
      { status: "live", slug: "boiler-unit", strand: "equipment", needs: ["furnace-sequence"], title: "How a Boiler Works: Inside the Unit, Step by Step", learn: "The start-up sequence, the safeties, and every valve on the pipes around it.", video: { youtubeId: "j9V6QFj7O9c", seconds: 534, uploaded: "2026-12-11" } },
      { status: "live", slug: "hydronic-system", strand: "equipment", needs: ["boiler-unit"], title: "How a Boiler Heating System Works", learn: "A complete hot-water heating system built inside a house, one part at a time.", video: { youtubeId: "4JSicmXKNLo", seconds: 547, uploaded: "2026-12-04" } },
      { status: "live", slug: "boiler-relief-valve", strand: "troubleshooting", needs: ["hydronic-system"], title: "Why Your Boiler's Relief Valve Drips", learn: "How the expansion tank and fill valve hold the pressure, and the usual real cause of a drip.", video: { youtubeId: "OzX2LFBO-Ls", seconds: 193, uploaded: "2026-10-13" } },
      { status: "live", slug: "geothermal", strand: "equipment", needs: ["heat-pump-whole-house"], title: "How a Geothermal Heat Pump Is Installed", learn: "Three holes, 200 feet deep: how a loop in the ground heats and cools a house.", video: { youtubeId: "Sgug27LZg44", seconds: 619, uploaded: "2026-12-03" } },
      { status: "coming", slug: "thermostats-zoning", strand: "electrical", needs: ["24-volt-control-circuit", "furnace-sequence"], title: "Thermostats and Zoning", learn: "What a thermostat really controls, and how one system heats different rooms differently." },
      { status: "coming", slug: "indoor-air-quality", strand: "theory", needs: ["airflow-static-pressure"], title: "Indoor Air Quality: Filters, Humidity and Fresh Air", learn: "What cleans, dries, wets and freshens the air in a house." },
    ],
  },
  {
    id: "refrigerant-work",
    title: "Working with refrigerant",
    goal: "Open, clean, seal and charge a refrigerant system the right way.",
    lessons: [
      { status: "coming", slug: "what-makes-a-refrigerant", strand: "theory", needs: ["pressure-and-boiling"], title: "What Makes a Refrigerant", learn: "How the R-numbers, safety classes and global-warming ratings work." },
      { status: "coming", slug: "refrigerant-changes", strand: "theory", needs: ["what-makes-a-refrigerant"], title: "From R-22 to R-410A to R-454B and R-32", learn: "Why refrigerants change, and what each change means for the equipment." },
      { status: "coming", slug: "a2l-safety", strand: "theory", needs: ["refrigerant-changes"], title: "Working Safely With A2L Refrigerants", learn: "What mildly flammable means, and the habits that keep the job safe." },
      { status: "coming", slug: "hooking-up-gauges", strand: "handson", needs: ["pt-chart"], title: "Hooking Up Gauges", learn: "Connecting a manifold or probes without losing refrigerant or reading it wrong." },
      { status: "coming", slug: "refrigerant-recovery", strand: "handson", needs: ["hooking-up-gauges"], title: "Recovering Refrigerant", learn: "Moving refrigerant out of a system into a recovery cylinder, the legal and safe way." },
      { status: "coming", slug: "brazing-nitrogen", strand: "handson", needs: ["refrigerant-recovery"], title: "Brazing With a Nitrogen Purge", learn: "Why nitrogen flows while you braze, and what happens inside the pipe when it doesn't." },
      { status: "coming", slug: "pulling-a-vacuum", strand: "handson", needs: ["brazing-nitrogen"], title: "Pulling a Vacuum and Reading a Micron Gauge", learn: "Getting air and moisture out of a system, and proving it with a decay test." },
      { status: "planned", slug: "blends-and-glide", strand: "theory", needs: ["pt-chart", "superheat-subcooling"], title: "Blends and Glide", learn: "Why some refrigerants boil over a range of temperatures, and why they charge as liquid." },
      { status: "coming", slug: "charging-a-system", strand: "handson", needs: ["superheat-subcooling", "pulling-a-vacuum"], title: "Charging a System Correctly", learn: "Charging by superheat or subcooling, and why the nameplate charge is only the start." },
    ],
  },
  {
    id: "troubleshooting",
    title: "Troubleshooting",
    goal: "Take a dead system, test it in order, and prove the fault before you buy a part.",
    lessons: [
      { status: "live", slug: "thermostat-calls-no-heat", strand: "troubleshooting", needs: ["furnace-sequence", "24-volt-control-circuit"], title: "Thermostat Calls for Heat, But Nothing Happens", learn: "Check for power and for the call at the furnace before you blame the control board.", video: { youtubeId: "4t_qRDJ42Co", seconds: 320, uploaded: "2026-10-23" } },
      { status: "live", slug: "inducer-runs-no-heat", strand: "troubleshooting", needs: ["furnace-sequence"], title: "Furnace Inducer Runs, But No Heat", learn: "How the pressure switch proves the draft before the furnace is allowed to light.", video: { youtubeId: "Ne-j20VPSwQ", seconds: 315, uploaded: "2026-10-25" } },
      { status: "live", slug: "lights-then-shuts-off", strand: "troubleshooting", needs: ["furnace-sequence"], title: "Furnace Lights Then Shuts Off? Check This First", learn: "How a flame sensor proves the flame, and how it is measured and cleaned.", video: { youtubeId: "So30hEn7vK4", seconds: 271, uploaded: "2026-11-13" } },
      { status: "live", slug: "furnace-overheating", strand: "troubleshooting", needs: ["furnace-sequence", "airflow-static-pressure"], title: "Furnace Keeps Overheating", learn: "Heat in versus heat carried away, and why the high limit keeps opening.", video: { youtubeId: "eo2euH1oqFA", seconds: 304, uploaded: "2026-10-24" } },
      { status: "live", slug: "condenser-fan-not-spinning", strand: "troubleshooting", needs: ["capacitors-fail", "electric-motor"], title: "AC Condenser Fan Not Spinning? Test It in This Order", learn: "The safe test order: power, capacitor, free spin, then the windings.", video: { youtubeId: "yPNgo7NqL28", seconds: 332, uploaded: "2026-10-16" } },
      { status: "live", slug: "compressor-wont-start", strand: "troubleshooting", needs: ["contactors-relays", "capacitors-fail"], title: "Compressor Won't Start? 4 Faults That Look Identical", learn: "Four faults with the same symptom, and the meter readings that tell them apart.", video: { youtubeId: "FgOF34Wufk8", seconds: 481, uploaded: "2026-10-13" } },
      { status: "planned", slug: "locked-compressor", strand: "troubleshooting", needs: ["compressor-wont-start"], title: "Inside a Locked Compressor", learn: "What seizes inside a compressor, and how to prove it before you condemn it." },
      { status: "planned", slug: "coil-freezes", strand: "troubleshooting", needs: ["superheat-subcooling", "airflow-static-pressure"], title: "Why the Coil Freezes", learn: "The airflow and charge problems that turn an evaporator into a block of ice." },
      { status: "coming", slug: "low-charge-or-restriction", strand: "troubleshooting", needs: ["superheat-subcooling", "metering-devices"], title: "Low Charge or a Restriction?", learn: "Two faults that both read low pressure, and the numbers that tell them apart." },
      { status: "live", slug: "case-file-cracked-heat-exchanger", strand: "troubleshooting", needs: ["furnace-sequence", "venting-combustion"], title: "The Furnace Worked Fine. The Family Got Sick.", learn: "A carbon monoxide case: how a cracked heat exchanger is found, and why it matters.", video: { youtubeId: "C9-0NlgMxEc", seconds: 520, uploaded: "2026-11-15" } },
    ],
  },
  {
    id: "commercial-air",
    title: "Variable speed and commercial air",
    goal: "Work on motors that change speed and on the units that sit on commercial roofs.",
    lessons: [
      { status: "coming", slug: "ecm-motors", strand: "electrical", needs: ["electric-motor"], title: "ECM and Variable-Speed Motors", learn: "How a motor with its own electronics changes speed, and how to test one." },
      { status: "live", slug: "vfd-how-it-works", strand: "electrical", needs: ["electric-motor"], title: "How a VFD Works", learn: "How a variable frequency drive turns AC into DC and back to run a motor at any speed.", video: { youtubeId: "Y9wx5adCtJ0", seconds: 502, uploaded: "2026-11-04" } },
      { status: "planned", slug: "inverter-compressors", strand: "electrical", needs: ["vfd-how-it-works", "scroll-compressor"], title: "Inverter Compressors", learn: "How a variable-speed compressor ramps up and down to match the load." },
      { status: "live", slug: "vfd-troubleshooting", strand: "troubleshooting", needs: ["vfd-how-it-works"], title: "How to Troubleshoot a VFD", learn: "Work an overcurrent trip safely, in order: the fault, the supply, the DC bus, the motor.", video: { youtubeId: "LoLwe0lmQ7w", seconds: 548, uploaded: "2026-11-05" } },
      { status: "live", slug: "air-handler", strand: "equipment", needs: ["airflow-static-pressure"], title: "How an Air Handler Works", learn: "Follow the air through the dampers, filters, coil and fan of a commercial air handler.", video: { youtubeId: "QkdpsG5a8aM", seconds: 340, uploaded: "2026-10-13" } },
      { status: "live", slug: "inside-40-ton-rtu", strand: "equipment", needs: ["central-air-conditioner", "air-handler"], title: "Inside a 40-Ton Rooftop Unit", learn: "The air path, the three scroll compressors and the control panel of a big packaged unit.", video: { youtubeId: "QSSr7aX1WoQ", seconds: 368, uploaded: "2026-10-27" } },
      { status: "live", slug: "rtu-cooling-to-heating", strand: "equipment", needs: ["inside-40-ton-rtu"], title: "How Rooftop Units Switch From Cooling to Heating", learn: "Read the model number, and see how heating models change over from cooling.", video: { youtubeId: "IXqQjqtUOSg", seconds: 265, uploaded: "2026-10-27" } },
      { status: "coming", slug: "economizers", strand: "equipment", needs: ["inside-40-ton-rtu"], title: "Economizers: Free Cooling", learn: "How a rooftop unit uses cool outdoor air instead of its compressors." },
      { status: "planned", slug: "rooftop-wiring-schematic", strand: "electrical", needs: ["read-any-schematic", "inside-40-ton-rtu"], title: "Reading a Real Rooftop Unit Schematic", learn: "Walk a real rooftop unit drawing from incoming power to every load." },
      { status: "live", slug: "rtu-fails-at-3pm", strand: "troubleshooting", needs: ["inside-40-ton-rtu", "superheat-subcooling"], title: "Why This Rooftop Unit Only Fails at 3 PM", learn: "A real diagnosis with gauges, where the part the screen blamed was not the broken one.", video: { youtubeId: "bXiAiq_FYDo", seconds: 430, uploaded: "2026-10-31" } },
      { status: "planned", slug: "rooftop-units-big-store", strand: "equipment", needs: ["economizers"], title: "How Rooftop Units Heat and Cool a Big Store", learn: "A row of rooftop units working together over one big building." },
      { status: "planned", slug: "vrf", strand: "equipment", needs: ["mini-split", "inverter-compressors"], title: "How a VRF System Works", learn: "One outdoor unit feeding many indoor units, each at its own temperature." },
    ],
  },
  {
    id: "big-systems",
    title: "Big buildings and refrigeration plants",
    goal: "See how everything you have learned scales up to towers, arenas and data centers.",
    lessons: [
      { status: "live", slug: "reciprocating-compressor", strand: "equipment", needs: ["five-compressor-types"], title: "How a Reciprocating Compressor Works", learn: "Pistons, a crankshaft, and reed valves that open on pressure alone.", video: { youtubeId: "7qnhgoorF1w", seconds: 202, uploaded: "2026-11-21" } },
      { status: "live", slug: "screw-compressor", strand: "equipment", needs: ["five-compressor-types"], title: "How a Screw Compressor Works", learn: "Two meshing rotors trap a pocket of gas and shrink it along their length.", video: { youtubeId: "dpg_jVWY8Kc", seconds: 225, uploaded: "2026-11-20" } },
      { status: "coming", slug: "big-system-refrigerants", strand: "theory", needs: ["what-makes-a-refrigerant"], title: "Big-System Refrigerants: Chillers, CO2 and Ammonia", learn: "The refrigerants big plants use, and why each one fits its job." },
      { status: "live", slug: "centrifugal-pump", strand: "equipment", needs: ["electric-motor"], title: "How a Centrifugal Pump Works", learn: "The impeller, volute and seal that move water through the plant.", video: { youtubeId: "cuxT0amGsp8", seconds: 332, uploaded: "2026-10-10" } },
      { status: "live", slug: "water-vs-air-cooled-chiller", strand: "equipment", needs: ["refrigeration-cycle"], title: "Water-Cooled vs Air-Cooled Chillers", learn: "The two ways a chiller gets rid of its heat, side by side.", video: { youtubeId: "IPiCmiT0eio", seconds: 370, uploaded: "2026-10-11" } },
      { status: "live", slug: "chiller-evaporator", strand: "equipment", needs: ["water-vs-air-cooled-chiller"], title: "How a Chiller Evaporator Works", learn: "Building water in copper tubes, while refrigerant boils around them.", video: { youtubeId: "feTaPmkuoCQ", seconds: 240, uploaded: "2026-10-11" } },
      { status: "live", slug: "centrifugal-chiller", strand: "equipment", needs: ["chiller-evaporator", "five-compressor-types"], title: "How a Centrifugal Chiller Works", learn: "Inside the two-stage compressor, the impellers, the condenser and the evaporator.", video: { youtubeId: "mhHCu9nA2AI", seconds: 383, uploaded: "2026-10-10" } },
      { status: "live", slug: "cooling-tower", strand: "equipment", needs: ["water-vs-air-cooled-chiller", "sensible-latent-heat"], title: "How Cooling Towers Work", learn: "How evaporation pulls the heat out of the condenser water.", video: { youtubeId: "Qj5-9uaBrqY", seconds: 313, uploaded: "2026-10-10" } },
      { status: "live", slug: "chiller-plant-room", strand: "equipment", needs: ["centrifugal-chiller", "cooling-tower", "centrifugal-pump"], title: "Inside a Chiller Plant Room", learn: "The three loops in a plant room, and the job each one does.", video: { youtubeId: "c45LYX1HjEk", seconds: 542, uploaded: "2026-11-22" } },
      { status: "live", slug: "complete-chiller-plant", strand: "equipment", needs: ["chiller-plant-room"], title: "How a Complete Chiller Plant Works", learn: "Follow one building's heat from the room, through the chiller, and out the cooling tower.", video: { youtubeId: "V8K58Oi1Er4", seconds: 799, uploaded: "2026-10-15" } },
      { status: "live", slug: "commercial-boiler", strand: "equipment", needs: ["boiler-unit"], title: "How a Commercial Boiler Works", learn: "Inside a firetube boiler, and the difference between condensing and non-condensing.", video: { youtubeId: "ov-Q8r0jb4Q", seconds: 434, uploaded: "2026-10-13" } },
      { status: "live", slug: "building-automation", strand: "electrical", needs: ["complete-chiller-plant", "24-volt-control-circuit"], title: "Building Automation Systems Explained", learn: "One control loop built on a real pipe, and the words controls techs use every day.", video: { youtubeId: "3y7XY5uEHBQ", seconds: 605, uploaded: "2026-11-25" } },
      { status: "live", slug: "commercial-building", strand: "equipment", needs: ["complete-chiller-plant", "air-handler", "building-automation"], title: "How a Commercial Building's HVAC Works", learn: "Every system in an office building, from the roof to the basement.", video: { youtubeId: "ez4alLATzaM", seconds: 757, uploaded: "2026-12-05" } },
      { status: "live", slug: "supermarket-refrigeration", strand: "equipment", needs: ["five-compressor-types", "superheat-subcooling"], title: "How Supermarket Refrigeration Works", learn: "One rack of compressors keeping every case in a store cold.", video: { youtubeId: "VIeNoaLjdAQ", seconds: 358, uploaded: "2026-12-01" } },
      { status: "live", slug: "ice-rink", strand: "equipment", needs: ["supermarket-refrigeration", "centrifugal-pump"], title: "How an Ice Rink Works", learn: "The refrigeration plant under the ice, from the floor pipes to the machine room.", video: { youtubeId: "KoFcdmSQn2I", seconds: 669, uploaded: "2026-12-01" } },
      { status: "planned", slug: "cold-storage-ammonia", strand: "equipment", needs: ["big-system-refrigerants", "ice-rink"], title: "How a Cold Storage Warehouse Works", learn: "Ammonia refrigeration built from the ground up, in a frozen-food warehouse." },
      { status: "planned", slug: "nyc-steam", strand: "equipment", needs: ["commercial-boiler"], title: "How New York City's Steam System Works", learn: "One steam plant heating a city's buildings through pipes under the streets." },
      { status: "planned", slug: "district-cooling", strand: "equipment", needs: ["complete-chiller-plant"], title: "How District Cooling Works", learn: "One plant that cools a whole city block through pipes under the street." },
      { status: "live", slug: "data-center", strand: "equipment", needs: ["complete-chiller-plant"], title: "How a Data Center Works", learn: "Power and cooling for a building that can never go down, from the substation to the rack.", video: { youtubeId: "g2vgdMQf5pQ", seconds: 930, uploaded: "2026-11-23" } },
      { status: "live", slug: "ai-data-center-cooling", strand: "equipment", needs: ["data-center"], title: "How AI Data Centers Are Cooled", learn: "Liquid cooling for AI servers, built from the ground up.", video: { youtubeId: "07bG1S_5U9g", seconds: 357, uploaded: "2026-12-06" } },
    ],
  },
];

/** The business channel's lessons, for /resources/library (not the School). */
export const BUSINESS_LESSONS: readonly VideoLesson[] = [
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
