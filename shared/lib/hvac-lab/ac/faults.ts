/**
 * The air conditioner's service calls. Each one is a change to the unit's parts and nothing else: no readings, no
 * symptoms are written here, because the unit works those out (circuit.ts, unit.ts).
 *
 * `why` is what the technician learns after the call. `fix` is the repair. `section` groups the calls by the part of
 * the system they teach.
 */
import { type AcParts, GOOD_AC } from "@/shared/lib/hvac-lab/ac/unit";

export type AcSection = "power" | "call" | "safeties" | "contactor" | "capacitor" | "compressor" | "fan" | "refrigerant" | "airflow";

export const AC_SECTIONS: readonly { readonly id: AcSection; readonly title: string; readonly text: string }[] = [
  { id: "power", title: "240 volts in", text: "Breaker, disconnect, fuses and the wires down to the contactor." },
  { id: "call", title: "The call for cooling", text: "R goes out, Y comes back: through the thermostat, the furnace and out to the condenser." },
  { id: "safeties", title: "The safeties", text: "The float switch and the pressure switches all sit in the Y wire." },
  { id: "contactor", title: "The contactor", text: "24 volts on the coil pulls it in, and 240 goes through the contacts." },
  { id: "capacitor", title: "The capacitor", text: "Two capacitors in one can: HERM for the compressor, FAN for the fan." },
  { id: "compressor", title: "The compressor", text: "Three terminals, two windings, and a protector inside the shell." },
  { id: "fan", title: "The condenser fan", text: "It carries the heat away. Without it the head pressure climbs." },
  { id: "refrigerant", title: "The refrigerant side", text: "Gauges, line temperatures, superheat and subcooling." },
  { id: "airflow", title: "Indoor airflow", text: "No air across the coil, no cooling, and then ice." },
];

export type AcDiagnosis =
  | "breaker" | "disconnectFuse" | "compressorWire"
  | "thermostat" | "yWire" | "yShort"
  | "floatSwitch" | "lowPressureSwitch" | "highPressureSwitch"
  | "contactorCoil" | "contactorContacts" | "contactorWelded"
  | "hermCapacitor" | "fanCapacitor" | "capacitorBoth"
  | "compressorOverload" | "startWinding" | "compressorGrounded" | "compressorLocked"
  | "fanSeized" | "fanWinding" | "fanWire"
  | "dirtyCondenser" | "lowCharge" | "overcharge" | "txvStuck" | "drier" | "txvOverfeed"
  | "dirtyFilter" | "blowerMotor";

export const AC_DIAGNOSES: Readonly<Record<AcDiagnosis, { readonly label: string; readonly group: string }>> = {
  breaker: { label: "Tripped breaker", group: "240 volts" },
  disconnectFuse: { label: "Blown fuse in the disconnect", group: "240 volts" },
  compressorWire: { label: "Loose wire at the compressor", group: "240 volts" },
  thermostat: { label: "Thermostat", group: "Controls" },
  yWire: { label: "Broken Y wire to the condenser", group: "Controls" },
  yShort: { label: "Y wire shorted to the cabinet", group: "Controls" },
  floatSwitch: { label: "Float switch (clogged drain)", group: "Safeties" },
  lowPressureSwitch: { label: "Low pressure switch", group: "Safeties" },
  highPressureSwitch: { label: "High pressure switch", group: "Safeties" },
  contactorCoil: { label: "Contactor coil", group: "Contactor" },
  contactorContacts: { label: "Burned contactor contacts", group: "Contactor" },
  contactorWelded: { label: "Contactor welded shut", group: "Contactor" },
  hermCapacitor: { label: "Weak capacitor, HERM side", group: "Capacitor" },
  fanCapacitor: { label: "Bad capacitor, FAN side", group: "Capacitor" },
  capacitorBoth: { label: "Capacitor failed, both sides", group: "Capacitor" },
  compressorOverload: { label: "Compressor off on its internal overload", group: "Compressor" },
  startWinding: { label: "Open start winding", group: "Compressor" },
  compressorGrounded: { label: "Grounded compressor", group: "Compressor" },
  compressorLocked: { label: "Locked compressor", group: "Compressor" },
  fanSeized: { label: "Seized fan motor", group: "Condenser fan" },
  fanWinding: { label: "Open fan motor winding", group: "Condenser fan" },
  fanWire: { label: "Fan wire burned off", group: "Condenser fan" },
  dirtyCondenser: { label: "Dirty condenser coil", group: "Refrigerant side" },
  lowCharge: { label: "Low charge (leak)", group: "Refrigerant side" },
  overcharge: { label: "Overcharged", group: "Refrigerant side" },
  txvStuck: { label: "TXV stuck closed", group: "Refrigerant side" },
  drier: { label: "Restricted filter drier", group: "Refrigerant side" },
  txvOverfeed: { label: "TXV overfeeding (loose bulb)", group: "Refrigerant side" },
  dirtyFilter: { label: "Dirty air filter", group: "Indoor airflow" },
  blowerMotor: { label: "Indoor blower motor", group: "Indoor airflow" },
};

export type AcFault = {
  readonly id: string;
  readonly name: string;
  readonly section: AcSection;
  readonly answer: AcDiagnosis;
  readonly level: 1 | 2 | 3;
  readonly parts: Partial<AcParts>;
  readonly fix: string;
  readonly why: string;
};

export const AC_FAULTS: readonly AcFault[] = [
  // 240 volts in
  { id: "ac-breaker", name: "The breaker is tripped", section: "power", answer: "breaker", level: 1, parts: { breakerTripped: true },
    fix: "Reset the breaker, then find out why it tripped before you leave.", why: "No 240 at the disconnect's line side means the problem is back at the panel. A breaker trips for a reason: check the compressor and the wiring to ground before you call it fixed." },
  { id: "ac-fuse", name: "A fuse in the disconnect is blown", section: "power", answer: "disconnectFuse", level: 2, parts: { fuseBlown: true },
    fix: "Replace the fuse with the size on the nameplate, and check the compressor and fan for a short.", why: "240 on the line side, nothing across the load side. Here is the trap: the dead leg is fed back through the compressor and fan windings, so each leg still reads about 120 to ground. Read ACROSS each fuse instead: a good fuse reads zero, a blown one reads the full voltage." },
  { id: "ac-comp-wire", name: "The wire to the compressor's C terminal came loose", section: "power", answer: "compressorWire", level: 2, parts: { openWires: ["compC"] },
    fix: "Replace the burned terminal and wire, and tighten the connection.", why: "240 at the contactor and nothing at the compressor terminals. The fan still runs off the same contactor, so the break is in the compressor's own wire." },

  // The call for cooling
  { id: "ac-stat", name: "The thermostat never closes R to Y", section: "call", answer: "thermostat", level: 1, parts: { statYFailed: true },
    fix: "Replace the thermostat.", why: "R was at the thermostat and Y never came back out. The blower ran on G, so power and the wiring were fine: the thermostat isn't making the call." },
  { id: "ac-y-wire", name: "The Y wire to the condenser is broken", section: "call", answer: "yWire", level: 2, parts: { openWires: ["outY"] },
    fix: "Find the break in the outdoor thermostat wire and splice or replace it.", why: "24 volts on Y at the furnace and nothing at the condenser. One wire joins the two, so the break is in that wire." },
  { id: "ac-y-short", name: "The Y wire rubbed through on the cabinet and blew the 3 amp fuse", section: "call", answer: "yShort", level: 3, parts: { yGrounded: true, lowFuseBlown: true },
    fix: "Find the rubbed spot, protect the wire, then replace the furnace's 3 amp fuse.", why: "No 24 volts anywhere and a blown fuse. A new fuse would blow the moment Y closes, because the Y wire touches the cabinet, and C is bonded to the cabinet. Ohm Y to ground with the wire off the furnace." },

  // The safeties
  { id: "ac-float", name: "The float switch tripped: the drain is clogged", section: "safeties", answer: "floatSwitch", level: 1, parts: { floatTripped: true },
    fix: "Clear the drain line, empty the pan, and let the float reset.", why: "Y went into the float switch and didn't come out. It is doing its job: the pan is full because the drain is plugged." },
  { id: "ac-lps", name: "The low pressure switch failed open", section: "safeties", answer: "lowPressureSwitch", level: 2, parts: { lpsFailedOpen: true },
    fix: "Replace the low pressure switch.", why: "Suction pressure at rest was far above the switch's setting, and 24 volts went in one side and never came out. A switch that's open with normal pressure is bad." },
  { id: "ac-hps", name: "The high pressure switch failed open", section: "safeties", answer: "highPressureSwitch", level: 2, parts: { hpsFailedOpen: true },
    fix: "Replace the high pressure switch.", why: "The head pressure was nowhere near the trip point, and the switch still wouldn't pass 24 volts." },

  // The contactor
  { id: "ac-coil", name: "The contactor coil is open", section: "contactor", answer: "contactorCoil", level: 1, parts: { coilOpen: true },
    fix: "Replace the contactor.", why: "24 volts across the coil and it never pulled in. With the power off the coil reads open." },
  { id: "ac-contacts", name: "The contactor's contacts are burned", section: "contactor", answer: "contactorContacts", level: 2, parts: { contactOhms: 6 },
    fix: "Replace the contactor.", why: "The contactor pulls in, but there's voltage across the closed contact. A good contact reads close to zero across it. Whatever drops across the contact never reaches the compressor." },
  { id: "ac-welded", name: "The contactor is welded shut", section: "contactor", answer: "contactorWelded", level: 2, parts: { contactWelded: true },
    fix: "Replace the contactor.", why: "With the thermostat off, there was no 24 volts on the coil and 240 still went through the contacts. The condenser can't shut off, and with the blower off the indoor coil turns to ice." },

  // The capacitor
  { id: "ac-cap-herm", name: "The capacitor's HERM side is weak", section: "capacitor", answer: "hermCapacitor", level: 1, parts: { hermUf: 28 },
    fix: "Replace the capacitor with a 45 + 5 uF, 370 or 440 V.", why: "The compressor hums and trips on its overload. HERM to C reads 28 uF on a 45 uF capacitor: far outside its 6 percent." },
  { id: "ac-cap-fan", name: "The capacitor's FAN side is dead", section: "capacitor", answer: "fanCapacitor", level: 1, parts: { fanUf: 0.4 },
    fix: "Replace the capacitor.", why: "The fan hums and won't turn, so the head pressure climbs until the high pressure switch opens. FAN to C reads almost nothing on a 5 uF section." },
  { id: "ac-cap-both", name: "The capacitor is bulged and both sides are gone", section: "capacitor", answer: "capacitorBoth", level: 1, parts: { hermUf: 3, fanUf: 0.2, capBulged: true },
    fix: "Replace the capacitor.", why: "Neither motor starts. Both sections read a small fraction of their rating, and the top of the can is domed." },

  // The compressor
  { id: "ac-comp-hot", name: "The compressor is hot and off on its internal overload", section: "compressor", answer: "compressorOverload", level: 2, parts: { compHot: true },
    fix: "Let it cool (water on the shell helps), then find what overheated it before you condemn anything.", why: "240 at the terminals and no current. With the wires off the terminals, C to R and C to S read open but R to S reads both windings added together: the overload inside is open, not a winding. Give it time." },
  { id: "ac-start-winding", name: "The compressor's start winding is open", section: "compressor", answer: "startWinding", level: 3, parts: { startWindingOpen: true },
    fix: "Replace the compressor.", why: "It hums at locked-rotor amps and trips. Once it cools, with the wires off, C to R reads normal, C to S and R to S read open: the start winding is broken." },
  { id: "ac-comp-ground", name: "The compressor is grounded", section: "compressor", answer: "compressorGrounded", level: 3, parts: { compGrounded: true, breakerTripped: true },
    fix: "Replace the compressor. Never keep resetting a breaker on a grounded compressor.", why: "The breaker trips the moment the contactor closes. Each terminal to the copper line or the cabinet should read open; this one reads a few ohms." },
  { id: "ac-comp-locked", name: "The compressor is locked up", section: "compressor", answer: "compressorLocked", level: 3, parts: { compLocked: true },
    fix: "Try a hard start kit once; if it won't break loose, replace the compressor.", why: "Once it cools, the windings read right and the capacitor tests good, yet it draws locked-rotor amps and trips again. It's mechanically stuck." },

  // The condenser fan
  { id: "ac-fan-seized", name: "The condenser fan motor is seized", section: "fan", answer: "fanSeized", level: 1, parts: { fanSeized: true },
    fix: "Replace the fan motor (and its capacitor if the old one is weak).", why: "240 at the motor, the FAN capacitor tests good, and the blade won't turn. Spin it by hand with the power off: it's tight." },
  { id: "ac-fan-winding", name: "The condenser fan motor's winding is open", section: "fan", answer: "fanWinding", level: 2, parts: { fanWindingOpen: true },
    fix: "Replace the fan motor.", why: "240 at the motor's leads and no current at all. With the power off a winding reads open." },
  { id: "ac-fan-wire", name: "The fan's wire burned off the contactor", section: "fan", answer: "fanWire", level: 2, parts: { openWires: ["fanCom"] },
    fix: "Replace the burned terminal and reconnect the wire.", why: "240 on the contactor's load side and nothing at the fan motor's common lead." },

  // The refrigerant side
  { id: "ac-dirty-coil", name: "The condenser coil is packed with dirt", section: "refrigerant", answer: "dirtyCondenser", level: 1, parts: { condenserClean: 0.5 },
    fix: "Clean the condenser coil.", why: "Condensing about 45 F over the outdoor air instead of 20 to 25, high amps, and a coil you can't see through." },
  { id: "ac-low-charge", name: "The system is low on refrigerant", section: "refrigerant", answer: "lowCharge", level: 2, parts: { charge: 0.7 },
    fix: "Find and fix the leak, pull a vacuum, and weigh in the charge.", why: "Low suction, high superheat AND low subcooling. Not enough liquid to fill the line: the TXV is starved because the charge is short." },
  { id: "ac-overcharge", name: "The system is overcharged", section: "refrigerant", answer: "overcharge", level: 2, parts: { charge: 1.25 },
    fix: "Recover refrigerant until the subcooling matches the nameplate.", why: "High head pressure and high subcooling with a clean coil and the fan running: extra liquid is backing up in the condenser." },
  { id: "ac-txv", name: "The TXV is stuck closed", section: "refrigerant", answer: "txvStuck", level: 3, parts: { meterFlow: 0.42 },
    fix: "Replace the TXV.", why: "Low suction and high superheat look like low charge, but the subcooling is HIGH: the liquid is there, it just can't get through the valve." },
  { id: "ac-drier", name: "The filter drier is restricted", section: "refrigerant", answer: "drier", level: 3, parts: { drierFlow: 0.55 },
    fix: "Replace the filter drier.", why: "Starved like a TXV problem, with high subcooling, and the liquid line is much colder after the drier than before it. A temperature drop across a drier means a restriction." },
  { id: "ac-txv-bulb", name: "The TXV bulb is loose and it overfeeds", section: "refrigerant", answer: "txvOverfeed", level: 3, parts: { txvOverfeed: true },
    fix: "Strap the bulb back on the suction line and insulate it.", why: "Superheat close to zero with good airflow and a normal charge: liquid is reaching the compressor. The valve can't feel the suction line." },

  // Indoor airflow
  { id: "ac-filter", name: "The air filter is plugged", section: "airflow", answer: "dirtyFilter", level: 1, parts: { filterOpen: 0.45 },
    fix: "Replace the filter, and let the coil thaw if it has iced.", why: "Low suction, a big temperature split, and the coil heading toward freezing. Too little air across the coil." },
  { id: "ac-blower", name: "The indoor blower motor has failed", section: "airflow", answer: "blowerMotor", level: 2, parts: { blowerDead: true },
    fix: "Replace the blower motor, and thaw the coil before you run it again.", why: "G reaches the furnace and the blower doesn't run. No air across the coil, so the suction drops and ice grows, all the way out to the condenser." },
];

export function acPartsFor(fault: AcFault | null): AcParts {
  return fault ? { ...GOOD_AC, ...fault.parts } : GOOD_AC;
}

/** The day a call happens on: outdoor air and the house (return air), F. */
export type AcDay = { readonly outdoorF: number; readonly returnF: number };
/**
 * [T] Summer days, so the same problem never reads the same twice and readings can't be memorized (competitor
 * research, 2026-12-21: no other trainer does this). Each call keeps its own day, so a class can talk about it.
 */
const DAYS: readonly AcDay[] = [
  { outdoorF: 90, returnF: 78 }, { outdoorF: 95, returnF: 78 }, { outdoorF: 86, returnF: 76 },
  { outdoorF: 100, returnF: 80 }, { outdoorF: 84, returnF: 75 }, { outdoorF: 92, returnF: 77 },
];
export function acDayOf(fault: AcFault): AcDay {
  // The unit that won't shut off has run the house cold.
  if (fault.answer === "contactorWelded") return { outdoorF: 88, returnF: 66 };
  return DAYS[(acCallNumber(fault.id) - 1) % DAYS.length];
}

/** Service call numbers: 1 to 30, in the list's order. */
export function acCallNumber(id: string): number {
  return AC_FAULTS.findIndex((f) => f.id === id) + 1;
}

export function acFaultById(id: string): AcFault | undefined {
  return AC_FAULTS.find((f) => f.id === id);
}
