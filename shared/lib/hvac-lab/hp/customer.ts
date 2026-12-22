/**
 * The person whose heat pump is acting up: what they say when they call, and what a good technician tells them
 * afterward. The complaint never names the part: it is what somebody at the house would notice on that kind of
 * failure, on that day. Text only until the owner approves the unit.
 *
 * Pure module.
 */
import { type HpDiagnosis, type HpFault, hpCallNumber } from "@/shared/lib/hvac-lab/hp/faults";
import type { Caller, Told } from "@/shared/lib/hvac-lab/kit";

export type HpSymptom = "dark" | "billHigh" | "behind" | "coldAir" | "warmInCool" | "weakHeat" | "iced" | "fanStill" | "stripsWeak" | "hums" | "shutsOff" | "noAir" | "steams";

export const HP_SYMPTOM: Readonly<Record<HpDiagnosis, HpSymptom>> = {
  breaker: "billHigh", ahBreaker: "dark", rShort: "dark",
  yWire: "billHigh", wWire: "behind", thermostatB: "coldAir", emergencyHeat: "billHigh", oWire: "warmInCool",
  rvCoil: "warmInCool", rvStuck: "coldAir", rvLeaking: "weakHeat",
  sensorOpen: "iced", boardRvRelay: "iced", fanRelay: "fanStill", sensorShorted: "steams",
  element: "stripsWeak", limit: "stripsWeak", fusibleLink: "stripsWeak", stage2Relay: "stripsWeak", stripWire: "stripsWeak",
  hermCapacitor: "hums", contactorContacts: "hums", fanCapacitor: "fanStill", compressorLocked: "hums",
  lowCharge: "weakHeat", piston: "weakHeat", overcharge: "weakHeat",
  dirtyFilter: "shutsOff", blowerMotor: "noAir", outdoorCoilBlocked: "weakHeat",
};

/** Different people say the same thing differently. Every way here is true of every fault with that symptom. */
export const HP_SAYS: Readonly<Record<HpSymptom, readonly string[]>> = {
  dark: ["The thermostat screen is blank and nothing runs at all.", "Nothing works. The thermostat is dead and no air comes out."],
  billHigh: ["The house is warm enough, but the unit outside never seems to run, and our electric bill doubled.", "We have heat, but it's quiet outside, and the power bill just came in huge."],
  behind: ["It runs and runs, but on these cold days it can't keep the house warm.", "It never shuts off when it's this cold out, and the house keeps falling behind."],
  coldAir: ["It's set to heat, but cold air is blowing out of the vents.", "The thermostat says heat and the air coming out is cold."],
  warmInCool: ["It's on cool, but warm air is coming out of the vents.", "The AC is blowing warm air. It's set to cool."],
  weakHeat: ["It runs, but the air from the vents is only lukewarm.", "The heat feels weak. The air is barely warm."],
  iced: ["The unit outside is covered in ice, and the heat is weak.", "The outside unit is frozen solid."],
  fanStill: ["The fan on top of the unit outside isn't spinning, and the heat is weak.", "The outside unit runs, but its fan doesn't turn."],
  stripsWeak: ["On these really cold days it can't keep up, even when the backup heat comes on.", "When it gets this cold, the house falls behind even on backup heat."],
  hums: ["The unit outside hums for a bit, then clicks off. The air inside is cool.", "Outside it just buzzes and stops."],
  shutsOff: ["It heats for a while, then the unit outside shuts off. Later it starts up again.", "The outside unit keeps shutting itself off, then coming back on."],
  noAir: ["Hardly any air comes out of the vents, and the outside unit keeps shutting off.", "There's barely any air at the vents, and it smells hot near the furnace closet."],
  steams: ["Every so often it blows cool air for a few minutes, and the unit outside steams. It's not even cold out.", "It keeps going into that steaming thing outside, even on a mild day, and blows cool air while it does."],
};

export function hpComplaint(fault: HpFault): string {
  const all = HP_SAYS[HP_SYMPTOM[fault.answer]];
  return all[[...fault.id].reduce((h, ch) => h + ch.charCodeAt(0), 0) % all.length];
}

const NAMES = ["Ellen", "Darnell", "Sue", "Tomas", "Wendy", "Craig", "Leah", "Ahmed", "Patty", "Roger", "Kim", "Dev", "Hank"] as const;
const WINTER_OPEN: readonly { readonly time: string; readonly open: (inside: number, set: number, outside: number) => string }[] = [
  { time: "6:45 AM", open: (t, s, o) => `It's ${o} outside this morning and ${t} in the house. The thermostat's on ${s}.` },
  { time: "8:20 AM", open: (t, s) => `Hi, something's off with our heat pump. It's ${t} in here, set to ${s}.` },
  { time: "10:50 AM", open: (t, s) => `Heat pump problem. ${t} inside, thermostat on ${s}.` },
  { time: "1:30 PM", open: (t, s, o) => `Hi. With it ${o} out, our heat pump is acting strange. ${t} in the house, set to ${s}.` },
  { time: "4:10 PM", open: (t, s) => `We just got home. It reads ${t} in here, and the thermostat is set to ${s}.` },
  { time: "7:30 PM", open: (t, s) => `Sorry for the late call. The house is at ${t} and the thermostat says ${s}.` },
];
const SUMMER_OPEN: readonly { readonly time: string; readonly open: (inside: number, set: number) => string }[] = [
  { time: "11:40 AM", open: (t, s) => `Our air conditioning isn't right. It's ${t} in here and set to ${s}.` },
  { time: "3:15 PM", open: (t, s) => `It's ${t} in the house and climbing. The thermostat's on ${s}.` },
  { time: "6:05 PM", open: (t, s) => `We just got home and it's ${t} in here. The thermostat is set to ${s}.` },
];
const PLACES = [
  "Ranch house, heat pump out back, air handler in the hall closet",
  "Two-story house, heat pump in the side yard, air handler in the attic",
  "Townhouse, heat pump on the patio pad, air handler in a closet",
  "Single-family home, heat pump behind the garage, air handler in the basement",
] as const;
const WINTER_EXTRA = ["It worked fine last week.", "Can you come out today?", "We've got space heaters going.", "Nobody has touched it that I know of.", "I'm home all day."] as const;
const SUMMER_EXTRA = ["It worked fine yesterday.", "Can you come out today?", "We've got fans going in every room."] as const;

export function hpCallerFor(fault: HpFault): Caller {
  const n = hpCallNumber(fault.id);
  const place = PLACES[(n * 5) % PLACES.length];
  const { day } = fault;
  if (day.mode === "cool") {
    const o = SUMMER_OPEN[n % SUMMER_OPEN.length];
    const extra = n % 3 === 0 ? null : SUMMER_EXTRA[n % SUMMER_EXTRA.length];
    return { name: NAMES[n % NAMES.length], dispatch: `Dispatch, ${o.time}: heat pump not cooling. ${place}.`, lines: [o.open(day.insideF, day.setF), hpComplaint(fault), ...(extra ? [extra] : [])] };
  }
  const o = WINTER_OPEN[(n * 3) % WINTER_OPEN.length];
  const extra = n % 4 === 0 ? null : WINTER_EXTRA[(n * 7) % WINTER_EXTRA.length];
  return { name: NAMES[n % NAMES.length], dispatch: `Dispatch, ${o.time}: heat pump problem. ${place}.`, lines: [o.open(day.insideF, day.setF, day.outdoorF), hpComplaint(fault), ...(extra ? [extra] : [])] };
}

/** One way to explain each repair: what was wrong, what was done, what comes next. No shop talk. */
export const HP_SAY: Readonly<Record<string, string>> = {
  "hp-breaker": "The breaker for your outside unit had tripped, so the backup electric heat was doing all the work. That's why the bill jumped. I checked that the outside unit is safe, reset the breaker, and it's heating on its own again. If that breaker trips again, call us.",
  "hp-ah-breaker": "The breaker for your indoor unit had tripped, and that unit powers the whole system, thermostat included. I found why it tripped, reset it, and tested heat and backup heat.",
  "hp-r-short": "The thin thermostat wire had rubbed through on the outside unit's metal cabinet, which blew a small fuse and shut everything down. I repaired and protected the wire, replaced the fuse, and tested it.",
  "hp-y-wire": "The thin wire that tells the outside unit to run was broken, so only the backup electric heat was heating the house. I ran a new wire and tested it. Your bill should come back down.",
  "hp-w-wire": "The wire for your backup heat was broken, so on the coldest days the system had no help. I repaired it and tested the backup heat.",
  "hp-stat-b": "Your thermostat was set up for a different brand of heat pump, so it told the system to cool when you asked for heat. I changed the setting and tested both heating and cooling.",
  "hp-em-heat": "Nothing was broken. The thermostat was on emergency heat, which runs only the electric backup heat and costs a lot more. I set it back to regular heat. Only use emergency heat if the outside unit stops working.",
  "hp-o-wire": "The thin wire that switches your heat pump into cooling was broken, so it kept heating. I ran a new wire and tested cooling.",
  "hp-rv-coil": "The part that switches your heat pump from heating to cooling had a burned-out coil. I replaced the coil and tested both modes.",
  "hp-rv-stuck": "The valve that switches your heat pump between heating and cooling was stuck in cooling, so it blew cold air in heat. I got it moving again and tested it several times. If it sticks again, the valve needs replacing.",
  "hp-rv-leak": "The valve that switches your heat pump between heating and cooling was leaking inside, so the system couldn't build heat. It has to be replaced, and I'll put together the price for you.",
  "hp-sensor-open": "In winter the outside coil builds ice, and the unit melts it off every so often. The sensor that tells it when to do that failed, so the ice just kept building. I replaced the sensor, melted the ice, and tested it.",
  "hp-board-rv": "The control board that melts the ice off your outside unit failed, so the ice kept building up. I replaced the board, melted the ice, and tested it.",
  "hp-fan-relay": "The control board outside stopped turning on the fan, so the unit couldn't pull heat from the air. I replaced the board and watched it run.",
  "hp-sensor-short": "A sensor on your outside unit failed, so it kept running its ice-melting cycle even on mild days. That's the steam and the cool air you noticed. I replaced the sensor and tested it.",
  "hp-element": "One of the electric backup heaters inside had burned out. I replaced it and tested the backup heat.",
  "hp-limit": "A safety switch on the backup heat had failed, so that heater couldn't come on. I checked the airflow, replaced the switch, and tested it.",
  "hp-link": "A safety link on the backup heat had melted open, which means it got too hot at some point. I found the reason, replaced the link, and tested the backup heat.",
  "hp-stage2": "The switch that turns on the second backup heater had failed, so only half the backup heat worked. I replaced it and tested both heaters.",
  "hp-strip-wire": "A wire to one of the backup heaters had burned off its connection. I replaced the wire and connector and tested the backup heat.",
  "hp-cap-herm": "The part that gives the main motor outside its kick to start had gotten weak, so it would hum and shut off. I replaced it and watched it start several times.",
  "hp-contacts": "The switch that turns your outside unit on had worn contacts, so the motor wasn't getting full power. I replaced the switch and tested it through a full heating cycle.",
  "hp-cap-fan": "The part that helps the outside fan start had failed, so the fan couldn't get going. I replaced it and watched the fan start several times.",
  "hp-comp-locked": "The main motor outside, the compressor, is seized. I tested the parts around it and they're good, so it's the motor itself. I shut it off so it won't keep straining, and I'll put together your options.",
  "hp-low-charge": "Your system was low on refrigerant, which means there's a leak. I found and fixed the leak, charged it to the right amount, and checked the temperatures.",
  "hp-piston": "A small part that meters the refrigerant into the outside coil was clogged, so it couldn't heat well. I cleaned it, replaced the filter in that line, and recharged the system.",
  "hp-overcharge": "Your system had too much refrigerant, which makes it work harder and heat worse. I took out the extra and set it to the right amount.",
  "hp-filter": "Your air filter was packed with dust. In heating, that makes the pressure climb until a safety switch shuts the outside unit off. I replaced the filter. Changing it every one to three months keeps this from coming back.",
  "hp-blower": "The fan inside that moves air through your house had failed, so the system overheated and shut itself off. I replaced the motor and checked the airflow.",
  "hp-coil-blocked": "The coil on your outside unit was packed with leaves, and a downspout was dripping water onto it that froze. I cleaned the coil and redirected the downspout, and it's heating well again.",
};

const NAMED: Readonly<Record<HpDiagnosis, RegExp>> = {
  breaker: /breaker/, ahBreaker: /breaker/, rShort: /wire|fuse|short/,
  yWire: /wire/, wWire: /wire|backup/, thermostatB: /thermostat|setting|set up/, emergencyHeat: /emergency/, oWire: /wire/,
  rvCoil: /coil|valve|switch/, rvStuck: /valve|stuck/, rvLeaking: /valve|leak/,
  sensorOpen: /sensor/, boardRvRelay: /board/, fanRelay: /board|fan/, sensorShorted: /sensor/,
  element: /heater|element|strip/, limit: /switch|limit|safety/, fusibleLink: /link|safety/, stage2Relay: /switch|relay/, stripWire: /wire/,
  hermCapacitor: /capacitor|part|start/, contactorContacts: /switch|contactor|contacts/, fanCapacitor: /capacitor|part|start/, compressorLocked: /compressor|motor|seized/,
  lowCharge: /refrigerant|leak|charge/, piston: /meter|clog|piston|part/, overcharge: /refrigerant|too much|charge/,
  dirtyFilter: /filter/, blowerMotor: /fan|motor|blower/, outdoorCoilBlocked: /coil|leaves|downspout/,
};
const DID = /replac|clean|fix|repair|reconnect|reset|install|clear|correct|adjust|charg|took out|redirect|changed|set it|ran a new|got it moving|melted|shut (it|the unit) (off|down)|put (it|in|a|on)|new |pulled|removed|recover|added|swapp|tighten|put (it|in|back)/;
const NEXT = /test|ran |run |check|watch|call (me|us)|every|year|month|keep|heat|cool|working|bill|should|option|price|only use/;
const SHOP = /\b(superheat|sub-?cool\w*|psig|psi|micro ?farads?|µf|mfd|ohms?|volts?|contactor|reversing valve|solenoid|defrost board|dft|thermistor|piston|txv|accumulator|w2|o\/b|b terminal|o terminal|sequencer|lockout|heat strips?|aux)\b/gi;

export function hpReadBack(words: string, answer: HpDiagnosis): Told {
  const t = words.toLowerCase();
  return { named: NAMED[answer].test(t), did: DID.test(t), next: NEXT.test(t), shop: [...new Set((words.match(SHOP) ?? []).map((w) => w.toLowerCase()))] };
}

export const HP_THANKS_ASK = "Oh, that feels better already. Thank you! What was wrong with it?";
export const HP_THANKS_DONE = "Thanks for explaining it. That makes sense.";
