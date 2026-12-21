/**
 * The heat pump's service calls. Each one is a change to the unit's parts and the day it happens on (winter or
 * summer, how cold, how far behind the house is), and nothing else: the unit works out every reading and symptom.
 *
 * `why` is what the technician learns after the call. `fix` is the repair. `section` groups the calls.
 */
import { GOOD_HP, type HpParts } from "@/shared/lib/hvac-lab/hp/unit";

export type HpSection = "power" | "call" | "valve" | "defrost" | "aux" | "outdoor" | "refrigerant" | "airflow";

export const HP_SECTIONS: readonly { readonly id: HpSection; readonly title: string; readonly text: string }[] = [
  { id: "power", title: "Power", text: "Two breakers, the disconnect, and the 24 volts the air handler makes." },
  { id: "call", title: "The thermostat and its wires", text: "Y, O, G and W2: what the thermostat asks for and how it gets there." },
  { id: "valve", title: "The reversing valve", text: "Which way the refrigerant goes. O energizes it for cooling." },
  { id: "defrost", title: "Defrost", text: "The board, its coil sensor and its relays, and the ice they clear." },
  { id: "aux", title: "Aux heat", text: "The heat strips: relays, limits, fusible links and elements." },
  { id: "outdoor", title: "The outdoor unit", text: "Contactor, capacitor, compressor and fan, as on an AC." },
  { id: "refrigerant", title: "Heat mode refrigerant", text: "In heat the indoor coil is the condenser. Read it that way." },
  { id: "airflow", title: "Airflow", text: "Across both coils. Not enough indoor air in heat trips the high pressure switch." },
];

export type HpDiagnosis =
  | "breaker" | "ahBreaker" | "rShort"
  | "yWire" | "wWire" | "thermostatB" | "emergencyHeat" | "oWire"
  | "rvCoil" | "rvStuck" | "rvLeaking"
  | "sensorOpen" | "boardRvRelay" | "fanRelay" | "sensorShorted"
  | "element" | "limit" | "fusibleLink" | "stage2Relay" | "stripWire"
  | "hermCapacitor" | "contactorContacts" | "fanCapacitor" | "compressorLocked"
  | "lowCharge" | "piston" | "overcharge"
  | "dirtyFilter" | "blowerMotor" | "outdoorCoilBlocked";

export const HP_DIAGNOSES: Readonly<Record<HpDiagnosis, { readonly label: string; readonly group: string }>> = {
  breaker: { label: "Heat pump breaker tripped", group: "Power" },
  ahBreaker: { label: "Air handler breaker tripped", group: "Power" },
  rShort: { label: "Thermostat wire shorted, fuse blown", group: "Power" },
  yWire: { label: "Broken Y wire", group: "Thermostat and wires" },
  wWire: { label: "Broken W2 wire", group: "Thermostat and wires" },
  thermostatB: { label: "Thermostat set to B", group: "Thermostat and wires" },
  emergencyHeat: { label: "Left on emergency heat", group: "Thermostat and wires" },
  oWire: { label: "Broken O wire", group: "Thermostat and wires" },
  rvCoil: { label: "Reversing valve coil open", group: "Reversing valve" },
  rvStuck: { label: "Reversing valve stuck in cooling", group: "Reversing valve" },
  rvLeaking: { label: "Reversing valve leaking through", group: "Reversing valve" },
  sensorOpen: { label: "Coil sensor open", group: "Defrost" },
  boardRvRelay: { label: "Defrost board: valve relay", group: "Defrost" },
  fanRelay: { label: "Defrost board: fan relay", group: "Defrost" },
  sensorShorted: { label: "Coil sensor shorted", group: "Defrost" },
  element: { label: "Heat strip element open", group: "Aux heat" },
  limit: { label: "Heat strip limit open", group: "Aux heat" },
  fusibleLink: { label: "Fusible link blown", group: "Aux heat" },
  stage2Relay: { label: "Stage 2 heat relay", group: "Aux heat" },
  stripWire: { label: "Heat strip wire burned off", group: "Aux heat" },
  hermCapacitor: { label: "Weak capacitor, HERM side", group: "Outdoor unit" },
  contactorContacts: { label: "Burned contactor contacts", group: "Outdoor unit" },
  fanCapacitor: { label: "Bad capacitor, FAN side", group: "Outdoor unit" },
  compressorLocked: { label: "Locked compressor", group: "Outdoor unit" },
  lowCharge: { label: "Low charge (leak)", group: "Refrigerant" },
  piston: { label: "Restricted heating piston", group: "Refrigerant" },
  overcharge: { label: "Overcharged", group: "Refrigerant" },
  dirtyFilter: { label: "Dirty air filter", group: "Airflow" },
  blowerMotor: { label: "Blower motor", group: "Airflow" },
  outdoorCoilBlocked: { label: "Outdoor coil blocked", group: "Airflow" },
};

/** The day of the call: the thermostat's mode, the outdoor air, the house and the set point. */
export type HpDay = { readonly mode: "heat" | "cool"; readonly outdoorF: number; readonly insideF: number; readonly setF: number };

/** [T] A mild winter day, the house keeping up. */
export const WINTER: HpDay = { mode: "heat", outdoorF: 35, insideF: 69, setF: 70 };
/** [T] A cold day with the house behind: the thermostat brings on aux heat. */
export const COLD: HpDay = { mode: "heat", outdoorF: 22, insideF: 66, setF: 70 };
/** [T] A frosty night: the coil is already loaded with ice when the tech walks up. */
export const FROSTY: HpDay = { mode: "heat", outdoorF: 30, insideF: 68, setF: 70 };
/** [T] A mild day, above where frost forms. */
export const MILD: HpDay = { mode: "heat", outdoorF: 50, insideF: 69, setF: 70 };
/** [T] A summer day. */
export const SUMMER: HpDay = { mode: "cool", outdoorF: 92, insideF: 78, setF: 74 };

export type HpFault = {
  readonly id: string;
  readonly name: string;
  readonly section: HpSection;
  readonly answer: HpDiagnosis;
  readonly level: 1 | 2 | 3;
  readonly day: HpDay;
  readonly parts: Partial<HpParts>;
  readonly fix: string;
  readonly why: string;
};

export const HP_FAULTS: readonly HpFault[] = [
  // Power
  { id: "hp-breaker", name: "The heat pump's breaker is tripped", section: "power", answer: "breaker", level: 1, day: COLD, parts: { breakerTripped: true },
    fix: "Check the compressor and wiring to ground, then reset the breaker.", why: "The strips kept the house warm, so the customer only noticed the bill. The thermostat called, the contactor pulled in, and there was no 240 at the disconnect. Aux heat hides a dead outdoor unit: always check that the heat pump itself is running." },
  { id: "hp-ah-breaker", name: "The air handler's breaker is tripped", section: "power", answer: "ahBreaker", level: 1, day: WINTER, parts: { ahBreakerTripped: true },
    fix: "Find why it tripped (a shorted element or blower), then reset it.", why: "The transformer lives in the air handler, so with its breaker off there is no 24 volts anywhere: no thermostat, no heat pump, no blower. No 240 at the air handler's line terminals put it at the panel." },
  { id: "hp-r-short", name: "The thermostat wire rubbed through and blew the 3 amp fuse", section: "power", answer: "rShort", level: 3, day: WINTER, parts: { rGrounded: true },
    fix: "Find the rubbed spot at the heat pump, protect the wire, then replace the fuse.", why: "240 at the air handler and no 24 volts past the fuse. The fuse blew because R touches the heat pump's cabinet: a new fuse would blow at once. Ohm R to ground with the wire off the air handler." },

  // The thermostat and its wires
  { id: "hp-y-wire", name: "The Y wire to the heat pump is broken", section: "call", answer: "yWire", level: 2, day: COLD, parts: { openWires: ["lvY"] },
    fix: "Find the break in the outdoor cable and splice or replace it.", why: "The strips came on, so the house stayed warm-ish, but the heat pump never ran. Y was at the air handler and not at the heat pump: the cable between them is broken." },
  { id: "hp-w-wire", name: "The W2 wire from the thermostat is broken", section: "call", answer: "wWire", level: 2, day: COLD, parts: { openWires: ["statW"] },
    fix: "Repair the W2 wire between the thermostat and the air handler.", why: "The heat pump ran fine, but on a cold day it needs the strips too, and they never came on. W2 left the thermostat and never reached the air handler." },
  { id: "hp-stat-b", name: "The thermostat is set to B on an O system", section: "call", answer: "thermostatB", level: 2, day: WINTER, parts: { statSetB: true },
    fix: "Set the thermostat's changeover to O (energized in cooling) and test both modes.", why: "Cold air in Heat, with 24 volts on the reversing valve coil. The valve does what it's told: the thermostat is energizing O in heat, which is what a B system (Rheem, Ruud) wants. This one is O." },
  { id: "hp-em-heat", name: "The thermostat is left on emergency heat", section: "call", answer: "emergencyHeat", level: 1, day: WINTER, parts: { statEmHeat: true },
    fix: "Set it back to Heat and explain what emergency heat is for.", why: "Nothing is broken. On emergency heat the thermostat never sends Y: only the strips heat the house, at two to three times the cost. Use it only when the heat pump itself is down." },
  { id: "hp-o-wire", name: "The O wire to the heat pump is broken", section: "call", answer: "oWire", level: 2, day: SUMMER, parts: { openWires: ["lvO"] },
    fix: "Find the break in the outdoor cable and splice or replace it.", why: "In Cool it blew warm: the valve stayed in heating. O was at the air handler and not at the heat pump, so the cable is broken." },

  // The reversing valve
  { id: "hp-rv-coil", name: "The reversing valve's coil is open", section: "valve", answer: "rvCoil", level: 2, day: SUMMER, parts: { rvCoilOpen: true },
    fix: "Replace the solenoid coil (it slides off the pilot valve without opening the system).", why: "Warm air in Cool. 24 volts reached the valve's coil, and the coil reads open on an ohmmeter. The pair to the broken O wire: same complaint, the voltage tells them apart." },
  { id: "hp-rv-stuck", name: "The reversing valve is stuck in cooling", section: "valve", answer: "rvStuck", level: 3, day: WINTER, parts: { rvStuckCool: true },
    fix: "Try to free it (cycle the coil with full pressure difference). If it stays stuck, replace the valve.", why: "Cold air in Heat with NO voltage on the valve's coil, and the coil reads fine. The valve should be in heating and isn't: the slide is stuck. The pair to the thermostat set to B." },
  { id: "hp-rv-leak", name: "The reversing valve is leaking through", section: "valve", answer: "rvLeaking", level: 3, day: WINTER, parts: { rvLeaking: true },
    fix: "Replace the reversing valve.", why: "Weak heat, suction too high and head too low, and low compressor amps: hot gas is going straight back to suction inside the valve. Charge and airflow are fine." },

  // Defrost
  { id: "hp-sensor-open", name: "The defrost coil sensor is open", section: "defrost", answer: "sensorOpen", level: 2, day: FROSTY, parts: { sensorOpen: true, startFrost: 0.9 },
    fix: "Replace the coil sensor, defrost the coil, and test with the TEST pins.", why: "The coil is a block of ice and it never defrosts. The sensor should be closed on a coil this cold, and it reads open. With the TEST pins the board starts a defrost and ends it at once: it thinks the coil is warm." },
  { id: "hp-board-rv", name: "The defrost board's valve relay failed", section: "defrost", answer: "boardRvRelay", level: 3, day: FROSTY, parts: { boardRvFailed: true, startFrost: 0.9 },
    fix: "Replace the defrost board.", why: "On the TEST pins the board went into defrost (the fan stopped and W2 came on), but the valve's coil never got 24 volts and the coil reads fine. The board's own relay is the break." },
  { id: "hp-fan-relay", name: "The defrost board's fan relay is stuck open", section: "defrost", answer: "fanRelay", level: 3, day: WINTER, parts: { fanRelayStuckOpen: true },
    fix: "Replace the defrost board.", why: "The outdoor fan never ran: 240 went into the board's fan terminal and never came out, while the fan motor and its capacitor checked good. In heat the outdoor coil starves for air: the suction drops, ice builds fast and the house gets less heat." },
  { id: "hp-sensor-short", name: "The defrost coil sensor is shorted", section: "defrost", answer: "sensorShorted", level: 2, day: MILD, parts: { sensorShorted: true },
    fix: "Replace the coil sensor.", why: "On a 50-degree day the coil never gets below freezing, so the sensor should be open. It reads closed, so the board counts toward a defrost all the time and runs them for nothing." },

  // Aux heat
  { id: "hp-element", name: "A heat strip element is open", section: "aux", answer: "element", level: 2, day: COLD, parts: { element1Open: true },
    fix: "Replace the element.", why: "Stage 1's relay closed and 240 reached the element, but it draws nothing and reads open on an ohmmeter." },
  { id: "hp-limit", name: "A heat strip limit failed open", section: "aux", answer: "limit", level: 2, day: COLD, parts: { limit1Open: true },
    fix: "Check the airflow first, then replace the limit.", why: "240 into the stage 1 limit and none out, with the blower running and the strips cool: the limit has failed, not tripped." },
  { id: "hp-link", name: "A fusible link is blown", section: "aux", answer: "fusibleLink", level: 2, day: COLD, parts: { link2Open: true },
    fix: "Find what overheated it (airflow, a limit that didn't open), then replace the link.", why: "Stage 2 drew nothing. Through its relay and its limit, then across the fusible link: open. A link blows once and stays open." },
  { id: "hp-stage2", name: "The stage 2 heat relay failed", section: "aux", answer: "stage2Relay", level: 3, day: COLD, parts: { heat2RelayFailed: true },
    fix: "Replace the relay (or the board it's on).", why: "W2 reached the air handler and stage 1 came on, but stage 2's element never got 240, and its limit, link and element all read fine. Its relay never closed." },
  { id: "hp-strip-wire", name: "A heat strip wire burned off", section: "aux", answer: "stripWire", level: 2, day: COLD, parts: { openWires: ["h1Ret"] },
    fix: "Replace the burned wire and terminal, and check the element terminal for damage.", why: "Stage 1's element reads good and the relay closes, but its return wire to L2 is burned off at the terminal, so no current flows." },

  // The outdoor unit
  { id: "hp-cap-herm", name: "The capacitor's HERM side is weak", section: "outdoor", answer: "hermCapacitor", level: 1, day: WINTER, parts: { hermUf: 28 },
    fix: "Replace the capacitor with the same rating.", why: "The compressor hummed and tripped on its overload. The windings read fine, and HERM read about 28 against 45." },
  { id: "hp-contacts", name: "The contactor's contacts are burned", section: "outdoor", answer: "contactorContacts", level: 2, day: WINTER, parts: { contactOhms: 6 },
    fix: "Replace the contactor.", why: "Volts across a closed contact should be near zero. These drop several volts: the compressor starves and stalls." },
  { id: "hp-cap-fan", name: "The capacitor's FAN side is dead", section: "outdoor", answer: "fanCapacitor", level: 1, day: WINTER, parts: { fanUf: 0.4 },
    fix: "Replace the capacitor with the same rating.", why: "The fan hummed and wouldn't turn. Its blade spun freely and its winding read fine; the FAN side of the capacitor read almost nothing." },
  { id: "hp-comp-locked", name: "The compressor is locked up", section: "outdoor", answer: "compressorLocked", level: 3, day: WINTER, parts: { compLocked: true },
    fix: "Try a hard-start kit once; if it won't turn, replace the compressor.", why: "Good capacitor, good windings once the overload cooled, full voltage at the terminals, and it still won't turn over." },

  // Heat mode refrigerant
  { id: "hp-low-charge", name: "The system is low on refrigerant", section: "refrigerant", answer: "lowCharge", level: 2, day: WINTER, parts: { charge: 0.7 },
    fix: "Find and fix the leak, then weigh in the charge.", why: "In heat: low suction, low head, high superheat at the outdoor coil and no subcooling at the indoor coil. Not enough refrigerant. Remember the vapor valve port reads discharge in heat; read suction at the accumulator." },
  { id: "hp-piston", name: "The heating piston is restricted", section: "refrigerant", answer: "piston", level: 3, day: WINTER, parts: { pistonFlow: 0.45 },
    fix: "Recover, clean or replace the piston and the drier, evacuate and recharge.", why: "Low suction and high superheat in heat, but the head and the indoor coil's subcooling are fine: the charge is there and can't get into the outdoor coil. In cooling the other metering device does the work, so it cools fine." },
  { id: "hp-overcharge", name: "The system is overcharged", section: "refrigerant", answer: "overcharge", level: 2, day: WINTER, parts: { charge: 1.25 },
    fix: "Recover refrigerant to the right charge.", why: "High head and lots of subcooling in the indoor coil, with low superheat: too much refrigerant backed up in the condenser, which in heat is the indoor coil." },

  // Airflow
  { id: "hp-filter", name: "The air filter is plugged", section: "airflow", answer: "dirtyFilter", level: 2, day: WINTER, parts: { filterOpen: 0.2 },
    fix: "Replace the filter.", why: "In heat the indoor coil is the condenser. Starve it of air and the head pressure climbs until the high pressure switch opens. On an AC the same filter makes ice; on a heat pump in winter it trips the high side." },
  { id: "hp-blower", name: "The blower motor has failed", section: "airflow", answer: "blowerMotor", level: 2, day: COLD, parts: { blowerDead: true },
    fix: "Replace the blower motor.", why: "No air across the indoor coil: the head pressure soars and the high pressure switch trips, and the strips heat a box with no air in it until their limits open." },
  { id: "hp-coil-blocked", name: "The outdoor coil is blocked", section: "airflow", answer: "outdoorCoilBlocked", level: 2, day: WINTER, parts: { outdoorCoilOpen: 0.35, startFrost: 0.4 },
    fix: "Clear the coil, and fix the downspout dripping onto it.", why: "Low suction and a cold coil in heat, but the fan, the sensor and the board all check good. A downspout has been dripping on the coil and leaves are packed in it: not enough air through it." },
];

export function hpPartsFor(fault: HpFault | null): HpParts {
  return fault ? { ...GOOD_HP, ...fault.parts } : GOOD_HP;
}

export function hpCallNumber(id: string): number {
  return HP_FAULTS.findIndex((f) => f.id === id) + 1;
}

export function hpFaultById(id: string): HpFault | undefined {
  return HP_FAULTS.find((f) => f.id === id);
}
