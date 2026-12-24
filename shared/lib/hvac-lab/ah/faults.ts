/**
 * The air handler's service calls: a change to the parts and the day, nothing else (the unit works out every reading,
 * alarm and symptom). `why` is what the technician learns; `fix` is the repair. Every call is a school's air handler,
 * on a hot summer afternoon, a mild spring day or a winter morning.
 */
import { AH_CONTROLS, type AhControls, type AhParts, GOOD_AH } from "@/shared/lib/hvac-lab/ah/unit";

export type AhSection = "power" | "fan" | "water" | "controls";

export const AH_SECTIONS: readonly { readonly id: AhSection; readonly title: string; readonly text: string }[] = [
  { id: "power", title: "Power, drive and safeties", text: "The 24 V control power, the fan's drive, and the freezestat and smoke detector that stop it." },
  { id: "fan", title: "Fan and airflow", text: "The belt, the filters, the fan-proving switch and the duct static pressure." },
  { id: "water", title: "Coils and water", text: "Both valves and their actuators, the strainer, and the water the plants send." },
  { id: "controls", title: "Dampers and sensors", text: "The outdoor air damper and the controller's temperature sensors." },
];

export type AhDiagnosis =
  | "ctrlBreaker" | "driveOff" | "phaseLost" | "speedLead" | "smoke" | "freezestat"
  | "belt" | "filters" | "proofTube" | "staticTube" | "staticXducer"
  | "chwActuator" | "chwLeak" | "hwActuator" | "hwLeak" | "plantWarm" | "strainer"
  | "damperActuator" | "oaLinkage" | "satSensor" | "matSensor" | "oatSensor";

export const AH_DIAGNOSES: Readonly<Record<AhDiagnosis, { readonly label: string; readonly group: string }>> = {
  ctrlBreaker: { label: "24 V transformer's breaker tripped", group: "Power, drive and safeties" },
  driveOff: { label: "Drive left in Off at its keypad", group: "Power, drive and safeties" },
  phaseLost: { label: "A drive input fuse blown", group: "Power, drive and safeties" },
  speedLead: { label: "Speed signal lead broken", group: "Power, drive and safeties" },
  smoke: { label: "Duct smoke detector in alarm", group: "Power, drive and safeties" },
  freezestat: { label: "Freezestat failed", group: "Power, drive and safeties" },
  belt: { label: "Fan belt broken", group: "Fan and airflow" },
  filters: { label: "Filters loaded", group: "Fan and airflow" },
  proofTube: { label: "Fan-proving switch tube off", group: "Fan and airflow" },
  staticTube: { label: "Duct static tube off", group: "Fan and airflow" },
  staticXducer: { label: "Duct static transducer failed", group: "Fan and airflow" },
  chwActuator: { label: "Chilled water valve actuator", group: "Coils and water" },
  chwLeak: { label: "Chilled water valve leaking by", group: "Coils and water" },
  hwActuator: { label: "Hot water valve actuator", group: "Coils and water" },
  hwLeak: { label: "Hot water valve leaking by", group: "Coils and water" },
  plantWarm: { label: "Chiller plant sending warm water", group: "Coils and water" },
  strainer: { label: "Chilled water strainer plugged", group: "Coils and water" },
  damperActuator: { label: "Outdoor air damper actuator", group: "Dampers and sensors" },
  oaLinkage: { label: "Outdoor air damper linkage slipped", group: "Dampers and sensors" },
  satSensor: { label: "Supply air sensor", group: "Dampers and sensors" },
  matSensor: { label: "Mixed air sensor", group: "Dampers and sensors" },
  oatSensor: { label: "Outdoor air sensor", group: "Dampers and sensors" },
};

/** The day: the outdoor air, the building's load, and the rooms when the tech arrives. */
export type AhDay = Required<Pick<AhControls, "oatF" | "load" | "startZoneF">>;
export const SUMMER = (more: Partial<AhDay> = {}): AhDay => ({ oatF: 92, load: 0.8, startZoneF: 77, ...more });
export const MILD = (more: Partial<AhDay> = {}): AhDay => ({ oatF: 58, load: 0.55, startZoneF: 74, ...more });
export const WINTER = (more: Partial<AhDay> = {}): AhDay => ({ oatF: -10, load: 0.35, startZoneF: 70, ...more });

export type AhFault = {
  readonly id: string;
  readonly name: string;
  readonly section: AhSection;
  readonly answer: AhDiagnosis;
  readonly level: 1 | 2 | 3;
  readonly day: AhDay;
  readonly parts: Partial<AhParts>;
  readonly fix: string;
  readonly why: string;
};

export const AH_FAULTS: readonly AhFault[] = [
  // Power, drive and safeties
  { id: "ah-24v", name: "The 24 V transformer's breaker has tripped", section: "power", answer: "ctrlBreaker", level: 1, day: SUMMER(), parts: { ctrlBreaker: true },
    fix: "Find the short (a chafed actuator lead), repair it, reset the breaker.", why: "The controller is dark and every actuator has sprung to its fail position. The drive has 480, the transformer's primary has 480, and its secondary has nothing: its built-in breaker has tripped." },
  { id: "ah-drive-off", name: "The drive was left in Off", section: "power", answer: "driveOff", level: 1, day: SUMMER(), parts: { driveOff: true },
    fix: "Put the drive back in Auto (and find out who stopped it).", why: "The controller starts the fan and gets no status: fan failure. The drive has its start (24 V on DI1) and its interlock (24 V on DI4), but its keypad says Off: someone pressed Off and walked away." },
  { id: "ah-phase", name: "A drive input fuse has blown", section: "power", answer: "phaseLost", level: 2, day: SUMMER(), parts: { phaseLost: true },
    fix: "Find why it blew, then replace the fuse.", why: "Fault 3130, input phase loss: the drive trips seconds after every start. The disconnect's line side has 480 on all three, but the third fuse's load side is dead." },
  { id: "ah-speed-lead", name: "The speed signal lead has broken", section: "power", answer: "speedLead", level: 2, day: SUMMER(), parts: { openWires: ["speedLead"] },
    fix: "Repair the speed signal lead.", why: "Fault 80A0, AI supervision: the drive sees no speed signal. The controller puts out its 2 to 10 volts, but the drive's AI1 reads nothing: the lead between them is broken." },
  { id: "ah-smoke", name: "The duct smoke detector is in alarm", section: "power", answer: "smoke", level: 2, day: SUMMER(), parts: { smoke: true },
    fix: "Clean the detector's chamber (or replace its head), reset it at the detector, and tell the fire alarm company.", why: "The drive's start interlock is open, so the fan never runs. Walking the safety string: 24 V across the smoke detector's contact. Its alarm light is latched on, its chamber full of dust." },
  { id: "ah-freezestat", name: "The freezestat has failed", section: "power", answer: "freezestat", level: 3, day: MILD(), parts: { freezestatFailed: true },
    fix: "Replace the freezestat.", why: "Low limit tripped on a 58 degree day, and it won't reset. The air at the coil is warm; the freezestat's contact is open anyway: its capillary has lost its charge." },

  // Fan and airflow
  { id: "ah-belt", name: "The fan belt has broken", section: "fan", answer: "belt", level: 1, day: SUMMER(), parts: { beltBroken: true },
    fix: "Replace the belts (as a set) and check the sheaves' alignment.", why: "The drive runs the motor, but the fan never proves and the controller shuts it down. The motor draws only its no-load amps, about a third of its nameplate at any speed: it is turning nothing. The belts are lying in the bottom of the fan section." },
  { id: "ah-filters", name: "The filters are loaded", section: "fan", answer: "filters", level: 1, day: SUMMER(), parts: { filters: 0.35 },
    fix: "Change the filters.", why: "Filter dirty, and the fan runs flat out without making its static. The gauge across the filters reads far past the 1 inch they should be changed at." },
  { id: "ah-proof-tube", name: "The fan-proving switch's tube came off", section: "fan", answer: "proofTube", level: 2, day: SUMMER(), parts: { proofTubeOff: true },
    fix: "Put the tube back on its fitting.", why: "Fan failure, but the fan was turning and moving air: normal amps, and pressure across the fan. The proving switch never closes: its tube is hanging loose." },
  { id: "ah-static-tube", name: "The duct static tube came off the transducer", section: "fan", answer: "staticTube", level: 2, day: SUMMER(), parts: { staticTubeOff: true },
    fix: "Put the tube back on the transducer's high port.", why: "The controller reads zero static, so it drives the fan to full speed: the duct runs far above its 1.5 inches and the diffusers roar. A manometer at the tap shows the real pressure. The transducer's tube is off." },
  { id: "ah-static-xducer", name: "The duct static transducer has failed", section: "fan", answer: "staticXducer", level: 3, day: SUMMER(), parts: { staticPegged: true },
    fix: "Replace the transducer.", why: "The controller reads 5 inches of static (the top of the transducer's range), so it holds the fan at minimum. A manometer at the same tap reads well under an inch. The transducer puts out a full 10 volts with its tube on." },

  // Coils and water
  { id: "ah-chw-actuator", name: "The chilled water valve's actuator has failed", section: "water", answer: "chwActuator", level: 1, day: SUMMER(), parts: { chwActuatorDead: true },
    fix: "Replace the actuator.", why: "Supply air too warm with the cooling valve commanded fully open: 10 volts on its command wire, 24 volts on its power, and its feedback stays at 2 volts. The valve never moves; no water flows through the coil." },
  { id: "ah-chw-leak", name: "The chilled water valve is leaking by", section: "water", answer: "chwLeak", level: 3, day: MILD(), parts: { chwLeak: 0.3 },
    fix: "Replace the valve's seat (or the valve).", why: "On a mild day with the cooling valve shut, the coil still cools: the air leaves it colder than it came in, so the controller heats to hold 55. Heating and cooling at once. Water still flows through the 'closed' valve." },
  { id: "ah-hw-actuator", name: "The hot water valve's actuator has failed", section: "water", answer: "hwActuator", level: 2, day: WINTER(), parts: { hwActuatorDead: true },
    fix: "Replace the actuator.", why: "Supply air too cold on a winter morning with the heating valve commanded open: 10 volts on its command, feedback stuck at 2. The preheat coil adds nothing." },
  { id: "ah-hw-leak", name: "The hot water valve is leaking by", section: "water", answer: "hwLeak", level: 3, day: SUMMER(), parts: { hwLeak: 0.35 },
    fix: "Replace the valve's seat (or the valve).", why: "Supply air too warm with the cooling valve at 100%. The heating valve says closed, but the air leaves the preheat coil much warmer than it entered: hot water is leaking through." },
  { id: "ah-plant-warm", name: "The chiller plant is sending warm water", section: "water", answer: "plantWarm", level: 2, day: SUMMER(), parts: { chwSupplyF: 58 },
    fix: "Nothing at this unit: the chiller plant needs a look.", why: "Supply air too warm with the cooling valve wide open and the water flowing. The water reaching the coil is 58 degrees, not 44: the problem is at the chiller plant." },
  { id: "ah-strainer", name: "The chilled water strainer is plugged", section: "water", answer: "strainer", level: 2, day: SUMMER(), parts: { strainer: 0.25 },
    fix: "Clean the strainer.", why: "Supply air too warm with the cooling valve fully open (its feedback agrees), and the water comes back far warmer than it should: too little is flowing. The strainer ahead of the valve is packed." },

  // Dampers and sensors
  { id: "ah-damper-actuator", name: "The outdoor air damper's actuator has failed", section: "controls", answer: "damperActuator", level: 2, day: MILD(), parts: { damperActuatorDead: true },
    fix: "Replace the actuator.", why: "On a 58 degree day the economizer commands the outdoor air fully open, but its feedback says closed: the mixed air is all return air. The actuator has 24 volts and its 10 volt command; its spring holds the blades shut." },
  { id: "ah-oa-linkage", name: "The outdoor air damper's linkage slipped", section: "controls", answer: "oaLinkage", level: 3, day: WINTER(), parts: { oaLinkageSlipped: true },
    fix: "Reset the damper's crank on its shaft and tighten it (and set the blades' stroke).", why: "Low limit trips minutes after every start on a winter morning. The mixed air is nearly outdoor air though the actuator and its feedback say 30%: the crank has slipped on the shaft and the blades hang wide open." },
  { id: "ah-sat-sensor", name: "The supply air sensor has failed", section: "controls", answer: "satSensor", level: 1, day: SUMMER(), parts: { satOpen: true },
    fix: "Replace the sensor.", why: "The controller reads -40 for its supply air, so it heats with everything it has: the supply air is hot. The sensor reads open." },
  { id: "ah-mat-sensor", name: "The mixed air sensor reads warm", section: "controls", answer: "matSensor", level: 3, day: WINTER(), parts: { matLeakOhms: 8000 },
    fix: "Replace the sensor and seal its box.", why: "Low limit trips on a winter morning. The controller thinks the mixed air is warm, so its economizer opens the outdoor air wide. Its ohms match a warm reading, while a thermometer in the mixed air reads near freezing: water in the sensor's box." },
  { id: "ah-oat-sensor", name: "The outdoor air sensor reads cold", section: "controls", answer: "oatSensor", level: 3, day: SUMMER(), parts: { oatSeriesOhms: 12000 },
    fix: "Repair the corroded splice (or replace the sensor).", why: "On a 92 degree afternoon the controller thinks it's about 50 outside, so its economizer opens the outdoor air wide and the coil can't keep up. Its ohms read high for the real temperature: a corroded splice." },
];

export function ahPartsFor(fault: AhFault | null): AhParts {
  return fault ? { ...GOOD_AH, ...fault.parts } : GOOD_AH;
}
export const ahCallNumber = (id: string) => AH_FAULTS.findIndex((f) => f.id === id) + 1;
export const ahFaultById = (id: string) => AH_FAULTS.find((f) => f.id === id);
export const ahDayControls = (f: AhFault): AhControls => ({ ...AH_CONTROLS, ...f.day });
