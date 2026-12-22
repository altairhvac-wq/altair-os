/**
 * The person whose gas pack is acting up: what they say when they call, and what a good technician tells them
 * afterward. The complaint never names the part: it is what somebody in the house would notice on that failure, on
 * that day (the gas pack checker holds each one against what the unit shows when the tech arrives). Text only until
 * the owner approves the unit.
 *
 * Pure module.
 */
import { type GpDiagnosis, type GpFault, gpCallNumber } from "@/shared/lib/hvac-lab/gp/faults";
import type { Caller, Told } from "@/shared/lib/hvac-lab/kit";

export type GpSymptom =
  | "dark" | "silentHeat" | "noStartHeat" | "triesThenQuits" | "runsNoHeat" | "coldAirNonstop" | "noAirHeat" | "heatsThenQuits"
  | "blowsNotCold" | "coolsWithBuzz" | "coolsThenWarm" | "barelyCool" | "cantKeepUp" | "littleAirAtVents";

export const GP_SYMPTOM: Readonly<Record<GpDiagnosis, GpSymptom>> = {
  breaker: "dark", disconnectOff: "dark", transformer: "dark", rGrounded: "dark",
  rWire: "silentHeat", wWire: "silentHeat", yWire: "blowsNotCold",
  inducerMotor: "noStartHeat", inducerRelay: "noStartHeat", pressureSwitchStuckClosed: "noStartHeat",
  hoseOff: "runsNoHeat", flueBlocked: "runsNoHeat",
  igniter: "triesThenQuits", valveCoil: "triesThenQuits", gasOff: "triesThenQuits", lowGas: "triesThenQuits", flameSensor: "triesThenQuits",
  primaryLimit: "coldAirNonstop", rollout: "coldAirNonstop",
  contactorCoil: "blowsNotCold", capacitor: "blowsNotCold", compressorLocked: "blowsNotCold",
  contacts: "coolsWithBuzz", condFan: "coolsThenWarm", dirtyOutdoorCoil: "coolsThenWarm",
  lowCharge: "barelyCool", txv: "barelyCool", overcharge: "cantKeepUp",
  blowerMotor: "noAirHeat", dirtyFilter: "heatsThenQuits", ductOff: "littleAirAtVents",
};

/** Different people say the same thing differently. Every way here is true of every fault with that symptom. */
export const GP_SAYS: Readonly<Record<GpSymptom, readonly string[]>> = {
  dark: ["Nothing works at all. The thermostat calls and the unit outside is completely silent.", "The whole system is dead. No sound outside, nothing from the vents."],
  silentHeat: ["The thermostat says it's heating, but nothing happens. No sound outside, no air.", "It's set to heat and calling, but the unit outside never even starts."],
  noStartHeat: ["The thermostat's calling for heat, but the unit outside doesn't start up.", "It won't heat. The unit outside doesn't make a sound when the heat should come on."],
  runsNoHeat: ["Something in the unit outside runs and runs, but no heat ever comes.", "Outside it hums along the whole time, but the house never gets warm."],
  triesThenQuits: ["The unit outside starts up, tries a few times, and then everything stops. No heat.", "It starts, clicks a few times, and gives up. The house is getting cold."],
  coldAirNonstop: ["Air blows out of the vents nonstop, but it's cold. It never heats.", "The fan runs and runs, but there's no heat in the air."],
  noAirHeat: ["No air comes out of the vents at all, but you can hear the unit outside running.", "There's no air at the vents. Outside it runs, then shuts off after a while."],
  heatsThenQuits: ["It heats for a while, but the air is weak, then it quits and starts again later.", "It warms up a bit, then shuts off, then comes back on. It never catches up."],
  blowsNotCold: ["The fan blows, but the air isn't cold at all.", "Air comes out of the vents, but it's warm. The AC isn't doing anything."],
  coolsWithBuzz: ["It's cooling, but there's a loud buzzing from the unit outside when it runs.", "The AC works, but the outside unit buzzes loud whenever it's on."],
  coolsThenWarm: ["It cools for a while, then the air goes warm, then it comes back. Worse in the afternoon.", "It keeps going cold, then warm, then cold again."],
  barelyCool: ["It runs all the time, but the air is only a little cool.", "The AC runs nonstop and the air is barely cool."],
  cantKeepUp: ["The air is cold, but it can't keep the house cool on hot afternoons, and the unit outside sounds like it's straining.", "It cools, but it never gets down to where I set it, and outside it sounds strained."],
  littleAirAtVents: ["It runs and runs, but barely any air comes out of the vents, and what does isn't cold.", "The unit outside runs all day, but there's hardly any air at the registers."],
};

export function gpComplaint(fault: GpFault): string {
  const all = GP_SAYS[GP_SYMPTOM[fault.answer]];
  return all[[...fault.id].reduce((h, ch) => h + ch.charCodeAt(0), 0) % all.length];
}

const NAMES = ["Rosa", "Kevin", "Tamika", "Bill", "Ana", "Derek", "Mei", "Frank", "Lori", "Sam", "Gwen", "Raj", "Nora"] as const;
const WINTER_OPEN: readonly { readonly time: string; readonly open: (inside: number, outside: number) => string }[] = [
  { time: "6:30 AM", open: (t, o) => `It's ${o} out this morning and only ${t} in the house. The thermostat's on 70 and it isn't heating.` },
  { time: "9:15 AM", open: (t) => `Our heat isn't working. It's ${t} in here and set to 70.` },
  { time: "2:40 PM", open: (t) => `We've got no heat. ${t} inside, thermostat on 70.` },
  { time: "8:05 PM", open: (t, o) => `Sorry to call so late. It's ${o} outside and ${t} in the house, and we have no heat.` },
];
const SUMMER_OPEN: readonly { readonly time: string; readonly open: (inside: number, outside: number) => string }[] = [
  { time: "11:20 AM", open: (t) => `Our air conditioning isn't right. It's ${t} in here and set to 74.` },
  { time: "3:50 PM", open: (t, o) => `It's ${o} out and ${t} in the house. The AC isn't keeping it cool.` },
  { time: "6:30 PM", open: (t) => `We just got home and it's ${t} inside. The AC isn't cooling.` },
];
const PLACES = [
  "Single-story house, gas pack on a pad on the side of the house",
  "Manufactured home, gas pack on a pad out back, ducts under the floor",
  "Ranch house, package unit beside the garage, ducts through the wall",
  "Small office, package unit on a pad behind the building",
] as const;
const EXTRA = ["It worked fine yesterday.", "Can you come out today?", "Nobody has touched it that I know of.", "We're home all day.", "We have space heaters going for now."] as const;

export function gpCallerFor(fault: GpFault): Caller {
  const n = gpCallNumber(fault.id);
  const { day } = fault;
  const opens = day.mode === "heat" ? WINTER_OPEN : SUMMER_OPEN;
  const o = opens[(n * 5) % opens.length];
  const extras = day.mode === "heat" ? EXTRA : EXTRA.slice(0, 4);
  const extra = n % 3 === 0 ? null : extras[(n * 7) % extras.length];
  const what = day.mode === "heat" ? "no heat" : "not cooling";
  return { name: NAMES[n % NAMES.length], dispatch: `Dispatch, ${o.time}: package unit, ${what}. ${PLACES[(n * 3) % PLACES.length]}.`, lines: [o.open(day.insideF, day.outdoorF), gpComplaint(fault), ...(extra ? [extra] : [])] };
}

/** One way to explain each repair: what was wrong, what was done, what comes next. No shop talk. */
export const GP_SAY: Readonly<Record<string, string>> = {
  "gp-breaker": "The breaker for your unit had tripped, so nothing had power. I checked the unit for a short, reset the breaker, and tested heat. If it trips again, call us.",
  "gp-disconnect": "The power switch box by your unit had been pulled out, so nothing had power. I put it back in and tested it. If someone pulled it for a reason, let us know.",
  "gp-transformer": "The part that makes the low voltage for your thermostat and controls had burned out. I checked the wiring for a short, replaced it, and tested heat and cooling.",
  "gp-r-short": "The thin thermostat wire had rubbed through on the edge of the cabinet and shorted out, which blew a small fuse on the control board. I repaired and protected the wire, replaced the fuse, and tested it.",
  "gp-r-wire": "The thermostat wire that powers your thermostat was broken, so it couldn't turn anything on. I repaired the wire and tested heat and cooling.",
  "gp-y-wire": "The thermostat wire that turns on your air conditioning was broken. I repaired it and tested cooling.",
  "gp-w-wire": "The thermostat wire that turns on your heat was broken. I repaired it and tested the heat.",
  "gp-inducer": "The small fan that pulls the exhaust out before the burners light had failed, so the unit wouldn't light. I replaced it and tested the heat.",
  "gp-inducer-relay": "The control board had stopped turning on the small exhaust fan, so the heat couldn't start. I replaced the board and tested heat and cooling.",
  "gp-hose": "A small hose that lets the unit check its exhaust had come off, so it wouldn't light. I put it back on and tested the heat.",
  "gp-flue": "Wasps had built a nest in the exhaust hood on the side of your unit, so it couldn't vent and wouldn't light. I cleared it, put the screen back, and tested the heat.",
  "gp-ps-closed": "A safety switch that checks the exhaust was stuck, so the unit wouldn't start. I replaced the switch and tested the heat.",
  "gp-igniter": "The part that sparks to light the burners had cracked, so the gas never lit. I replaced it and tested the heat several times.",
  "gp-valve": "The gas valve had failed, so no gas reached the burners. I replaced the valve, checked for leaks, and tested the heat.",
  "gp-gas-off": "The gas to your unit had been turned off at the valve outside. I turned it on, checked for leaks, and tested the heat. If someone turned it off for a reason, let us know.",
  "gp-low-gas": "The gas coming into your unit is too low to light the burners. The problem is in the gas supply, not your unit, so the gas company needs to come out. I'll help you call them.",
  "gp-sensor": "The sensor that proves the flame is lit had a coating on it, so the unit kept shutting the gas off. I cleaned it and tested the heat several times.",
  "gp-limit": "A safety switch that shuts the burners off if things get too hot had failed. I checked the airflow, replaced the switch, and tested the heat.",
  "gp-rollout": "A safety switch by the burners had tripped because the flames came out where they shouldn't. I found and fixed what caused it, reset the switch, and tested the heat.",
  "gp-coil": "The switch that turns on your air conditioner had failed. I replaced it and tested cooling.",
  "gp-contacts": "The switch that turns on your air conditioner was burned inside, which was the buzzing you heard. I replaced it and tested cooling.",
  "gp-cap": "The part that gives the main motor its kick to start had gotten weak, so it couldn't start. I replaced it and watched it start several times.",
  "gp-fan": "The fan on top of your unit had stopped, so the unit kept overheating and shutting off. I replaced the fan motor and tested cooling.",
  "gp-locked": "The compressor, the main part that does the cooling, is seized. I tested the parts around it and they're good, so it's the compressor itself. I shut the unit off so it won't keep straining, and I'll put together your options.",
  "gp-leak": "Your system was low on refrigerant, which means there's a leak. I found and fixed the leak, charged it to the right amount, and checked that it's cooling.",
  "gp-txv": "The valve that controls how much refrigerant flows was partly stuck, so the system was starving. I replaced it and checked that it's cooling.",
  "gp-overcharge": "Your system had too much refrigerant, which makes it work harder and cool worse on hot days. I took out the extra, set it to the right amount, and checked that it's cooling.",
  "gp-outdoor-coil": "The coil on your unit was packed with dirt and cottonwood, so it couldn't get rid of heat and kept shutting off. I cleaned it and tested cooling.",
  "gp-blower": "The fan that moves air through your house had failed, so the unit overheated and shut itself down. I replaced the motor and tested heat.",
  "gp-filter": "Your air filter was packed with dust, so the unit overheated and kept shutting off. I replaced it. Changing it every one to three months keeps this from coming back.",
  "gp-duct": "The main supply duct had come loose where it connects to your unit, so the cool air was going into the crawlspace instead of into your rooms. I reconnected and sealed it and checked the airflow.",
};

const NAMED: Readonly<Record<GpDiagnosis, RegExp>> = {
  breaker: /breaker/, disconnectOff: /switch box|disconnect|pulled/, transformer: /low voltage|transformer/, rGrounded: /wire|fuse/,
  rWire: /wire/, yWire: /wire/, wWire: /wire/,
  inducerMotor: /exhaust|fan/, inducerRelay: /board/, hoseOff: /hose/, flueBlocked: /nest|exhaust|hood/, pressureSwitchStuckClosed: /switch/,
  igniter: /spark/, valveCoil: /gas valve|valve/, gasOff: /gas/, lowGas: /gas/, flameSensor: /sensor/,
  primaryLimit: /switch|safety/, rollout: /switch|safety|flame/,
  contactorCoil: /switch/, contacts: /switch|buzz/, capacitor: /part|start/, condFan: /fan/,
  compressorLocked: /compressor|seized/, lowCharge: /refrigerant|leak/, txv: /valve/, overcharge: /refrigerant|too much/, dirtyOutdoorCoil: /coil|dirt/,
  blowerMotor: /fan|motor/, dirtyFilter: /filter/, ductOff: /duct/,
};
const DID = /replac|clean|clear|fix|repair|reconnect|reset|put it back|turned it on|charged|took out|shut the unit off|sealed|help you call|pulled|removed|recover|added|changed|swapp|tighten|put (it|in|back)/;
const NEXT = /test|check|watch|call (me|us)|every|month|let us know|option|gas company/;
const SHOP = /\b(superheat|sub-?cool\w*|psig|psi|ohms?|volts?|microamps?|inducer|pressure switch|rollout|contactor|capacitor|txv|thermostatic|manifold|flue|igniter|limit switch|w\.c\.|lockout|flash code)\b/gi;

export function gpReadBack(words: string, answer: GpDiagnosis): Told {
  const t = words.toLowerCase();
  return { named: NAMED[answer].test(t), did: DID.test(t), next: NEXT.test(t), shop: [...new Set((words.match(SHOP) ?? []).map((w) => w.toLowerCase()))] };
}

export const GP_THANKS_ASK = "Oh, that's so much better. Thank you! What was wrong with it?";
export const GP_THANKS_DONE = "Thanks for explaining it. That makes sense.";
