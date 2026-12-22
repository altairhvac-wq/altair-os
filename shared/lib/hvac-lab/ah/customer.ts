/**
 * The school whose air handler is acting up: what the custodian or the facilities person says when they call, and what a
 * good technician tells them afterward. The complaint never names the part: it is what someone notices in the classrooms,
 * at the vents and on the unit's screen (the air handler checker holds each one against what the unit does). Text only
 * until the owner approves the unit.
 *
 * Pure module.
 */
import { type AhDiagnosis, type AhFault, ahCallNumber } from "@/shared/lib/hvac-lab/ah/faults";
import type { Caller, Told } from "@/shared/lib/hvac-lab/kit";

export type AhSymptom = "dark" | "wontRun" | "runsThenTrips" | "weakAir" | "roaring" | "warm" | "cold" | "fighting" | "stuffy";

export const AH_SYMPTOM: Readonly<Record<AhDiagnosis, AhSymptom>> = {
  ctrlBreaker: "dark",
  driveOff: "wontRun", phaseLost: "wontRun", speedLead: "wontRun", smoke: "wontRun", freezestat: "wontRun", belt: "wontRun", proofTube: "wontRun",
  oaLinkage: "runsThenTrips", matSensor: "runsThenTrips",
  filters: "weakAir", staticXducer: "weakAir",
  staticTube: "roaring",
  chwActuator: "warm", hwLeak: "warm", plantWarm: "warm", strainer: "warm", satSensor: "warm", oatSensor: "warm",
  hwActuator: "cold",
  chwLeak: "fighting",
  damperActuator: "stuffy",
};

/** Different people say the same thing differently. Every way here is true of every fault with that symptom. */
export const AH_SAYS: Readonly<Record<AhSymptom, readonly string[]>> = {
  dark: ["No air is coming out of the vents anywhere, and the air handler's little screen in the mechanical room is completely dark.", "The whole wing has no air. I went up to the unit and its screen is blank."],
  wontRun: ["The air handler won't run. Its screen shows an alarm, and when we reset it the alarm just comes right back.", "There's no air coming out of the vents. The unit's screen has an alarm on it, and it won't start."],
  runsThenTrips: ["It started up fine this morning, ran a minute or two, then shut itself off with an alarm. It does it again every time we reset it.", "Every time we start it, it runs for a little while, then trips off on an alarm."],
  weakAir: ["There's hardly any air coming out of the vents, especially in the classrooms at the far end of the hall.", "The air coming out of the vents is weak. You can barely feel it in the rooms at the end of the building."],
  roaring: ["The vents are roaring and whistling, and the classroom doors are hard to pull shut.", "It sounds like a jet in the classrooms. The air is blasting out of the vents and the doors whistle."],
  warm: ["The classrooms are getting hot, and the air coming out of the vents isn't cold.", "It's warm all over the building, and what's coming out of the vents feels like room air."],
  cold: ["It's cold in the classrooms this morning, and the air coming out of the vents feels chilly.", "The teachers are wearing coats. The air from the vents is cold."],
  fighting: ["Our building system shows the unit heating and cooling at the same time, and the energy bill jumped.", "The building's fine, but the energy manager says that unit has been heating and cooling at once for weeks."],
  stuffy: ["The classrooms feel stuffy and close, and the cooling's been running all day even though it's nice out.", "It's a beautiful day and the rooms feel stale and stuffy. The teachers say they get headaches by noon."],
};

export function ahComplaint(fault: AhFault): string {
  const all = AH_SAYS[AH_SYMPTOM[fault.answer]];
  return all[[...fault.id].reduce((h, ch) => h + ch.charCodeAt(0), 0) % all.length];
}

const NAMES = ["Dale", "Rosa", "Kevin", "Mei", "Hank", "Trish", "Omar", "Judy", "Wes", "Carmen", "Luis", "Bonnie"] as const;
const PLACES = [
  "Middle school, the air handler in the mechanical room above the gym",
  "Elementary school, the classroom wing's air handler in the penthouse",
  "High school, the science wing's air handler in the basement mechanical room",
] as const;
const TIMES = ["6:20 AM", "7:05 AM", "9:40 AM", "12:15 PM", "2:30 PM"] as const;
const EXTRA = ["The kids are in class until three.", "How soon can somebody get here?", "It was fine on Friday.", "The principal is asking me every half hour."] as const;

function opening(fault: AhFault): string {
  if (fault.day.oatF >= 80) return "It's a hot one, and our classroom wing's air handler has a problem.";
  if (fault.day.oatF < 32) return "It's bitter cold this morning, and our air handler is giving us trouble.";
  return "It's a nice day out, but something's not right with our air handler.";
}

export function ahCallerFor(fault: AhFault): Caller {
  const n = ahCallNumber(fault.id);
  const extra = n % 3 === 0 ? null : EXTRA[(n * 5) % EXTRA.length];
  return {
    name: NAMES[n % NAMES.length],
    dispatch: `Dispatch, ${TIMES[(n * 3) % TIMES.length]}: air handler problem, 8,500 cfm VAV unit. ${PLACES[(n * 7) % PLACES.length]}.`,
    lines: [opening(fault), ahComplaint(fault), ...(extra ? [extra] : [])],
  };
}

/** One way to explain each repair: what was wrong, what was done, what comes next. No shop talk. */
export const AH_SAY: Readonly<Record<string, string>> = {
  "ah-24v": "A worn wire on one of the unit's valve motors had rubbed through and shorted, which tripped the breaker that powers all of the unit's controls. I repaired the wire, reset the breaker, and watched the unit start and cool. We'll check that wire's route at the next visit.",
  "ah-drive-off": "Someone had switched the fan's speed control off at its own keypad, so the unit's controls couldn't start the fan. I set it back to automatic, watched the fan start and the air come up, and showed your custodian how to check it.",
  "ah-phase": "One of the three fuses feeding the fan's speed control had blown, so it shut itself down every time it tried to run. I found the cause, replaced the fuse, and watched the fan run. Call us if it trips again.",
  "ah-speed-lead": "The wire that tells the fan how fast to run had been pinched in a cabinet door and cut, so the fan's speed control refused to run. I repaired and rerouted the wire and watched the fan start and settle.",
  "ah-smoke": "The smoke detector in the unit's ductwork was full of dust and set itself off, and it shuts the fan down for safety. I cleaned it, reset it, and watched the unit run. Let your fire alarm company know it went off; they'll want to test it.",
  "ah-freezestat": "The safety that stops the unit if the coil is about to freeze had failed, so it kept shutting the unit down even on a warm day. I replaced it, tested it, and watched the unit run. Call us if it trips again.",
  "ah-belt": "The belts that turn the fan had worn out and snapped, so the motor ran but the fan didn't. I put on a new set, lined everything up, and watched the air come back. We'll check them at every filter change.",
  "ah-filters": "The air filters were so loaded with dirt that the fan couldn't push enough air through them. I changed them and watched the air come back to the far rooms. They should be changed every quarter; we can put that on a schedule.",
  "ah-proof-tube": "A small tube on the switch that tells the controls the fan is running had come off, so the controls thought the fan had failed and shut it down. I put it back on, secured it, and watched the unit run. Call us if it shuts off again.",
  "ah-static-tube": "A small tube that lets the controls measure the air pressure in the ductwork had come off, so the controls thought there was no pressure and ran the fan flat out. I reconnected it and watched the fan slow to normal and the roaring stop.",
  "ah-static-xducer": "The part that measures the air pressure in the ductwork had failed and told the controls the pressure was sky high, so the fan crawled along. I replaced it and watched the air come back to the far rooms.",
  "ah-chw-actuator": "The motor that opens the cold water valve for the cooling coil had failed, so the valve stayed shut and no cooling got through. I replaced it and watched the air coming out of the vents get cold again.",
  "ah-chw-leak": "The cold water valve for the cooling coil wasn't closing all the way, so the unit was cooling when it shouldn't and heating to make up for it. I replaced the valve's worn seat and watched the heating shut off. Your energy bill should come back down.",
  "ah-hw-actuator": "The motor that opens the hot water valve for the heating coil had failed, so the heat never got through and the air stayed cold. I replaced it and watched the air warm up. Call us if the rooms don't come back up by lunch.",
  "ah-hw-leak": "The hot water valve for the heating coil wasn't closing all the way, so the unit was heating the air while it tried to cool it. I replaced the valve's worn seat and watched the air coming out of the vents get cold.",
  "ah-plant-warm": "Your air handler is fine. The water coming to it from the chiller plant is too warm to cool the building. I've written down what I found; the chiller plant needs a look next, and we can do that today.",
  "ah-strainer": "The screen that catches dirt in the cold water line to the cooling coil was clogged, so too little cold water got through. I cleaned it and watched the air get cold again. It should be checked once a year.",
  "ah-damper-actuator": "The motor that opens the fresh air damper had failed, so no outside air was coming in. That's why the rooms felt stuffy. I replaced it and watched it open. The rooms should feel fresher within the hour.",
  "ah-oa-linkage": "The arm that connects the fresh air damper to its motor had slipped, so the damper hung wide open and let in freezing air, which tripped the unit's freeze safety. I reset the arm, tightened it, and watched it run through the cold morning. We'll check it again on the next cold snap.",
  "ah-sat-sensor": "The temperature sensor in the air leaving the unit had broken, so the controls thought the air was freezing and kept heating it. I replaced the sensor and watched the air coming out of the vents get cold again.",
  "ah-mat-sensor": "Water had gotten into the box of a temperature sensor, so it told the controls the air was warm when it was freezing. The controls opened the fresh air wide and the unit's freeze safety tripped. I replaced the sensor, sealed its box, and watched it run through the cold morning.",
  "ah-oat-sensor": "The outdoor temperature sensor's wiring had corroded, so the controls thought it was cool outside and pulled in hot outdoor air. I repaired the wiring and watched the unit close the fresh air back down and the air get cold again.",
};

const NAMED: Readonly<Record<AhDiagnosis, RegExp>> = {
  ctrlBreaker: /breaker|wire/, driveOff: /keypad|switched the fan|speed control/, phaseLost: /fuse/, speedLead: /wire/, smoke: /smoke detector/, freezestat: /freeze/,
  belt: /belts?/, filters: /filters?/, proofTube: /tube/, staticTube: /tube/, staticXducer: /measures the air pressure|part/,
  chwActuator: /motor/, chwLeak: /valve/, hwActuator: /motor/, hwLeak: /valve/, plantWarm: /chiller plant/, strainer: /screen|clog/,
  damperActuator: /motor|damper/, oaLinkage: /arm|damper/, satSensor: /sensor/, matSensor: /sensor/, oatSensor: /sensor|wiring/,
};
const DID = /replac|clean|repair|reset|reconnect|changed|put (it )?back|put on|set it back|written|tightened|found/;
const NEXT = /check|watch|call (me|us)|schedule|let .* know|next|should/;
const SHOP = /\b(volts?|amps?|ohms?|hz|vfd|vav|static|thermistor|actuator|economizer|transducer|cfm|setpoint|ddc|bacnet|interlock|capillary|freezestat|di\d|ai\d|ao\d|3130|80a0)\b/gi;

export function ahReadBack(words: string, answer: AhDiagnosis): Told {
  const t = words.toLowerCase();
  return { named: NAMED[answer].test(t), did: DID.test(t), next: NEXT.test(t), shop: [...new Set((words.match(SHOP) ?? []).map((w) => w.toLowerCase()))] };
}

export const AH_THANKS_ASK = "I can feel the air coming back already, and the teachers are happy. Thank you! What was wrong with it?";
export const AH_THANKS_DONE = "Thanks for explaining it. I'll let the principal know.";
