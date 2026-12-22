/**
 * The building whose chiller plant is acting up: what the facilities person says when they call, and what a good
 * technician tells them afterward. The complaint never names the part: it is what a building engineer or a facilities
 * manager would notice from the plant room's door and the controller's screen (the chiller checker holds each one
 * against what the plant shows when the tech arrives). Text only until the owner approves the unit.
 *
 * Pure module.
 */
import { type ChDiagnosis, type ChFault, chCallNumber } from "@/shared/lib/hvac-lab/ch/faults";
import type { Caller, Told } from "@/shared/lib/hvac-lab/kit";

export type ChSymptom = "dark" | "wontStart" | "waiting" | "runsThenTrips" | "runsWarm" | "warning";

export const CH_SYMPTOM: Readonly<Record<ChDiagnosis, ChSymptom>> = {
  mainOff: "dark", ctrlFuse: "dark",
  phaseReversed: "wontStart", phaseLost: "wontStart", lowLine: "wontStart", chwPump: "wontStart", chwSwitch: "wontStart", chwValve: "wontStart", cwPump: "wontStart",
  oilPump: "wontStart", oilFilter: "wontStart", lcwSensor: "wontStart", evapTransducer: "wontStart", vanes: "wontStart",
  oilHeater: "waiting",
  bypass: "runsThenTrips", motorCooling: "runsThenTrips",
  strainer: "runsWarm", towerFan: "runsWarm",
  condTubes: "warning", lowCharge: "warning", evapTubes: "warning",
};

/** Different people say the same thing differently. Every way here is true of every fault with that symptom. */
export const CH_SAYS: Readonly<Record<ChSymptom, readonly string[]>> = {
  dark: ["The chiller's screen is completely dark and nothing in the plant room is running.", "We walked into the plant room and the chiller is dead: no lights on its screen, no noise."],
  wontStart: ["The chiller shut down on an alarm and it won't start back up. We've tried resetting it.", "Its screen is showing an alarm and it won't run. Every time we reset it, it trips again."],
  waiting: ["The chiller isn't running and isn't showing any alarm. The screen says it's doing its checks, and it just sits there.", "It never starts. No alarm, it just keeps saying it's checking, for over an hour now."],
  runsThenTrips: ["The chiller starts and runs for a while, then shuts itself off on an alarm.", "It runs, then a while later it trips off. We reset it and it does the same thing."],
  runsWarm: ["The chiller is running, but the building keeps getting warmer and the water going out is too warm.", "Everything's running in the plant room, but people are complaining it's hot, and the supply water is above where it should be."],
  warning: ["The chiller is running and keeping up, but its screen keeps showing a warning, and it seems to be working harder than it used to.", "It runs and the building's okay, but there's a warning message on its screen that won't go away."],
};

export function chComplaint(fault: ChFault): string {
  const all = CH_SAYS[CH_SYMPTOM[fault.answer]];
  return all[[...fault.id].reduce((h, ch) => h + ch.charCodeAt(0), 0) % all.length];
}

const NAMES = ["Glen", "Teresa", "Marcus", "Ana", "Phil", "Denise", "Raj", "Bev", "Tom", "Lena", "Curtis", "Yolanda"] as const;
const PLACES = [
  "Hospital, the central plant in the basement",
  "High school, the chiller plant behind the gym",
  "Eight-story office building, plant room on the lower level",
] as const;
const TIMES = ["5:40 AM", "7:15 AM", "11:30 AM", "1:45 PM", "3:10 PM"] as const;
const EXTRA = ["We've got the surgery suites to think about.", "How soon can somebody get here?", "It was running fine yesterday.", "The building manager is on me about it."] as const;

function opening(fault: ChFault): string {
  if (fault.day.wetBulbF >= 60) return "It's a hot one today, and our chiller plant isn't keeping up. We need cooling in the building.";
  return "It's cold out, but we still need the chiller for the parts of the building that cool all year.";
}

export function chCallerFor(fault: ChFault): Caller {
  const n = chCallNumber(fault.id);
  const extra = n % 3 === 0 ? null : EXTRA[(n * 5) % EXTRA.length];
  return {
    name: NAMES[n % NAMES.length],
    dispatch: `Dispatch, ${TIMES[(n * 3) % TIMES.length]}: chiller plant problem, 500-ton centrifugal. ${PLACES[(n * 7) % PLACES.length]}.`,
    lines: [opening(fault), chComplaint(fault), ...(extra ? [extra] : [])],
  };
}

/** One way to explain each repair: what was wrong, what was done, what comes next. No shop talk. */
export const CH_SAY: Readonly<Record<string, string>> = {
  "ch-main": "The main power switch for the chiller had been left off after last week's shutdown, so it had no power at all. I checked it over, switched it back on, and watched the plant start and cool. Let us know before anyone shuts it off again.",
  "ch-ctrl-fuse": "A fuse that feeds the chiller's own controls had blown, so the controller was dark even though the main power was there. I found what blew it, replaced the fuse, and watched the plant start and cool.",
  "ch-phase-rev": "After the power company worked on your service, two of the incoming power lines came back swapped. The chiller's motor can't run backward, so it refused to start. I swapped them back, checked the direction, and watched it start. Please have them call us before they work on it again.",
  "ch-phase-loss": "One of the three main fuses feeding the chiller had blown, so it was missing a third of its power and shut itself down. I found the cause, replaced the fuse, and watched it start and run.",
  "ch-low-line": "The chiller is fine. The power coming in from the utility is too low, so the chiller protects itself and won't start. I'd call the utility about the low voltage; I've written down what I measured for them. Call us when it's fixed and we'll check the start.",
  "ch-chw-pump": "The motor on the pump that moves the cold water through the building had burned out, so the chiller couldn't see any water flowing and wouldn't start. I replaced the pump motor and watched the plant start and cool.",
  "ch-chw-switch": "The switch that tells the chiller the cold water is flowing had broken, so the chiller thought there was no water even though the pump was moving it. I replaced the switch and watched the plant start and cool.",
  "ch-chw-valve": "A valve on the cold water loop had been shut, so the pump couldn't push water through the chiller. I opened it, checked the flow, and watched the plant start and cool. Find out who closed it so it doesn't happen again.",
  "ch-cw-pump": "The motor on the pump that sends water to the cooling tower had burned out, so the chiller couldn't get rid of its heat and wouldn't start. I replaced the pump motor and watched the plant start and cool.",
  "ch-strainer": "The screen that catches dirt in the water going to the cooling tower was clogged, so too little water reached the chiller to carry its heat away. I cleaned it out and watched the chiller cool the building. It should be cleaned a couple of times a season.",
  "ch-tower-fan": "The fan on top of the cooling tower had burned out, so the tower couldn't cool its water and the chiller couldn't keep up. I replaced the fan motor and watched the plant cool the building.",
  "ch-bypass": "The valve that keeps the cooling tower's water from getting too cold in winter was stuck, so the water came back ice cold and the chiller iced itself up. I repaired the valve, let it thaw, and watched it run. We'll check it again before the next cold snap.",
  "ch-cond-tubes": "The tubes inside the chiller that hand its heat to the tower water were lined with scale, so the heat couldn't get out and it couldn't keep up. I cleaned the tubes and watched it cool the building. Better water treatment will keep the scale from coming back.",
  "ch-charge": "Your chiller was low on refrigerant because of a leak. I found and fixed the leak, filled it back to the right amount, and watched it cool the building. Call us if it starts running warm again.",
  "ch-evap-tubes": "The tubes inside the chiller where the building's water gets cooled were coated with sludge, so the cold couldn't get through. I cleaned the tubes and watched it cool the building. The water treatment for the loop needs a look too.",
  "ch-oil-pump": "The pump that oils the chiller's big motor had failed, so the chiller wouldn't start without oil. I replaced the oil pump and watched it start and run.",
  "ch-oil-filter": "The oil filter was clogged, so the oil couldn't get through fast enough and the chiller wouldn't start. I changed the filter and the oil, and watched it start and run. We'll change it on schedule from now on.",
  "ch-oil-heater": "The heater that keeps the chiller's oil warm had burned out, so the oil was too cold and the chiller kept waiting for it to warm up. I replaced the heater, let the oil warm, and watched it start.",
  "ch-motor": "The line that cools the chiller's big motor was blocked, so the motor overheated and the chiller shut itself off. I cleared the blockage and watched it run cool. Call us if it trips again.",
  "ch-lcw-sensor": "The sensor that reads the temperature of the cold water leaving the chiller had failed, so the chiller couldn't tell what it was doing and shut down. I replaced the sensor and watched it cool.",
  "ch-evap-xducer": "The sensor that reads the chiller's pressure had failed, so the chiller couldn't protect itself and shut down. I replaced the sensor and watched it start and run.",
  "ch-vanes": "The part that opens and closes the chiller's inlet to set how hard it works had failed, stuck partway open, so the chiller wouldn't start. I replaced it and watched the chiller start and cool.",
};

const NAMED: Readonly<Record<ChDiagnosis, RegExp>> = {
  mainOff: /switch|power/, ctrlFuse: /fuse/, phaseReversed: /swap|backward/, phaseLost: /fuse/, lowLine: /utility|low/,
  chwPump: /pump/, chwSwitch: /switch/, chwValve: /valve/, cwPump: /pump/, strainer: /screen|clog|strainer/, towerFan: /fan/, bypass: /valve/, condTubes: /tubes|scale/,
  lowCharge: /refrigerant|leak/, evapTubes: /tubes|sludge/, oilPump: /oil pump/, oilFilter: /filter/, oilHeater: /heater/, motorCooling: /motor|cool/,
  lcwSensor: /sensor/, evapTransducer: /sensor/, vanes: /inlet|part/,
};
const DID = /replac|clean|clear|fix|repair|reset|opened|swapp|switched|changed|filled|let it|found|thaw|written/;
const NEXT = /check|watch|call (me|us)|keep|let us know|schedule|look/;
const SHOP = /\b(psig?|psid|ohms?|volts?|amps?|approach|evaporator|condenser|compressor|centrifugal|transducer|thermistor|guide vanes?|pic6|alarm \d+|alert \d+|r-?134a|phase|rotation|lift|kw|tons?)\b/gi;

export function chReadBack(words: string, answer: ChDiagnosis): Told {
  const t = words.toLowerCase();
  return { named: NAMED[answer].test(t), did: DID.test(t), next: NEXT.test(t), shop: [...new Set((words.match(SHOP) ?? []).map((w) => w.toLowerCase()))] };
}

export const CH_THANKS_ASK = "The supply water's coming down already, and the building engineer just called to say the air's getting cold. Thank you! What was wrong with it?";
export const CH_THANKS_DONE = "Thanks for walking me through it. I'll pass that along.";
