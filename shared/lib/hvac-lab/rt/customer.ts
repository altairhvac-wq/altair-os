/**
 * The building's facilities manager calls about the rooftop unit: what they say, and what a good technician tells them
 * afterward. The complaint never names the part: it is what someone running the building would notice or see on their
 * building automation screen (the rooftop checker holds each one against what the unit shows when the tech arrives).
 * Text only until the owner approves the unit.
 *
 * Pure module.
 */
import { type RtDiagnosis, type RtFault, rtCallNumber } from "@/shared/lib/hvac-lab/rt/faults";
import type { Caller, Told } from "@/shared/lib/hvac-lab/kit";

export type RtSymptom = "noAir" | "warmAir" | "weakAir" | "roaring" | "cantKeepUp" | "onAndOff" | "energy" | "alarmRunning";

export const RT_SYMPTOM: Readonly<Record<RtDiagnosis, RtSymptom>> = {
  phaseReversed: "noAir", lostLeg: "noAir", lowShort: "noAir", estop: "noAir", belt: "noAir", motorGround: "noAir", drain: "noAir",
  datSensor: "warmAir", contactorCoil: "warmAir", hpc: "warmAir", lowCharge: "onAndOff", leak: "warmAir", leakSensor: "warmAir",
  fireDamper: "weakAir", filters: "weakAir",
  staticTube: "roaring",
  compLocked: "cantKeepUp", compLead: "cantKeepUp", condFan: "cantKeepUp", overcharge: "cantKeepUp", drier: "cantKeepUp", evapCoil: "cantKeepUp",
  dirtyCondenser: "onAndOff",
  actuator: "energy", oatSensor: "energy",
  welded: "alarmRunning",
};

/** Different people say the same thing differently. Every way here is true of every fault with that symptom. */
export const RT_SAYS: Readonly<Record<RtSymptom, readonly string[]>> = {
  noAir: ["Nothing's coming out of the vents in the whole wing the rooftop unit serves. No air at all.", "The big unit on the roof has stopped. No air from any of the diffusers on its side of the building."],
  warmAir: ["Air is coming out of the vents, but it's not cold. The building keeps getting warmer.", "The fan's running, I can feel air, but it's room temperature air."],
  weakAir: ["There's barely any air coming out of the vents, and the far end of the building is getting warm.", "The air from the diffusers is weak. You can hardly feel it in the back offices."],
  roaring: ["The ceiling diffusers are roaring and the boxes above the ceiling are whistling. People are complaining about the noise.", "It's loud: the air is roaring out of the vents and something above the ceiling whistles."],
  cantKeepUp: ["It's cooling, but it can't keep up. By mid-afternoon it's 78 in here.", "The building gets warmer every afternoon. The unit runs all day and never catches up."],
  onAndOff: ["It cools for a while, then quits, then comes back a while later. Over and over.", "The cooling keeps cutting out. It runs, stops for a long time, then starts again."],
  energy: ["The building's comfortable, but our energy dashboard flagged the rooftop unit: it's running its cooling on a cool morning.", "Nothing's wrong inside, but the building automation shows mechanical cooling on when it's only in the 50s outside."],
  alarmRunning: ["The building automation shows an alarm on the rooftop unit, but it's still running. I don't know if I should shut it off.", "There's an alarm on the BAS screen for the rooftop unit, and it's still cooling."],
};

export function rtComplaint(fault: RtFault): string {
  const all = RT_SAYS[RT_SYMPTOM[fault.answer]];
  return all[[...fault.id].reduce((h, ch) => h + ch.charCodeAt(0), 0) % all.length];
}

const NAMES = ["Dana", "Marcus", "Priya", "Glen", "Rosa", "Kent", "Alicia", "Ben", "Teresa", "Omar", "Holly", "Vince"] as const;
const OPEN: readonly { readonly time: string; readonly open: (inside: number, outside: number) => string }[] = [
  { time: "7:15 AM", open: (t, o) => `I'm the facilities manager. It's ${o} out and already ${t} in the building.` },
  { time: "10:40 AM", open: (t) => `This is building maintenance. It's ${t} inside and the setpoint is 72.` },
  { time: "1:20 PM", open: (t, o) => `It's ${o} today, and the building's at ${t}. We've got people in here all afternoon.` },
  { time: "3:50 PM", open: (t) => `Facilities here. The building's at ${t} and climbing.` },
];
const PLACES = [
  "County library, one 40-ton rooftop unit, VAV boxes",
  "Two-story office building, 40-ton rooftop unit, VAV",
  "Middle school's library and media wing, 40-ton rooftop unit, VAV",
] as const;
const EXTRA = ["We have a building automation system, but nobody here knows it well.", "Can you get someone out today?", "It was fine yesterday.", "The roof access is the hatch by the stairwell."] as const;

export function rtCallerFor(fault: RtFault): Caller {
  const n = rtCallNumber(fault.id);
  const { day } = fault;
  const o = OPEN[(n * 3) % OPEN.length];
  const extra = n % 3 === 0 ? null : EXTRA[(n * 5) % EXTRA.length];
  return {
    name: NAMES[n % NAMES.length],
    dispatch: `Dispatch, ${o.time}: rooftop unit, ${RT_SYMPTOM[fault.answer] === "energy" ? "running when it shouldn't" : "cooling problem"}. ${PLACES[(n * 7) % PLACES.length]}.`,
    lines: [o.open(day.insideF, day.outdoorF), rtComplaint(fault), ...(extra ? [extra] : [])],
  };
}

/** One way to explain each repair to a facilities manager: what was wrong, what was done, what comes next. */
export const RT_SAY: Readonly<Record<string, string>> = {
  "rt-phase": "The power company's work this week swapped two of the three power lines feeding the unit, so it ran its power checker and refused to start: the compressors would have run backward. I swapped them back at the unit and checked that everything runs the right way. If the utility works on that line again, have the unit checked.",
  "rt-leg": "The unit lost one of its three power lines: a fuse in the building's switch for the unit had blown. I found why, replaced the fuse and checked the unit. Let us know if it blows again.",
  "rt-24v-short": "A control wire inside the unit had rubbed through on a sharp edge and shorted, which tripped the breaker for the unit's controls. I repaired and protected the wire, reset the breaker and checked the unit.",
  "rt-estop": "The shutdown wire from your fire alarm panel to the unit was cut where the roofers worked, so the unit thought the fire alarm had tripped. I repaired the wire and checked the unit. Have your fire alarm company test that shutdown.",
  "rt-belt": "The belt that drives the supply fan had broken, so the unit shut itself down. I replaced it, checked the pulleys, reset the alarm and checked the airflow. Belts should be checked at every maintenance visit.",
  "rt-ground": "The supply fan motor's insulation had broken down, so the fan's drive shut it off to protect itself. I replaced the motor and checked the drive and the airflow.",
  "rt-fire-damper": "A fire damper in the main duct had dropped shut, so almost no air got to the building. I found it, replaced its fusible link, reopened it and checked the airflow. Have it inspected with your other fire dampers.",
  "rt-tube": "The small tube the unit uses to sense duct pressure was kinked, so the unit thought it had almost no pressure and ran the fan flat out. That's the roaring. I replaced the tube and checked that the fan settles down.",
  "rt-actuator": "The motor that opens the outside air damper had failed, so on cool days the unit couldn't use outside air and ran its compressors instead. I replaced it and checked the damper. That should bring the energy use back down.",
  "rt-oat": "The unit's outdoor temperature sensor had failed, so it couldn't tell it was cool outside and used its compressors instead of outside air. I replaced the sensor and checked it.",
  "rt-dat": "The sensor that measures the air leaving the unit had failed, and without it the unit won't cool. I replaced it and checked the cooling.",
  "rt-coil": "One of the three compressors' switches had failed, so the unit locked out its cooling. I replaced the switch, reset the alarm and checked all three compressors.",
  "rt-welded": "The switch for the third compressor had stuck closed, so that compressor couldn't be shut off: that's what the alarm was about. I replaced the switch, reset the alarm and checked it shuts off properly.",
  "rt-hpc": "A safety switch on the second compressor had failed, so the unit locked out its cooling. I replaced the switch, reset the alarm and checked the compressors.",
  "rt-locked": "The second compressor had seized, so the unit was cooling with only part of its capacity. I'll quote replacing the compressor; until then the other two will carry it on milder days. Call us if it gets worse.",
  "rt-lead": "A power wire to the third compressor had burned off at the compressor, so it couldn't run and the unit couldn't keep up. I replaced the wire and terminal and checked the compressor.",
  "rt-charge": "The unit was low on refrigerant from a leak, so a safety kept shutting the cooling off. I found and fixed the leak, recharged it and checked the cooling.",
  "rt-drier": "The filter in the refrigerant line was plugged, so the unit couldn't move enough refrigerant to keep up. I replaced it and checked the cooling.",
  "rt-condenser": "The outdoor coil was packed with cottonwood and dirt, so the unit got too hot and its safety kept shutting the cooling off. I cleaned the coil and checked it. Have it cleaned every spring.",
  "rt-fan": "One of the four outdoor fans' motors had burned out, so the unit couldn't get rid of its heat on hot days. I replaced the motor and checked the cooling.",
  "rt-overcharge": "The unit had too much refrigerant in it, which made it work too hard. I removed the extra, set the charge right and checked the cooling.",
  "rt-filters": "The air filters were completely plugged, so very little air could get through. I replaced them and checked the airflow. Filters on a unit this size should be changed every few months.",
  "rt-evap": "The cooling coil inside the unit was caked with dirt, so air couldn't get through it well. I cleaned the coil and checked the airflow and cooling. Keep the filters changed so it stays clean.",
  "rt-drain": "The drain for the water the unit pulls out of the air was plugged, and a safety switch shut the unit off before it could overflow into the building. I cleared the drain and the trap and checked it. It should be flushed at every maintenance visit.",
  "rt-leak": "The unit's refrigerant leak sensor caught a real leak at the indoor coil and shut the cooling off, which is what it's supposed to do. I repaired the leak, recharged it and checked the sensor and the cooling.",
  "rt-leak-sensor": "The unit's refrigerant leak sensor had failed, and the unit shuts its cooling off when it can't trust the sensor. There was no leak. I replaced the sensor and checked the cooling.",
};

const NAMED: Readonly<Record<RtDiagnosis, RegExp>> = {
  phaseReversed: /power lines|swapped/, lostLeg: /power line|fuse/, lowShort: /wire|breaker/, estop: /shutdown|fire alarm|wire/,
  belt: /belt/, motorGround: /motor/, fireDamper: /fire damper|damper/, staticTube: /tube/,
  actuator: /damper|motor/, oatSensor: /sensor/, datSensor: /sensor/,
  contactorCoil: /switch/, welded: /switch/, hpc: /switch/, compLocked: /compressor/, compLead: /wire/,
  lowCharge: /refrigerant|leak/, drier: /filter/, dirtyCondenser: /coil/, condFan: /fan|motor/, overcharge: /refrigerant/,
  filters: /filter/, evapCoil: /coil/, drain: /drain/, leak: /leak/, leakSensor: /sensor/,
};
const DID = /replac|clean|clear|fix|repair|reset|swapped|reopened|recharged|removed|set the charge|quote|pulled|recover|added|changed|tighten|took out|put (it|in|back)/;
const NEXT = /check|call us|let us know|have (it|your|the)|should be|keep the|until then/;
const SHOP = /\b(psi|ohms?|volts?|amps?|contactor|proving|lockout|lpc|hpc|vfd|static pressure|rla|lra|superheat|subcool\w*|econ\w*|frostat|in\. w\.c\.|bas)\b/gi;

export function rtReadBack(words: string, answer: RtDiagnosis): Told {
  const t = words.toLowerCase();
  return { named: NAMED[answer].test(t), did: DID.test(t), next: NEXT.test(t), shop: [...new Set((words.match(SHOP) ?? []).map((w) => w.toLowerCase()))] };
}

export const RT_THANKS_ASK = "I can feel the difference already. What was wrong with it?";
export const RT_THANKS_DONE = "Thanks. I'll put that in the maintenance log.";
