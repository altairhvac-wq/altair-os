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

/** What someone in the house noticed, sorted by what the furnace actually did. */
export type Symptom = "dead" | "noAir" | "shortHeat" | "dropsOut" | "glows" | "coldAir" | "motorOnly" | "silent";

export function symptom(fault: Fault): Symptom {
  const seen: readonly Scene[] = moments(fault, CALLING).map((m) => m.scene);
  const ever = (k: "lit" | "inducer" | "glow" | "blower" | "burned") => seen.some((s) => s[k]);
  const burning = Math.max(0, ...seen.filter((s) => s.flame).map((s) => s.age));
  if (!ever("lit")) return "dead";
  if (burning > 60 && !ever("blower")) return "noAir";
  if (burning > 60) return "shortHeat";
  if (ever("burned")) return "dropsOut";
  if (ever("glow")) return "glows";
  if (ever("blower")) return "coldAir";
  if (ever("inducer")) return "motorOnly";
  return "silent";
}

/**
 * Different people say the same thing differently. Every way here is true of
 * every fault with that symptom, and none of them names a part, so the words
 * never give the fault away (2026-12-17, owner: "not the exact same intro").
 */
export const SAYS: Readonly<Record<Symptom, readonly string[]>> = {
  dead: [
    "It's completely dead. No sound and no little light on it.",
    "Nothing at all. No noise, and the little light inside it is off.",
    "It's just dead. I don't hear a thing, and there's no light through the little window on the front.",
  ],
  noAir: [
    "I can see flames in there, but no air comes out of the vents. After a few minutes it shuts itself off.",
    "The burners come on, I can see them, but nothing blows out of the registers. Then it shuts off after a few minutes.",
    "It fires up, but the vents never blow anything. A few minutes later the flames go out on their own.",
  ],
  shortHeat: [
    "It heats for a few minutes, then the burners quit and it blows cold. Then it starts all over.",
    "We get warm air for a few minutes, then the flames go out and the vents blow cold. A while later it tries again.",
    "It runs a little, then the fire goes out and the air turns cold. Then it does the whole thing over.",
  ],
  dropsOut: [
    "It lights, and a few seconds later it goes right back out. It tries a few times and gives up.",
    "It lights for a few seconds, then the flames go out. It does that three or four times and then quits.",
    "I watched it. It catches, then goes right out. After a few tries it just stops.",
  ],
  glows: [
    "I hear it start up and I can see something glowing, but it never really lights.",
    "Something in there glows orange and I can hear it trying, but no flames ever come on.",
    "It starts, there's a bright glow, and then nothing. No fire.",
  ],
  coldAir: [
    "Cold air blows out of the vents and it never shuts off.",
    "The fan runs all the time, but the air coming out is cold.",
    "It's blowing, but it's blowing cold, and it won't stop.",
  ],
  motorOnly: [
    "I can hear a small motor running, but nothing ever lights.",
    "There's a humming motor sound like it's starting, but it never lights.",
    "Something in there runs, like a little fan, and that's all it does.",
  ],
  silent: [
    "The thermostat says it's heating, but the furnace never starts up.",
    "The screen on the wall says the heat is on. The furnace just sits there.",
    "The thermostat shows it's calling for heat, but I don't hear the furnace do anything.",
  ],
};

/** What the furnace does, in the words of the person on this call. */
export function complaint(fault: Fault): string {
  const all = SAYS[symptom(fault)];
  return all[callNumber(fault.id) % all.length];
}

const NAMES = ["Linda", "Marcus", "Priya", "Dale", "Rosa", "Kevin", "Grace", "Tom", "Aisha", "Walt", "Jenny", "Hector", "Beth"] as const;

/** When the call came in and how the person opens. Openings fit their time of day. */
const OPENINGS: readonly { readonly time: string; readonly open: (inside: number, set: number) => string }[] = [
  { time: "6:50 AM", open: (t, s) => `Hey, I woke up and the house was ${t} degrees. The thermostat's on ${s}.` },
  { time: "7:35 AM", open: (t, s) => `Hi, our heat went out sometime last night. It's down to ${t} in here, and the thermostat says ${s}.` },
  { time: "9:10 AM", open: (t, s) => `Hi, our heat is out. It's ${t} in the house and the thermostat is set to ${s}.` },
  { time: "11:20 AM", open: (t, s) => `No heat. ${t} inside, thermostat set to ${s}.` },
  { time: "1:45 PM", open: (t, s) => `Hi, the furnace isn't keeping up at all. It's ${t} in here and I've got it set to ${s}.` },
  { time: "4:30 PM", open: (t, s) => `We just got home and it's freezing. The thermostat reads ${t}, and it's set to ${s}.` },
  { time: "6:15 PM", open: (t, s) => `Sorry to call so late in the day. The house keeps getting colder. It's ${t} now, set to ${s}.` },
  { time: "8:40 PM", open: (t, s) => `I know it's after hours. It's ${t} in the house and dropping, with the thermostat at ${s}.` },
];

const PLACES = [
  "Two-story house, furnace in the basement",
  "Older ranch house, furnace in the hall closet",
  "Townhouse, furnace in the garage",
  "Single-family home, furnace in the utility room",
  "Split-level house, furnace in the basement",
  "Small bungalow, furnace in a closet off the kitchen",
] as const;

const HOME = [
  "We've got a baby at home, so the sooner the better.",
  "It worked fine yesterday.",
  "My mother is staying with us this week and she's freezing.",
  "Can you come out today?",
  "We have every blanket in the house on the couch.",
  "Nobody has touched it that I know of.",
  "I'm working from home today, so come any time.",
  "I already put new batteries in the thermostat. Didn't help.",
  "The dog won't even get off the couch, it's so cold.",
  "I flipped the breaker off and back on. Nothing changed.",
] as const;

export type Caller = {
  readonly name: string;
  /** The note from dispatch, before anyone talks. */
  readonly dispatch: string;
  readonly lines: readonly string[];
};

/**
 * The same call always comes from the same person, so a class can talk about it.
 * Everything else changes from call to call: who it is, when, the house, the
 * temperatures, how they say it, and whether they add anything.
 */
export function callerFor(fault: Fault): Caller {
  const n = callNumber(fault.id);
  const o = OPENINGS[(n * 3) % OPENINGS.length];
  const inside = 55 + ((n * 7) % 10);
  const set = 68 + (n % 5);
  const extra = n % 4 === 0 ? null : HOME[(n * 7) % HOME.length];
  return {
    name: NAMES[n % NAMES.length],
    dispatch: `Dispatch, ${o.time}: no heat. ${PLACES[(n * 5) % PLACES.length]}.`,
    lines: [o.open(inside, set), complaint(fault), ...(extra ? [extra] : [])],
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
const DID = /replac|clean|fix|repair|reconnect|reset|tighten|install|clear|correct|adjust|swapp?ed|remade|reattach|put (it|in|a)|turned? (it )?(back )?on|opened|new |pulled|removed|recover|added|changed|took out|put (it|in|back)/;
const NEXT = /test|ran |run |check|cycle|watch|call (me|us)|every|year|month|keep|warm|heating|working|good to go|all set|recommend|should/;
const SHOP = /\b(pressure switch|rollout|limit switch|high limit|flame rectification|micro ?amps?|µa|ohms?|millivolts?|volts?|vac|transformer|secondary|primary|inducer|relay|r to w|r and w|polarity|manifold|w\.?c\.?|lockout|delta t|temperature rise)\b/gi;

export type Told = { readonly named: boolean; readonly did: boolean; readonly next: boolean; readonly shop: readonly string[] };

/** A quick look at what the technician wrote. It points things out; it doesn't grade. */
export function readBack(words: string, answer: Diagnosis): Told {
  const t = words.toLowerCase();
  return { named: NAMED[answer].test(t), did: DID.test(t), next: NEXT.test(t), shop: [...new Set((words.match(SHOP) ?? []).map((w) => w.toLowerCase()))] };
}
