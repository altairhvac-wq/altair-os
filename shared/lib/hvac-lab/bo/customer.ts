/**
 * The person whose boiler is acting up: what they say when they call, and what a good technician tells them
 * afterward. The complaint never names the part: it is what somebody in the house would notice (the boiler checker
 * holds each one against what the boiler shows when the tech arrives). Text only until the owner approves the unit.
 *
 * Pure module.
 */
import { type BoDiagnosis, type BoFault, boCallNumber } from "@/shared/lib/hvac-lab/bo/faults";
import type { Caller, Told } from "@/shared/lib/hvac-lab/kit";

export type BoSymptom = "dead" | "silent" | "hotBoilerColdHouse" | "gurgling" | "pumpNoFire" | "lightsDropsOut" | "dripping";

export const BO_SYMPTOM: Readonly<Record<BoDiagnosis, BoSymptom>> = {
  switchOff: "dead", lowWater: "dead",
  transformer: "silent", statWire: "silent", sensor: "silent",
  circRelay: "hotBoilerColdHouse", circDead: "hotBoilerColdHouse", circSeized: "hotBoilerColdHouse", valveClosed: "hotBoilerColdHouse",
  air: "gurgling",
  damperStuck: "pumpNoFire", endSwitch: "pumpNoFire", damperHarness: "pumpNoFire", chimney: "pumpNoFire", rollout: "pumpNoFire", auxLimit: "pumpNoFire",
  spark: "pumpNoFire", pilotOrifice: "pumpNoFire", flameRod: "pumpNoFire", mainCoil: "pumpNoFire", gasOff: "pumpNoFire",
  lowGas: "lightsDropsOut",
  expansionTank: "dripping", fillValve: "dripping",
};

/** Different people say the same thing differently. Every way here is true of every fault with that symptom. */
export const BO_SAYS: Readonly<Record<BoSymptom, readonly string[]>> = {
  dead: ["There's no heat, and down in the basement the boiler is completely dead. No lights, no sound.", "No heat at all. The boiler isn't doing anything, and its little screen is dark."],
  silent: ["The thermostat's turned up, but the boiler just sits there. Its screen is on, but nothing happens.", "No heat. The boiler's light is on, but it never starts."],
  hotBoilerColdHouse: ["The boiler gets hot, and the pipes right by it are too hot to touch, but the radiators stay cold.", "The boiler runs and gets hot, but no heat makes it to the rooms."],
  gurgling: ["The pipes gurgle, and the upstairs radiators stay cold even though the boiler is running.", "There's a gurgling sound in the pipes and half the radiators never get warm."],
  pumpNoFire: ["I can hear something running down by the boiler, but it never lights. No heat.", "The boiler hums along, but the burners never come on. The house is getting cold."],
  lightsDropsOut: ["The boiler lights, then goes out a few seconds later, again and again, and now it's stopped trying.", "It keeps lighting and going out, over and over. Now it won't do anything."],
  dripping: ["There's water dripping from a pipe on the side of the boiler onto the floor, every time it runs.", "The boiler leaks water out of a little pipe on its side, and the floor's wet."],
};

export function boComplaint(fault: BoFault): string {
  const all = BO_SAYS[BO_SYMPTOM[fault.answer]];
  return all[[...fault.id].reduce((h, ch) => h + ch.charCodeAt(0), 0) % all.length];
}

const NAMES = ["Eleanor", "Marcus", "Fiona", "Walt", "Ines", "George", "Becca", "Tom", "Lena", "Oscar", "Paula", "Ray"] as const;
const OPEN: readonly { readonly time: string; readonly open: (inside: number, outside: number) => string }[] = [
  { time: "6:40 AM", open: (t, o) => `It's ${o} degrees out and only ${t} in the house this morning.` },
  { time: "10:15 AM", open: (t) => `Our heat's out. It's ${t} in here and the thermostat's on 70.` },
  { time: "3:30 PM", open: (t) => `We've got a boiler and it's ${t} in the house. The thermostat's on 70.` },
  { time: "9:20 PM", open: (t, o) => `Sorry to call so late. It's ${o} out and ${t} inside, and we have no heat.` },
];
const PLACES = [
  "Older two-story house, cast-iron boiler in the basement, radiators",
  "Brick house, boiler in the basement, baseboard heat",
  "Duplex, boiler in the shared basement, radiators upstairs and down",
] as const;
const EXTRA = ["It was fine last night.", "Can you come out today?", "We've got space heaters going.", "Nobody has touched it that I know of."] as const;

export function boCallerFor(fault: BoFault): Caller {
  const n = boCallNumber(fault.id);
  const { day } = fault;
  const o = OPEN[(n * 3) % OPEN.length];
  const extra = n % 3 === 0 ? null : EXTRA[(n * 5) % EXTRA.length];
  return { name: NAMES[n % NAMES.length], dispatch: `Dispatch, ${o.time}: boiler, no heat. ${PLACES[(n * 7) % PLACES.length]}.`, lines: [o.open(day.insideF, day.outdoorF), boComplaint(fault), ...(extra ? [extra] : [])] };
}

/** One way to explain each repair: what was wrong, what was done, what comes next. No shop talk. */
export const BO_SAY: Readonly<Record<string, string>> = {
  "bo-switch": "The emergency switch for your boiler at the top of the stairs was turned off, so it had no power. I turned it back on and checked the heat. It looks like a light switch, so it's easy to hit by mistake.",
  "bo-transformer": "A small part inside the boiler's control that makes low voltage for the thermostat had burned out, so the boiler never heard the thermostat. I replaced it and checked the heat.",
  "bo-circ-relay": "The boiler's control had stopped turning on the pump that pushes the hot water through your radiators. I replaced the control and checked the heat.",
  "bo-sensor": "The temperature sensor on the boiler had failed, so it shut itself down to be safe. I replaced the sensor and checked the heat.",
  "bo-stat-wire": "One of the thermostat wires was broken, so the boiler never knew you wanted heat. I repaired the wire and checked the heat.",
  "bo-low-water": "Your boiler was low on water, and a safety device shut it off so it wouldn't overheat. I found the leak, refilled the system, let the air out, and tested the safety device. Keep an eye on the gauge and call us if it drops.",
  "bo-tank": "The tank that gives the water room to expand had lost its air, so the pressure got too high as the water heated and the safety valve let some out. That's the dripping. I replaced the tank and checked the pressure. The valve did its job.",
  "bo-fill": "The valve that keeps your boiler filled was leaking city water pressure in, so the pressure crept up until the safety valve dripped. I replaced it, set the pressure right, and checked it.",
  "bo-air": "There was air trapped in your heating pipes, which is the gurgling you heard, and it blocked the hot water from the upstairs radiators. I let the air out of each loop and checked the radiators.",
  "bo-circ-dead": "The pump that pushes the hot water through your radiators had burned out, so the heat stayed at the boiler. I replaced the pump and checked the heat.",
  "bo-circ-seized": "The pump that pushes the hot water through your radiators was seized, so the heat stayed at the boiler. I replaced the pump and checked the heat.",
  "bo-valve": "A valve on the main heating pipe was closed, so the hot water couldn't get to your radiators. I opened it and checked the heat. If someone closed it for a reason, let us know.",
  "bo-damper": "The flap in the boiler's chimney pipe was stuck shut, and the boiler won't light until it opens. I replaced the damper and checked the heat.",
  "bo-end-switch": "The flap in the boiler's chimney pipe was opening, but its switch never told the boiler. I replaced the damper and checked the heat.",
  "bo-harness": "The wire between the chimney flap and the boiler's control was broken, so the control never knew the flap was open. I repaired the wiring and checked the heat.",
  "bo-chimney": "Your chimney was blocked, so the exhaust spilled back out of the boiler and a safety switch shut it off. I cleared the chimney, checked the draft, reset the switch and checked the heat.",
  "bo-rollout": "A safety switch by the burners had tripped because the flames came out where they shouldn't. I found and fixed the cause, reset the switch, and checked the heat.",
  "bo-aux-limit": "A safety switch that shuts the boiler off if the water gets too hot had failed. I replaced it and checked the heat.",
  "bo-spark": "The part that sparks to light the boiler's pilot was cracked, so it couldn't light. I replaced it and checked the heat several times.",
  "bo-pilot": "The little opening that feeds gas to the pilot flame was plugged, so the pilot couldn't light. I cleaned it and checked the heat.",
  "bo-rod": "The sensor that proves the pilot is lit had a coating on it, so the boiler didn't trust its own flame. I cleaned it and checked the heat several times.",
  "bo-main-coil": "The gas valve's main side had failed, so only the small pilot flame lit and the boiler never heated. I replaced the gas valve, checked for leaks, and checked the heat.",
  "bo-gas-off": "The gas to your boiler was turned off at the valve next to it. I turned it on, checked for leaks, and checked the heat. If someone turned it off for a reason, let us know.",
  "bo-low-gas": "The gas coming into your house is too low for the boiler to keep its flame. The problem is the gas supply, not your boiler, so the gas company needs to come out. I'll help you call them.",
};

const NAMED: Readonly<Record<BoDiagnosis, RegExp>> = {
  switchOff: /switch/, transformer: /part|low voltage/, circRelay: /control/, sensor: /sensor/, statWire: /wire/,
  lowWater: /water|leak/, expansionTank: /tank/, fillValve: /valve/, air: /air/,
  circDead: /pump/, circSeized: /pump/, valveClosed: /valve/,
  damperStuck: /flap|damper/, endSwitch: /flap|damper|switch/, damperHarness: /wire|wiring/,
  chimney: /chimney/, rollout: /switch|safety|flame/, auxLimit: /switch|safety/,
  spark: /spark/, pilotOrifice: /pilot|opening/, flameRod: /sensor/, mainCoil: /gas valve|valve/,
  gasOff: /gas/, lowGas: /gas/,
};
const DID = /replac|clean|clear|fix|repair|reset|turned (it|them) (back )?on|turned it on|opened|refilled|let the air out|help you call|set the pressure|pulled|removed|recover|added|changed|swapp|tighten|took out|put (it|in|back)/;
const NEXT = /check|test|call (me|us)|keep an eye|let us know|gas company/;
const SHOP = /\b(psi|ohms?|volts?|microamps?|circulator|aquastat|lwco|cutoff|expansion tank|prv|end switch|spill switch|rollout|thermocouple|flame rod|manifold|w\.c\.|lockout|sta \d+|t-t)\b/gi;

export function boReadBack(words: string, answer: BoDiagnosis): Told {
  const t = words.toLowerCase();
  return { named: NAMED[answer].test(t), did: DID.test(t), next: NEXT.test(t), shop: [...new Set((words.match(SHOP) ?? []).map((w) => w.toLowerCase()))] };
}

export const BO_THANKS_ASK = "Oh, I can already hear the radiators ticking. Thank you! What was wrong with it?";
export const BO_THANKS_DONE = "Thanks for explaining it. That makes sense.";
