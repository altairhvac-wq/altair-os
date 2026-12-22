/**
 * The person whose air conditioning is out: what they say when they call, and what a good technician tells them
 * afterward. Like the furnace's (customer.ts), the complaint never names the part: it comes from what somebody at the
 * house would see and hear on that kind of failure. Text only until the owner approves the unit (no recorded voices).
 *
 * Pure module.
 */
import type { AcDiagnosis, AcFault } from "@/shared/lib/hvac-lab/ac/faults";
import { acCallNumber, acDayOf } from "@/shared/lib/hvac-lab/ac/faults";
import type { Caller, Told } from "@/shared/lib/hvac-lab/kit";

/** What someone at the house noticed, sorted by what the unit actually does on that failure. */
export type AcSymptom = "deadOutside" | "dark" | "trips" | "hums" | "fanStill" | "compOff" | "weak" | "frozen" | "lowAir" | "wontStop";

export const AC_SYMPTOM: Readonly<Record<AcDiagnosis, AcSymptom>> = {
  breaker: "deadOutside", disconnectFuse: "deadOutside", compressorWire: "compOff",
  thermostat: "deadOutside", yWire: "deadOutside", yShort: "dark",
  floatSwitch: "deadOutside", lowPressureSwitch: "deadOutside", highPressureSwitch: "deadOutside",
  contactorCoil: "deadOutside", contactorContacts: "hums", contactorWelded: "wontStop",
  hermCapacitor: "hums", fanCapacitor: "fanStill", capacitorBoth: "hums",
  compressorOverload: "compOff", startWinding: "hums", compressorGrounded: "trips", compressorLocked: "hums",
  fanSeized: "fanStill", fanWinding: "fanStill", fanWire: "fanStill",
  dirtyCondenser: "weak", lowCharge: "weak", overcharge: "weak", txvStuck: "weak", drier: "weak", txvOverfeed: "weak",
  dirtyFilter: "lowAir", blowerMotor: "frozen",
};

/** Different people say the same thing differently. Every way here is true of every fault with that symptom. */
export const AC_SAYS: Readonly<Record<AcSymptom, readonly string[]>> = {
  deadOutside: ["The fan inside is blowing, but it's warm air. The unit outside isn't doing anything.", "It's blowing, but it's not cold, and it's quiet outside."],
  dark: ["The thermostat screen went blank and nothing runs at all.", "Nothing works, inside or out, and the thermostat is dead."],
  trips: ["The breaker for the air conditioner keeps tripping.", "Every time I reset the breaker, it trips again."],
  hums: ["The unit outside hums for a bit, then clicks off. No cold air.", "Outside it just buzzes and stops. It's warm in here."],
  fanStill: ["The unit outside runs, but the fan on top isn't spinning.", "Outside is loud but the big fan isn't turning, and it's getting warm."],
  compOff: ["The fan outside is spinning, but it's blowing warm inside.", "Outside the fan runs, but nothing's getting cold."],
  weak: ["It runs all day and the house won't cool down.", "It's running, but it just won't get cool in here."],
  frozen: ["There's ice on the pipes outside, and hardly any air comes out.", "The copper line outside is frozen solid."],
  lowAir: ["There's barely any air coming out of the vents, and it's not cold.", "The air from the vents is weak, and the house is warm."],
  wontStop: ["The unit outside won't shut off, even with the thermostat off.", "I turned the thermostat off and it's still running outside."],
};

/** Which way this caller puts it: fixed per call, so a class can talk about the same call. */
export function acComplaint(fault: AcFault): string {
  const all = AC_SAYS[AC_SYMPTOM[fault.answer]];
  return all[[...fault.id].reduce((h, ch) => h + ch.charCodeAt(0), 0) % all.length];
}

const NAMES = ["Carla", "Mike", "Denise", "Raj", "Theresa", "Luis", "Megan", "Gary", "Nadia", "Frank", "Sofia", "Brent", "Joy"] as const;

/** When the call came in and how the person opens, for a house that's too warm. */
const HOT: readonly { readonly time: string; readonly open: (inside: number, set: number) => string }[] = [
  { time: "7:40 AM", open: (t, s) => `We woke up and it's already ${t} in here. The thermostat's set to ${s}.` },
  { time: "9:10 AM", open: (t, s) => `Hi, our air conditioning isn't working. It's ${t} in the house and the thermostat is on ${s}.` },
  { time: "11:20 AM", open: (t, s) => `No AC. ${t} inside, set to ${s}.` },
  { time: "1:45 PM", open: (t, s) => `Hi, the AC can't keep up at all. It's ${t} in here and I've got it on ${s}.` },
  { time: "3:30 PM", open: (t, s) => `It's ${t} in the house and climbing. The thermostat is set to ${s}.` },
  { time: "4:30 PM", open: (t, s) => `We just got home and it's hot in here. The thermostat reads ${t}, and it's set to ${s}.` },
  { time: "6:15 PM", open: (t, s) => `Sorry to call so late in the day. The house keeps getting hotter. It's ${t} now, set to ${s}.` },
  { time: "8:40 PM", open: (t, s) => `I know it's after hours. It's ${t} in here and the kids can't sleep. The thermostat's at ${s}.` },
];
/** And for a house that's too cold: the unit that won't shut off. */
const COLD: readonly { readonly time: string; readonly open: (inside: number) => string }[] = [
  { time: "8:15 AM", open: (t) => `This is a strange one. It's ${t} in the house and the air conditioner just keeps going.` },
  { time: "2:20 PM", open: (t) => `Our AC won't stop. It's down to ${t} in here.` },
  { time: "7:05 PM", open: (t) => `Hi, the air conditioner has been running all day. It's ${t} inside, and we're wearing sweaters.` },
];

const PLACES = [
  "Two-story house, condenser in the side yard, furnace and coil in the basement",
  "Ranch house, condenser out back, furnace and coil in the hall closet",
  "Townhouse, condenser on a pad by the patio, furnace and coil in the garage",
  "Single-family home, condenser behind the garage, furnace and coil in the utility room",
  "Split-level house, condenser by the back deck, furnace and coil in the basement",
  "Small bungalow, condenser along the fence, furnace and coil in a closet off the kitchen",
] as const;

const HOME = [
  "We've got a newborn, so the sooner the better.",
  "It was working fine yesterday.",
  "My dad is staying with us and this heat is hard on him.",
  "Can you come out today?",
  "We've got a fan going in every room.",
  "Nobody has touched it that I know of.",
  "I'm working from home today, so come any time.",
  "It's supposed to hit 95 today.",
  "The dog is lying on the kitchen tile trying to stay cool.",
] as const;
const COLD_HOME = ["I'm worried about the electric bill.", "Nobody has touched it that I know of.", "Can you come out today?"] as const;

/** The same call always comes from the same person; who, when, the house and the temperatures change from call to call. */
export function acCallerFor(fault: AcFault): Caller {
  const n = acCallNumber(fault.id);
  const place = PLACES[(n * 5) % PLACES.length];
  if (AC_SYMPTOM[fault.answer] === "wontStop") {
    const o = COLD[n % COLD.length];
    return {
      name: NAMES[n % NAMES.length],
      dispatch: `Dispatch, ${o.time}: AC won't shut off. ${place}.`,
      lines: [o.open(acDayOf(fault).returnF), acComplaint(fault), COLD_HOME[(n * 7) % COLD_HOME.length]],
    };
  }
  const o = HOT[(n * 3) % HOT.length];
  const day = acDayOf(fault);
  // The house is the call's own return air; the dispatcher notes the weather.
  const inside = day.returnF;
  const set = 70 + (n % 5);
  const extra = n % 4 === 0 ? null : HOME[(n * 7) % HOME.length];
  return {
    name: NAMES[n % NAMES.length],
    dispatch: `Dispatch, ${o.time}: no cooling, ${day.outdoorF}\u00b0F outside. ${place}.`,
    lines: [o.open(inside, set), acComplaint(fault), ...(extra ? [extra] : [])],
  };
}

/** One way to explain each repair: what was wrong, what was done, what comes next. No shop talk. */
export const AC_SAY: Readonly<Record<string, string>> = {
  "ac-breaker": "The breaker for your air conditioner had tripped, so the outside unit had no power. Before I reset it, I checked that the compressor wasn't shorted. It's running and cooling now. If that breaker trips again, leave it off and call us.",
  "ac-fuse": "One of the fuses in the shutoff box next to your outside unit had blown, so it was only getting half its power. I replaced both fuses, checked why it blew, and ran it until the air was cold.",
  "ac-comp-wire": "A wire on the main motor outside had come loose and burned off, so that motor wasn't getting power. I put on a new connector, checked the other wires, and it's cooling.",
  "ac-stat": "Your air conditioner is fine. The thermostat stopped telling it to turn on. I replaced the thermostat and tested it, and the outside unit started right up.",
  "ac-y-wire": "The thin wire that tells the outside unit to turn on was broken somewhere between the house and the unit. I ran a new wire and tested it. It's cooling now.",
  "ac-y-short": "The thin wire to your outside unit had rubbed through on the metal cabinet. Every time it called for cooling it shorted and blew a small fuse, which shut everything off. I repaired and protected the wire, replaced the fuse, and tested it.",
  "ac-float": "Your drain line was clogged, so water backed up in the pan under the coil, and a safety switch turned the AC off before it could overflow. That switch did its job. I cleared the drain and tested it. Having the drain flushed once a year keeps this from coming back.",
  "ac-lps": "A safety switch that watches the refrigerant pressure failed, so it kept the outside unit from starting. I checked that the pressure itself is fine, replaced the switch, and ran it to make sure it's cooling.",
  "ac-hps": "A safety switch that watches for pressure getting too high failed, so it kept the outside unit off. With the unit off the pressure couldn't be high, so the switch itself was bad. I replaced it and ran it.",
  "ac-coil": "The switch that turns your outside unit on and off burned out inside, so it couldn't turn on. I replaced it and tested it a few times.",
  "ac-contacts": "The switch that turns your outside unit on had worn contacts, so the motor wasn't getting full power and kept stalling. I replaced the switch. The motor checked out fine, and it's running strong now.",
  "ac-welded": "The switch that turns your outside unit on and off was stuck closed, so it ran no matter what the thermostat said. I replaced it, and now it shuts off when the thermostat does. Your electric bill should come back down.",
  "ac-cap-herm": "The part that gives the main motor its kick to start had gotten weak, so the motor would hum and then shut off. I replaced it. The motor tested fine, and it starts right up now.",
  "ac-cap-fan": "The part that helps the outside fan start had failed, so the fan couldn't get going. I replaced it and watched the fan start several times.",
  "ac-cap-both": "The part that helps both motors outside start had failed completely. You could even see it was swollen. I replaced it, both motors start now, and it's cooling.",
  "ac-comp-hot": "The main motor outside got too hot and shut itself off to protect itself. I let it cool down so it could reset, checked everything that feeds it, and ran it while I watched the temperatures. If it shuts off like that again, call us so we can dig deeper.",
  "ac-start-winding": "The main motor outside, the compressor, has failed inside. That's the most expensive part of the system, so I'll put together the options for you: replacing the compressor or replacing the outdoor unit.",
  "ac-comp-ground": "The main motor outside, the compressor, has shorted inside, and that's what kept tripping your breaker. It's not safe to keep resetting it. I'll put together the options for you: replacing the compressor or the outdoor unit.",
  "ac-comp-locked": "The main motor outside, the compressor, is seized and can't turn over. I tested the parts around it and they're good, so it's the motor itself. I shut the unit off so it won't keep straining, and I'll put together your options: a new compressor or a new outdoor unit.",
  "ac-fan-seized": "The fan motor on top of your outside unit seized up, so the heat couldn't get out and the unit kept shutting off. I replaced the motor and watched it run.",
  "ac-fan-winding": "The fan motor on top of your outside unit burned out inside. I replaced it, and the unit is cooling again.",
  "ac-fan-wire": "A wire to the outside fan had burned off, so the fan wasn't getting power. The motor is fine. I put on a new connector and tested it.",
  "ac-dirty-coil": "The coil on your outside unit was packed with dirt and cottonwood, so it couldn't get rid of the heat. I washed it out. Hosing it off gently every spring helps a lot.",
  "ac-low-charge": "Your system was low on refrigerant, which means it has a leak somewhere. I found the leak, fixed it, and charged the system to the right amount, then checked the temperatures.",
  "ac-overcharge": "Your system had too much refrigerant in it, which makes it work harder and cool worse. I took out the extra and set it to the right amount.",
  "ac-txv": "A valve that meters refrigerant into the coil inside had stuck nearly closed, so the coil was starving. I replaced the valve and checked the temperatures.",
  "ac-drier": "A small filter in the refrigerant line was clogged, which choked the flow. I replaced it and checked that the system is cooling right.",
  "ac-txv-bulb": "A sensor on the valve that controls your refrigerant had come loose, so it was letting too much through. I strapped it back down, insulated it, and checked the temperatures.",
  "ac-filter": "Your air filter was packed with dust, so very little air could get through. I replaced it. Changing it every one to three months will keep this from coming back.",
  "ac-blower": "The big fan inside that moves air through your house had failed, so the coil froze solid. I replaced the motor, let the ice melt, and then made sure it's cooling and the airflow is right.",
};

/** Words that would count as naming the problem, however the technician puts it. */
const NAMED: Readonly<Record<AcDiagnosis, RegExp>> = {
  breaker: /breaker/, disconnectFuse: /fuse|disconnect|shutoff/, compressorWire: /wire|connect/,
  thermostat: /thermostat|t-?stat/, yWire: /wire|cable/, yShort: /wire|cable|short|fuse/,
  floatSwitch: /drain|float|clog|water|pan/, lowPressureSwitch: /pressure|safety|switch/, highPressureSwitch: /pressure|safety|switch/,
  contactorCoil: /contactor|switch|relay/, contactorContacts: /contactor|switch|contacts/, contactorWelded: /contactor|switch|stuck|welded/,
  hermCapacitor: /capacitor|cap\b|start/, fanCapacitor: /capacitor|cap\b|start/, capacitorBoth: /capacitor|cap\b|swollen|bulg/,
  compressorOverload: /overload|overheat|hot|compressor/, startWinding: /compressor|motor|winding/, compressorGrounded: /compressor|ground|short/, compressorLocked: /compressor|seized|locked|stuck/,
  fanSeized: /fan|motor|bearing|seized/, fanWinding: /fan|motor/, fanWire: /wire|connect/,
  dirtyCondenser: /coil|dirt|clean|wash/, lowCharge: /refrigerant|freon|leak|charge|low/, overcharge: /refrigerant|freon|charge|too much|over/,
  txvStuck: /valve|txv|metering/, drier: /filter|drier|dryer|clog|restrict/, txvOverfeed: /valve|bulb|sensor|txv/,
  dirtyFilter: /filter/, blowerMotor: /blower|fan|motor/,
};
const DID = /replac|clean|wash|fix|repair|reconnect|reset|tighten|install|clear|flush|correct|adjust|charg|recover|took out|strapp|insulat|swapp?ed|reattach|shut (it|the unit) (off|down)|put (it|in|a|on)|new |pulled|removed|added|changed|put (it|in|back)/;
const NEXT = /test|ran |run |check|watch|call (me|us)|every|year|month|spring|keep|cool|cold|working|good to go|all set|recommend|should|option|quote/;
const SHOP = /\b(superheat|sub-?cool\w*|psig|psi|micro ?farads?|µf|mfd|ohms?|volts?|vac|contactor|txv|metering device|suction|liquid line|high side|low side|saturat\w*|lra|rla|herm|run cap(acitor)?|pressure switch|float switch|delta t|windings?|overload|y wire|24 ?v)\b/gi;

/** A quick look at what the technician wrote. It points things out; it doesn't grade. */
export function acReadBack(words: string, answer: AcDiagnosis): Told {
  const t = words.toLowerCase();
  return { named: NAMED[answer].test(t), did: DID.test(t), next: NEXT.test(t), shop: [...new Set((words.match(SHOP) ?? []).map((w) => w.toLowerCase()))] };
}

export const AC_THANKS_ASK = "Oh, that's cold air! Thank you. What was wrong with it?";
export const AC_THANKS_DONE = "Thanks for explaining it. It's so good to have it cool in here again.";
