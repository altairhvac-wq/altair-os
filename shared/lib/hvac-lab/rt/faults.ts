/**
 * The rooftop unit's service calls: a change to the parts and the day, nothing else (the unit works out every reading,
 * diagnostic and symptom). `why` is what the technician learns; `fix` is the repair. Every call is at a library or an
 * office building on a cooling day; the return air is the building's temperature.
 */
import { GOOD_RT, type RtParts } from "@/shared/lib/hvac-lab/rt/unit";

export type RtSection = "power" | "fan" | "economizer" | "compressors" | "refrigerant" | "air" | "safeties";

export const RT_SECTIONS: readonly { readonly id: RtSection; readonly title: string; readonly text: string }[] = [
  { id: "power", title: "Power and controls", text: "Three-phase power, the phase monitor, the 24 volt transformer and the shutdown input." },
  { id: "fan", title: "Supply fan and static", text: "The drive, the belt, duct static and what's in the duct." },
  { id: "economizer", title: "Economizer and sensors", text: "The outdoor air damper, its actuator, and the air sensors." },
  { id: "compressors", title: "Compressors and contactors", text: "Proving, contactors, safeties in the coil circuit, and the compressors." },
  { id: "refrigerant", title: "Refrigerant and condenser", text: "Gauges, superheat and subcooling, the drier, the condenser coil and fans." },
  { id: "air", title: "Filters and coil", text: "Pressure drops across the filters and the evaporator coil." },
  { id: "safeties", title: "Condensate and leak detection", text: "The overflow switch and the refrigerant leak sensor." },
];

export type RtDiagnosis =
  | "phaseReversed" | "lostLeg" | "lowShort" | "estop"
  | "belt" | "motorGround" | "fireDamper" | "staticTube"
  | "actuator" | "oatSensor" | "datSensor"
  | "contactorCoil" | "welded" | "hpc" | "compLocked" | "compLead"
  | "lowCharge" | "drier" | "dirtyCondenser" | "condFan" | "overcharge"
  | "filters" | "evapCoil"
  | "drain" | "leak" | "leakSensor";

export const RT_DIAGNOSES: Readonly<Record<RtDiagnosis, { readonly label: string; readonly group: string }>> = {
  phaseReversed: { label: "Phases reversed", group: "Power and controls" },
  lostLeg: { label: "A leg lost upstream", group: "Power and controls" },
  lowShort: { label: "24 V wire shorted to ground", group: "Power and controls" },
  estop: { label: "Shutdown loop open", group: "Power and controls" },
  belt: { label: "Broken belt", group: "Supply fan and static" },
  motorGround: { label: "Fan motor grounded", group: "Supply fan and static" },
  fireDamper: { label: "Fire damper closed", group: "Supply fan and static" },
  staticTube: { label: "Static sensor tube kinked", group: "Supply fan and static" },
  actuator: { label: "Economizer actuator failed", group: "Economizer and sensors" },
  oatSensor: { label: "Outdoor air sensor", group: "Economizer and sensors" },
  datSensor: { label: "Discharge air sensor", group: "Economizer and sensors" },
  contactorCoil: { label: "Contactor coil open", group: "Compressors and contactors" },
  welded: { label: "Contactor welded", group: "Compressors and contactors" },
  hpc: { label: "High pressure switch failed open", group: "Compressors and contactors" },
  compLocked: { label: "Compressor locked", group: "Compressors and contactors" },
  compLead: { label: "Compressor lead burned open", group: "Compressors and contactors" },
  lowCharge: { label: "Low charge (leak)", group: "Refrigerant and condenser" },
  drier: { label: "Filter drier restricted", group: "Refrigerant and condenser" },
  dirtyCondenser: { label: "Dirty condenser coil", group: "Refrigerant and condenser" },
  condFan: { label: "Condenser fan motor", group: "Refrigerant and condenser" },
  overcharge: { label: "Overcharged", group: "Refrigerant and condenser" },
  filters: { label: "Filters plugged", group: "Filters and coil" },
  evapCoil: { label: "Evaporator coil dirty", group: "Filters and coil" },
  drain: { label: "Condensate drain plugged", group: "Condensate and leak detection" },
  leak: { label: "Refrigerant leak at the coil", group: "Condensate and leak detection" },
  leakSensor: { label: "Leak sensor failed", group: "Condensate and leak detection" },
};

/** The day: outside, and the building's (return air) temperature, F. */
export type RtDay = { readonly outdoorF: number; readonly insideF: number };
const HOT: RtDay = { outdoorF: 92, insideF: 77 };
const SCORCHER: RtDay = { outdoorF: 100, insideF: 79 };
const WARM: RtDay = { outdoorF: 84, insideF: 76 };
const MILD: RtDay = { outdoorF: 58, insideF: 75 };

export type RtFault = {
  readonly id: string;
  readonly name: string;
  readonly section: RtSection;
  readonly answer: RtDiagnosis;
  readonly level: 1 | 2 | 3;
  readonly day: RtDay;
  readonly parts: Partial<RtParts>;
  readonly fix: string;
  readonly why: string;
};

export const RT_FAULTS: readonly RtFault[] = [
  // Power and controls
  { id: "rt-phase", name: "Two phases are reversed", section: "power", answer: "phaseReversed", level: 1, day: WARM, parts: { phaseReversed: true },
    fix: "Swap two legs at the unit's line side (not inside the unit), then check that the scrolls pump.", why: "208 on every pair of legs, but the phase monitor's red light is on and the controller shows Phase Monitor Status. The utility worked on the line this week: the rotation is backward, and a scroll running backward won't pump." },
  { id: "rt-leg", name: "A leg is lost upstream", section: "power", answer: "lostLeg", level: 2, day: HOT, parts: { lostLeg: true },
    fix: "Replace the blown fuse in the building's feeder switch, after finding why it blew.", why: "The controller is up (its transformer is on L1 and L2), but the phase monitor is red. L1 to L2 reads 208; L3 reads nothing to either. A fuse is out upstream." },
  { id: "rt-24v-short", name: "A 24 volt wire is rubbed through to the cabinet", section: "power", answer: "lowShort", level: 3, day: WARM, parts: { lowShorted: true },
    fix: "Repair and protect the economizer harness where it rubbed, then reset the transformer's breaker.", why: "208 at the disconnect, but the controller is dark: the transformer's breaker has tripped. Reset it and it trips again at once. Lift the economizer harness and it holds: a wire in it is rubbed through to the cabinet." },
  { id: "rt-estop", name: "The shutdown loop from the fire alarm is open", section: "power", answer: "estop", level: 2, day: HOT, parts: { openWires: ["estop"] },
    fix: "Repair the shutdown loop wire (and tell the fire alarm contractor what you found).", why: "The controller is up, says Emergency Stop, and nothing runs. Its shutdown input has no 24 volts back from the fire alarm panel's relay: the loop wire was cut where the roofers worked." },

  // Supply fan and static
  { id: "rt-belt", name: "The supply fan belt is broken", section: "fan", answer: "belt", level: 1, day: HOT, parts: { beltBroken: true },
    fix: "Replace the belt (check the sheaves' alignment), then reset the diagnostic.", why: "The drive started the motor and found it unloaded: Broken Belt and Supply Fan Failure, a manual reset. The motor spins; the wheel doesn't." },
  { id: "rt-ground", name: "The supply fan motor is grounded", section: "fan", answer: "motorGround", level: 3, day: WARM, parts: { motorGrounded: true },
    fix: "Replace the fan motor (check the leads to it first), then clear the drive.", why: "The drive faults the instant it starts: ground fault. With the power off and the motor's leads lifted at the drive, the motor reads a few hundred ohms to ground where it should be open." },
  { id: "rt-fire-damper", name: "A fire damper has closed in the supply duct", section: "fan", answer: "fireDamper", level: 3, day: HOT, parts: { fireDamperClosed: true },
    fix: "Find the closed fire damper (a fusible link let go), replace the link and reopen it.", why: "The alarm history shows a duct static high-limit trip. Now the drive crawls at about 36 Hz while holding its static setpoint: the duct is blocked, and very little air moves." },
  { id: "rt-tube", name: "The duct static sensor's tube is kinked", section: "fan", answer: "staticTube", level: 2, day: WARM, parts: { staticTubeKinked: true },
    fix: "Straighten or replace the sensing tube.", why: "The controller sees almost no static and drives the fan to 60 Hz. A manometer in the duct reads far above the setpoint: the boxes roar. The sensor only sees what its tube gives it." },

  // Economizer and sensors
  { id: "rt-actuator", name: "The economizer actuator has failed", section: "economizer", answer: "actuator", level: 2, day: MILD, parts: { actuatorFailed: true },
    fix: "Replace the damper actuator.", why: "58 degrees outside, the controller commands the outdoor damper to 100%, and the compressors still come on after 5 minutes. The damper sits at its minimum: the mixed air is almost the return air. The actuator has its 24 volts and doesn't move." },
  { id: "rt-oat", name: "The outdoor air sensor is open", section: "economizer", answer: "oatSensor", level: 1, day: MILD, parts: { oatOpen: true },
    fix: "Replace the outdoor air sensor.", why: "On a 58 degree day the economizer stays off and the damper stays at minimum: the controller shows Outdoor Air Temperature sensor alarm. The sensor reads open." },
  { id: "rt-dat", name: "The discharge air sensor has failed", section: "economizer", answer: "datSensor", level: 1, day: HOT, parts: { datOpen: true },
    fix: "Replace the discharge air sensor.", why: "The fan runs and no compressor comes on: on a VAV unit, losing the discharge air sensor means losing cooling. The controller shows the sensor alarm; the sensor reads open." },

  // Compressors and contactors
  { id: "rt-coil", name: "Compressor 2's contactor coil is open", section: "compressors", answer: "contactorCoil", level: 2, day: HOT, parts: { coilOpen: 2 },
    fix: "Replace compressor 2's contactor, then reset the diagnostic.", why: "Compressor 2 Proving Lockout: its contactor never proved closed. The coil gets its 24 volts and never pulls in. Power off, it reads open." },
  { id: "rt-welded", name: "Compressor 3's contactor is welded", section: "compressors", answer: "welded", level: 3, day: HOT, parts: { welded: 3 },
    fix: "Replace compressor 3's contactor, then reset the diagnostic.", why: "Compressor 3 Contactor Failure: its proving says closed with the output off. The controller locked the circuit out, but compressor 3 keeps running: its contacts are welded shut, and it would run until the disconnect is pulled." },
  { id: "rt-hpc", name: "Compressor 2's high pressure switch has failed open", section: "compressors", answer: "hpc", level: 3, day: WARM, parts: { hpcFailedOpen: 2 },
    fix: "Replace compressor 2's high pressure switch, then reset the diagnostic.", why: "Compressor 2 Proving Lockout, the same as a bad coil. But the coil gets nothing: the controller's output has its 24 volts, they stop at the high pressure switch, and the head pressure is nowhere near its setting." },
  { id: "rt-locked", name: "Compressor 2 is locked", section: "compressors", answer: "compLocked", level: 3, day: HOT, parts: { compLocked: 2 },
    fix: "Replace compressor 2.", why: "No diagnostic: the contactor proves. But compressor 2 draws locked-rotor amps on all three legs and trips its internal overload, over and over. Its windings read balanced: it's seized." },
  { id: "rt-lead", name: "A compressor lead has burned open", section: "compressors", answer: "compLead", level: 3, day: SCORCHER, parts: { openWires: ["comp3T1"] },
    fix: "Replace the burned lead and terminal (check the contactor and the compressor's terminals).", why: "Compressor 3's contactor closes, and it hums: high amps on two legs, zero on the third. 208 leaves the contactor on all three, but the T1 lead is burned open at the compressor." },

  // Refrigerant and condenser
  { id: "rt-charge", name: "It's low on charge", section: "refrigerant", answer: "lowCharge", level: 2, day: HOT, parts: { charge: 0.55 },
    fix: "Find and fix the leak, evacuate, and weigh in the 57.2 lb charge.", why: "Circuit 1 LPC Trip in the history, again and again. Running, the suction is low, the superheat high, and there's almost no subcooling: it's short of refrigerant." },
  { id: "rt-drier", name: "The liquid line drier is restricted", section: "refrigerant", answer: "drier", level: 3, day: WARM, parts: { drierFlow: 0.4 },
    fix: "Replace the filter drier.", why: "Low suction and high superheat like a leak, but the subcooling is high, and the liquid line is colder after the drier than before it: the drier is the restriction." },
  { id: "rt-condenser", name: "The condenser coil is dirty", section: "refrigerant", answer: "dirtyCondenser", level: 2, day: SCORCHER, parts: { condCoil: 0.3 },
    fix: "Clean the condenser coil (from the inside out).", why: "Proving trips when the high pressure switches open: the head pressure climbs past their setting with all four fans running. The coil is packed with cottonwood." },
  { id: "rt-fan", name: "Condenser fan 1's motor has failed", section: "refrigerant", answer: "condFan", level: 2, day: SCORCHER, parts: { fan1Dead: true },
    fix: "Replace condenser fan 1's motor.", why: "The head pressure is high on a hot day and fan 1 isn't turning. Its contactor is closed and it has 208 on its leads, zero amps: its winding is open." },
  { id: "rt-overcharge", name: "It's overcharged", section: "refrigerant", answer: "overcharge", level: 2, day: HOT, parts: { charge: 1.25 },
    fix: "Recover to the nameplate charge (57.2 lb).", why: "High head, high subcooling, low superheat: too much refrigerant." },

  // Filters and coil
  { id: "rt-filters", name: "The filters are plugged", section: "air", answer: "filters", level: 1, day: HOT, parts: { filters: 0.15 },
    fix: "Replace the filters (and set up a schedule).", why: "The drive is at 60 Hz and still can't reach its static setpoint. The pressure drop across the filters is several times normal." },
  { id: "rt-evap", name: "The evaporator coil is dirty", section: "air", answer: "evapCoil", level: 3, day: WARM, parts: { evapCoil: 0.35 },
    fix: "Clean the evaporator coil.", why: "Like plugged filters, the drive runs flat out short of static. But the filters' drop is normal: the drop is across the coil, and the suction runs low." },

  // Condensate and leak detection
  { id: "rt-drain", name: "The condensate drain is plugged", section: "safeties", answer: "drain", level: 1, day: HOT, parts: { drainPlugged: true },
    fix: "Clear the drain and the trap.", why: "High Condensate Level Detected: everything shuts off while the pan's float switch is closed. The trap is plugged with algae." },
  { id: "rt-leak", name: "A refrigerant leak at the evaporator coil", section: "safeties", answer: "leak", level: 2, day: HOT, parts: { leaking: true, charge: 0.85 },
    fix: "Find and repair the leak, evacuate and recharge. The sensor did its job.", why: "Refrigerant Concentration alarm: the compressors are off and the fan runs to clear it. The sensor reads above its alarm level, and there's an oily spot on a coil header: it's a real leak." },
  { id: "rt-leak-sensor", name: "The refrigerant leak sensor has failed", section: "safeties", answer: "leakSensor", level: 2, day: WARM, parts: { leakSensorFailed: true },
    fix: "Replace the leak sensor.", why: "The compressors are held off with the fan running, the same as a leak. But the alarm is Leak Sensor Failure, not a concentration alarm, and the charge is right." },
];

export function rtPartsFor(fault: RtFault | null): RtParts {
  return fault ? { ...GOOD_RT, ...fault.parts } : GOOD_RT;
}
export const rtCallNumber = (id: string) => RT_FAULTS.findIndex((f) => f.id === id) + 1;
export const rtFaultById = (id: string) => RT_FAULTS.find((f) => f.id === id);
