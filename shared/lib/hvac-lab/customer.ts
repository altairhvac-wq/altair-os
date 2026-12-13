/**
 * The person whose heat is out: what they say when they call, and what a good
 * technician tells them afterward.
 *
 * The complaint is never written per problem. It comes from running the
 * furnace and looking at what somebody in the house would see and hear, so it
 * is always true and never names the part.
 *
 * Pure module.
 */
import { moments, type Scene } from "@/shared/lib/hvac-lab/evidence";
import { callNumber, type Diagnosis, type Fault } from "@/shared/lib/hvac-lab/faults";

const CALLING = { serviceSwitch: true, callForHeat: true, lifted: [] } as const;

/** What the furnace does, in the words of someone standing next to it. */
export function complaint(fault: Fault): string {
  const seen: readonly Scene[] = moments(fault, CALLING).map((m) => m.scene);
  const ever = (k: "lit" | "inducer" | "glow" | "blower" | "burned") => seen.some((s) => s[k]);
  const burning = Math.max(0, ...seen.filter((s) => s.flame).map((s) => s.age));
  if (!ever("lit")) return "It's completely dead. No sound and no little light on it.";
  if (burning > 60 && !ever("blower")) return "I can see flames in there, but no air comes out of the vents. After a few minutes it shuts itself off.";
  if (burning > 60) return "It heats for a few minutes, then the burners quit and it blows cold. Then it starts all over.";
  if (ever("burned")) return "It lights, and a few seconds later it goes right back out. It tries a few times and gives up.";
  if (ever("glow")) return "I hear it start up and I can see something glowing, but it never really lights.";
  if (ever("blower")) return "Cold air blows out of the vents and it never shuts off.";
  if (ever("inducer")) return "I can hear a small motor running, but nothing ever lights.";
  return "The thermostat says it's heating, but the furnace never starts up.";
}

const NAMES = ["Linda", "Marcus", "Priya", "Dale", "Rosa", "Kevin", "Grace", "Tom", "Aisha", "Walt", "Jenny"] as const;
const HOME = [
  "We've got a baby at home, so the sooner the better.",
  "It worked fine yesterday.",
  "My mother is staying with us this week and she's freezing.",
  "Can you come out today?",
  "We have every blanket in the house on the couch.",
  "Nobody has touched it that I know of.",
  "I'm working from home today, so come any time.",
] as const;

export type Caller = { readonly name: string; readonly lines: readonly string[] };

/** The same call always comes from the same person, so a class can talk about it. */
export function callerFor(fault: Fault): Caller {
  const n = callNumber(fault.id);
  return {
    name: NAMES[n % NAMES.length],
    lines: ["Hi, our heat is out. It's 62 in the house and the thermostat is set to 70.", complaint(fault), HOME[n % HOME.length]],
  };
}

/** One way to explain each repair: what was wrong, what was done, what comes next. No shop talk. */
export const SAY: Readonly<Record<string, string>> = {
  switch: "The power switch for your furnace wore out, so no electricity was getting to it. I put in a new switch and ran the furnace through a full cycle. You're all set.",
  "door-switch": "There's a small safety switch that shuts the furnace off when the door is open. Yours stopped working, so the furnace thought the door was off. I replaced the switch and tested it with the door on.",
  neutral: "One of the main wires feeding the furnace had come loose in the electrical box. I remade that connection and checked the others while I was in there. I ran it for a full cycle and it's heating.",
  polarity: "Two of the power wires feeding the furnace were switched around, and the furnace won't run that way because it isn't safe. I corrected the wiring and tested it. If anybody did electrical work here lately, let them know.",
  ground: "The safety ground wire for the furnace was disconnected. Without it the furnace can't tell that its flame is lit, so it refuses to start. I reconnected it and checked that the furnace runs safely.",
  "transformer-secondary": "The part that makes the low voltage for the thermostat and the controls burned out. I replaced it, checked for anything that could have caused it, and ran the furnace to make sure it heats.",
  "transformer-primary": "The part that makes the low voltage for the thermostat and the controls burned out. I replaced it and ran the furnace through a full cycle to make sure it heats.",
  "cable-short": "The thin wire between your thermostat and the furnace was damaged, and that blew a small fuse. I repaired the wire first, then replaced the fuse, and tested the thermostat. If you hang anything on that wall, watch for that wire.",
  "board-dead": "The furnace's main control board failed. Think of it as the brain of the furnace. I checked that power was getting to it, replaced it, and tested a full cycle.",
  thermostat: "Your furnace is fine. The thermostat stopped telling it to turn on. I replaced the thermostat and tested it, and the furnace started right up.",
  "w-wire": "A wire had come loose behind your thermostat, so the furnace never got the message to heat. I fixed the connection and tested it. You don't need any parts.",
  "r-wire": "One of the small wires between your thermostat and the furnace broke inside the cable. I switched to a good spare wire and tested it. If it ever happens again, we'd run a new cable.",
  rollout: "A safety switch tripped because flame came out where it shouldn't. That's the furnace protecting you. I found the cause and fixed it before I reset the switch, and I checked the burners. If it ever shuts off like this again, leave it off and call us.",
  limit: "A safety switch that watches for overheating got stuck, so the furnace stayed locked out. I checked your filter and airflow first, then replaced the switch and tested it.",
  "aux-limit": "A safety switch near the fan opened because it got too hot in there. I found the reason, replaced the switch, and checked that air is moving the way it should. Keep the filter clean and it should stay happy.",
  "limit-wire": "A wire on one of the safety switches had come off, so the furnace thought it was overheating. I reconnected it, checked the rest, and ran a full cycle.",
  "switch-stuck": "A safety switch that makes sure exhaust is leaving the house was stuck. The furnace won't start until that switch works, and that's a good thing. I replaced it and tested it.",
  "inducer-open": "The small fan that pulls exhaust out of the furnace burned out. The furnace won't light without it because that keeps fumes out of your home. I replaced it and tested a full cycle.",
  "inducer-seized": "The small fan that pulls exhaust out of the furnace locked up. I replaced it, cleaned out what got into it, and ran the furnace to check it.",
  "inducer-relay": "The furnace's control board stopped turning on one of the fans. The fan is fine. I replaced the board and tested everything it runs.",
  "inducer-plug": "A plug on one of the fan motors had worked loose. I cleaned it up, reconnected it, and ran the furnace a few times to make sure it stays put.",
  hose: "A small rubber hose on a safety sensor had cracked. The furnace couldn't tell its exhaust was clear, so it wouldn't light. I replaced the hose and tested it.",
  port: "A tiny opening that the furnace uses to check its exhaust was plugged with rust. I cleaned it out and tested it. It's worth a look at your yearly checkup.",
  flue: "The pipe that carries exhaust out of your house was blocked, and the furnace shut itself down to protect you. I cleared it, checked it all the way outside, and tested the air in your home for carbon monoxide. Please make sure you have a working carbon monoxide alarm.",
  "inducer-weak": "The small fan that pulls exhaust out of the furnace was slipping, so it couldn't move enough air to be safe. I replaced it and tested the exhaust.",
  "switch-open": "A safety switch that confirms the exhaust is moving had failed. I made sure the exhaust really was clear, then replaced the switch and tested a full cycle.",
  "switch-wire": "A wire on one of the safety switches broke. The switch is fine. I repaired the wire and ran the furnace to check it.",
  igniter: "The part that lights the gas cracked. It works like a light bulb and they do wear out. I replaced it and watched the furnace light several times.",
  "igniter-relay": "The furnace's control board stopped sending power to the part that lights the gas. That part is still good. I replaced the board and tested it.",
  "igniter-plug": "The plug on the part that lights the gas had a bad connection. I repaired the plug, and the furnace lights every time now.",
  "gas-off": "The gas valve next to your furnace was turned off. I asked why before I touched it, then opened it, checked for leaks, and lit the furnace. Nothing is broken.",
  "gas-low": "Your furnace is fine, but it isn't getting enough gas to stay lit. I checked the supply, got the pressure corrected, and tested the furnace. If your stove or water heater acts up too, call the gas company.",
  "valve-coil": "The valve that lets gas into the burners failed. I replaced it, checked every joint for leaks, and tested the furnace.",
  "valve-stuck": "The valve that lets gas into the burners was stuck shut. I replaced it, checked every joint for leaks, and tested the furnace.",
  "valve-switch": "There's an on and off switch on the gas valve, and it was off. I made sure it was safe, turned it back on, and tested the furnace. You don't need any parts.",
  "valve-wire": "A wire to the gas valve was broken, so the furnace couldn't open its own gas. I repaired the wire and tested a full cycle.",
  "valve-relay": "The furnace's control board stopped opening the gas valve. The valve is good. I replaced the board and tested it.",
  "sensor-dirty": "There's a small rod that tells the furnace its flame is lit. It was dirty, so the furnace kept shutting the gas off to be safe. I cleaned it and tested it. Having it cleaned once a year keeps this from coming back.",
  "sensor-wire": "The wire came off the sensor that tells the furnace its flame is lit, so it kept shutting itself off. I reconnected it and tested it.",
  "sensor-grounded": "The sensor that tells the furnace its flame is lit was touching metal, and that confused the controls. I fixed the sensor and tested it through a full cycle.",
  filter: "Your air filter was packed with dust, so the furnace couldn't breathe and kept overheating. I replaced the filter and checked the temperature. Change it every one to three months and this won't come back.",
  "blower-motor": "The big fan that pushes warm air through the house failed, so the furnace overheated and shut itself off. I replaced the motor and checked the airflow.",
  "blower-tap": "A control wire to the big fan had come off, so the warm air stayed in the furnace. The motor is fine. I reconnected the wire and tested the airflow.",
  "blower-power": "The big fan that pushes warm air through the house lost its power because of a bad wire. The motor is fine. I repaired the wire and tested the airflow.",
};

/** Words that would count as naming the problem, however the technician puts it. */
const NAMED: Readonly<Record<Diagnosis, RegExp>> = {
  switch: /switch|power/, doorSwitch: /door/, neutral: /wire|wiring|neutral|connection|splice/, polarity: /wire|wiring|polarity|swap|backward/, ground: /ground/,
  fuse: /fuse/, transformer: /transformer|low voltage/, cableShort: /wire|cable|fuse|short/, board: /board|brain/, thermostat: /thermostat|t-?stat/, thermostatWire: /wire|cable|connection/,
  rollout: /rollout|safety|flame/, limit: /limit|safety|overheat/, auxLimit: /limit|safety|overheat/, limitWire: /wire|connection/,
  pressureSwitch: /pressure|safety|switch|sensor/, pressureSwitchWire: /wire|connection/, hose: /hose|tube|tubing/, inducerPort: /port|opening|hole|plugg|clog|rust/, flue: /flue|vent|exhaust|chimney|pipe/,
  inducer: /inducer|fan|motor|blower/, inducerWire: /plug|wire|connection/, igniter: /igni|light/, igniterWire: /plug|wire|connection/,
  flameSensor: /sensor|rod/, flameSensorWire: /wire|sensor|connection/, flameSensorGrounded: /sensor|rod/,
  gasSupply: /gas/, gasPressure: /gas|pressure/, gasValve: /valve/, gasValveSwitch: /switch|valve|turned/, gasValveWire: /wire|connection/,
  filter: /filter/, blower: /blower|fan|motor/, blowerWire: /wire|connection/,
};
const DID = /replac|clean|fix|repair|reconnect|reset|tighten|install|clear|correct|adjust|swapp?ed|remade|reattach|put (it|in|a)|turned? (it )?(back )?on|opened|new /;
const NEXT = /test|ran |run |check|cycle|watch|call (me|us)|every|year|month|keep|warm|heating|working|good to go|all set|recommend|should/;
const SHOP = /\b(pressure switch|rollout|limit switch|high limit|flame rectification|micro ?amps?|µa|ohms?|millivolts?|volts?|vac|transformer|secondary|primary|inducer|relay|r to w|r and w|polarity|manifold|w\.?c\.?|lockout|delta t|temperature rise)\b/gi;

export type Told = { readonly named: boolean; readonly did: boolean; readonly next: boolean; readonly shop: readonly string[] };

/** A quick look at what the technician wrote. It points things out; it doesn't grade. */
export function readBack(words: string, answer: Diagnosis): Told {
  const t = words.toLowerCase();
  return { named: NAMED[answer].test(t), did: DID.test(t), next: NEXT.test(t), shop: [...new Set((words.match(SHOP) ?? []).map((w) => w.toLowerCase()))] };
}
