/**
 * The restaurant whose walk-in is acting up: what the kitchen says when they call, and what a good technician tells
 * them afterward. The complaint never names the part: it is what somebody in the kitchen would notice (the walk-in
 * checker holds each one against what the walk-in shows when the tech arrives). Text only until the owner approves the
 * unit.
 *
 * Pure module.
 */
import { type WiDiagnosis, type WiFault, wiCallNumber } from "@/shared/lib/hvac-lab/wi/faults";
import type { Caller, Told } from "@/shared/lib/hvac-lab/kit";

export type WiSymptom = "dead" | "warmQuiet" | "clicking" | "iced" | "codes" | "waterFloor" | "noAir" | "cutsOut" | "runsWarm" | "frostyDoor" | "doorSticks";

export const WI_SYMPTOM: Readonly<Record<WiDiagnosis, WiSymptom>> = {
  breaker: "dead",
  compRelay: "warmQuiet", contactorCoil: "warmQuiet", controlProbe: "warmQuiet", probeLead: "warmQuiet",
  startCap: "clicking", compLocked: "clicking",
  heaters: "iced", heaterLimit: "iced", probeLoose: "iced", doorAjar: "iced",
  defrostProbe: "codes",
  drainHeater: "waterFloor",
  evapFan: "noAir",
  dirtyCondenser: "cutsOut", condFan: "cutsOut",
  lowCharge: "runsWarm", txv: "runsWarm", drier: "runsWarm", overcharge: "runsWarm", gasket: "frostyDoor",
  doorHeater: "doorSticks",
};

/** Different people say the same thing differently. Every way here is true of every fault with that symptom. */
export const WI_SAYS: Readonly<Record<WiSymptom, readonly string[]>> = {
  dead: ["The whole unit is dead. The little screen by the door is dark and nothing's running.", "Nothing's running at all, not even the fan inside, and the display is blank."],
  warmQuiet: ["The fan inside is blowing, but the unit up on top isn't running at all.", "I can feel the fan blowing inside, but it's quiet up top. Nothing's cooling."],
  clicking: ["The unit up top hums for a few seconds, clicks, and goes quiet. Then it tries again a few minutes later.", "Something up on top buzzes and clicks off, over and over. It never really gets going."],
  iced: ["The coil inside is one solid block of ice, and the box keeps getting warmer.", "There's a big chunk of ice on the unit inside, and it's not keeping temperature."],
  codes: ["The screen by the door keeps flashing a code, and the box isn't as cold as it should be.", "The display flashes some letters at us, and it's running warmer than normal."],
  waterFloor: ["There's water dripping down from the unit inside, and ice is building up on the floor under it.", "We keep finding a sheet of ice on the floor under the unit inside. Somebody's going to slip."],
  noAir: ["You can hear it running up top, but inside there's no air blowing at all.", "It's running, but I don't feel any air coming out of the unit inside."],
  cutsOut: ["The unit up top keeps shutting off and starting back up, and the air around it is really hot.", "It runs a bit, shuts off, then starts again. It's hot as anything up there."],
  runsWarm: ["It runs all the time, but the box just won't get down to where it should be.", "It never shuts off, and it's still running warm."],
  frostyDoor: ["There's frost building up around the edge of the door, and the box runs all the time without getting cold.", "Frost keeps forming around the door, and it's running nonstop and still warm."],
  doorSticks: ["The door sticks shut and there's ice all around the frame. And it's running a little warm.", "We have to yank the door open, there's ice on the frame, and the box isn't as cold as usual."],
};

export function wiComplaint(fault: WiFault): string {
  const all = WI_SAYS[WI_SYMPTOM[fault.answer]];
  return all[[...fault.id].reduce((h, ch) => h + ch.charCodeAt(0), 0) % all.length];
}

const NAMES = ["Rosa", "Dev", "Kim", "Andre", "Marta", "Luis", "Jen", "Hank", "Priya", "Sam", "Carla", "Mo"] as const;
const PLACES = [
  "Family restaurant, walk-in off the kitchen, packaged unit on the box's roof",
  "Pizza place, walk-in at the back of the kitchen",
  "Grocery deli, walk-in behind the counter, unit on top of the box",
] as const;
const TIMES = ["6:15 AM", "10:40 AM", "2:20 PM", "4:50 PM", "9:05 PM"] as const;
const EXTRA = ["We've got a full delivery in there.", "Can you get here soon?", "We've moved what we can into the reach-ins.", "It was fine yesterday."] as const;

function opening(fault: WiFault): string {
  const t = fault.day.startBoxF;
  if (fault.day.box === "freezer") return `Our walk-in freezer is reading ${t} degrees, and it's supposed to be ten below.`;
  return `Our walk-in cooler is at ${t} degrees. It should be about 34, and we've got food in there.`;
}

export function wiCallerFor(fault: WiFault): Caller {
  const n = wiCallNumber(fault.id);
  const what = fault.day.box === "freezer" ? "walk-in freezer" : "walk-in cooler";
  const extra = n % 3 === 0 ? null : EXTRA[(n * 5) % EXTRA.length];
  return {
    name: NAMES[n % NAMES.length],
    dispatch: `Dispatch, ${TIMES[(n * 3) % TIMES.length]}: ${what}, not holding temperature. ${PLACES[(n * 7) % PLACES.length]}.`,
    lines: [opening(fault), wiComplaint(fault), ...(extra ? [extra] : [])],
  };
}

/** One way to explain each repair: what was wrong, what was done, what comes next. No shop talk. */
export const WI_SAY: Readonly<Record<string, string>> = {
  "wi-breaker": "The breaker for your walk-in had tripped, so the unit had no power. I found why, reset it, and watched it cool. If it trips again, call us right away.",
  "wi-relay": "The controller by the door had stopped turning on the part up top that does the cooling. I replaced the controller, set it up, and watched it cool down.",
  "wi-contactor": "The switch up top that turns on the cooling unit had burned out, so it never switched on even though the controller asked it to. I replaced it and watched it cool down.",
  "wi-probe-lead": "The wire from the box's temperature sensor to the controller was broken, so the controller couldn't read the box and wouldn't cool. I repaired the wire and watched it cool down.",
  "wi-startcap": "A part that gives the cooling unit's motor its kick to start had failed, so the motor couldn't get going. I replaced it and watched it start and cool.",
  "wi-locked": "The motor that does the cooling, up on top, is stuck and can't turn. It has to be replaced. I'll get you a price today, and we'll move your food to the reach-ins until then.",
  "wi-e0": "The temperature sensor the controller uses to read the box had failed, so it couldn't tell it needed to cool. I replaced the sensor and watched it cool down.",
  "wi-heaters": "Two of the heaters that melt the frost off the coil inside had burned out, so the frost kept building into a block of ice. I replaced them, melted the ice off, and checked a full defrost.",
  "wi-limit": "A safety part that protects the frost heaters had failed open, so they never heated and the coil iced over. I replaced it, melted the ice off, and checked a full defrost.",
  "wi-e1": "The sensor that tells the controller when the frost is gone had failed, so every defrost ran far too long. I replaced the sensor and checked a full defrost.",
  "wi-probe": "The sensor that tells the controller when the frost is gone had come loose and was hanging by the heaters, so the defrost stopped too soon and ice built up. I clipped it back where it belongs, melted the ice off, and checked a full defrost.",
  "wi-drain": "The heater that keeps the drain line from freezing had burned out, so the melted frost froze in the line and spilled onto the floor. I replaced it, thawed the line, and checked that it drains. Please keep the floor salted until it's dry.",
  "wi-evap-fan": "The fan inside that blows the cold air around the box had burned out. I replaced it and watched the box cool down.",
  "wi-door": "A case on the floor was keeping the door from closing, so warm air kept pouring in and iced the coil. I moved it, melted the ice off, and watched it cool. Keep a clear path for the door.",
  "wi-gasket": "The rubber seal on the door was torn, so warm air was leaking in all the time. I replaced the seal and watched it come down to temperature.",
  "wi-door-heater": "The heater wire in the door frame that keeps ice from forming there had failed, so the door froze up and didn't seal. I replaced it, cleared the ice, and checked that the door seals.",
  "wi-charge": "Your system was low on refrigerant because of a leak. I found and repaired the leak, then filled it back to the right amount and watched it cool. Call us if it starts running warm again.",
  "wi-txv": "The valve that meters refrigerant into the coil inside had failed nearly shut, so the coil was starved. I replaced the valve and watched it cool down.",
  "wi-drier": "The filter in the refrigerant line was plugged, so not enough refrigerant got through. I replaced the filter and watched it cool down.",
  "wi-condenser": "The coil up top that gets rid of the heat was caked with grease and lint from the kitchen, so the unit overheated and shut itself off. I cleaned it and watched it run. Having it cleaned a couple of times a year will keep this from happening.",
  "wi-cond-fan": "The fan up top that cools the unit had burned out, so it overheated and kept shutting itself off. I replaced the fan and watched it run.",
  "wi-overcharge": "Your system had too much refrigerant in it, so it ran hard and couldn't keep up. I took out the extra, set it to the right amount, and watched it cool.",
};

const NAMED: Readonly<Record<WiDiagnosis, RegExp>> = {
  breaker: /breaker/, compRelay: /controller/, contactorCoil: /switch/, probeLead: /wire/, startCap: /start|kick/, compLocked: /motor|stuck/, controlProbe: /sensor/,
  heaters: /heater/, heaterLimit: /safety|heater/, defrostProbe: /sensor/, probeLoose: /sensor|loose/, drainHeater: /drain|heater/,
  evapFan: /fan/, doorAjar: /door|case/, gasket: /seal|gasket/, doorHeater: /heater|frame/,
  lowCharge: /refrigerant|leak/, txv: /valve/, drier: /filter|drier/, dirtyCondenser: /coil|clean/, condFan: /fan/, overcharge: /refrigerant|too much/,
};
const DID = /replac|clean|clear|fix|repair|reset|melted|moved|clipped|took out|filled|thawed|set it|pulled|removed|recover|added|changed|swapp|tighten|put (it|in|back)/;
const NEXT = /check|watch|call (me|us)|keep|price|let us know/;
const SHOP = /\b(psig?|ohms?|volts?|amps?|superheat|subcooling|txv|evaporator|condenser|compressor|contactor|klixon|thermistor|probe|e0|e1|ed|hps|capacitor|µf|microfarads?|r-?404a)\b/gi;

export function wiReadBack(words: string, answer: WiDiagnosis): Told {
  const t = words.toLowerCase();
  return { named: NAMED[answer].test(t), did: DID.test(t), next: NEXT.test(t), shop: [...new Set((words.match(SHOP) ?? []).map((w) => w.toLowerCase()))] };
}

export const WI_THANKS_ASK = "Oh good, I can feel it getting cold in there already. Thank you! What was wrong with it?";
export const WI_THANKS_DONE = "Thanks for explaining it. That makes sense.";
