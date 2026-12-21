/**
 * The gas pack's service calls: a change to the parts and the day, nothing else (the unit works out every reading,
 * code and symptom). `why` is what the technician learns; `fix` is the repair.
 */
import { GOOD_GP, type GpParts } from "@/shared/lib/hvac-lab/gp/unit";

export type GpSection = "power" | "thermostat" | "draft" | "ignition" | "safeties" | "cooling" | "compressor" | "air";

export const GP_SECTIONS: readonly { readonly id: GpSection; readonly title: string; readonly text: string }[] = [
  { id: "power", title: "Power", text: "The breaker, the disconnect, the transformer and the board's fuse." },
  { id: "thermostat", title: "Thermostat", text: "R, Y, W and G: is the call reaching the board?" },
  { id: "draft", title: "Draft", text: "The inducer, the pressure switch and its hose, the flue." },
  { id: "ignition", title: "Gas and ignition", text: "The spark, the gas valve, gas pressure and the flame sensor." },
  { id: "safeties", title: "Safeties", text: "The limit and the rollout switch: what opened them." },
  { id: "cooling", title: "Cooling electrical", text: "The contactor, the capacitor and the condenser fan." },
  { id: "compressor", title: "Refrigerant and compressor", text: "Gauges, superheat and subcooling, and the compressor." },
  { id: "air", title: "Airflow", text: "The blower, the filter and the ductwork." },
];

export type GpDiagnosis =
  | "breaker" | "disconnectOff" | "transformer" | "rGrounded"
  | "rWire" | "yWire" | "wWire"
  | "inducerMotor" | "inducerRelay" | "hoseOff" | "flueBlocked" | "pressureSwitchStuckClosed"
  | "igniter" | "valveCoil" | "gasOff" | "lowGas" | "flameSensor"
  | "primaryLimit" | "rollout"
  | "contactorCoil" | "contacts" | "capacitor" | "condFan"
  | "compressorLocked" | "lowCharge" | "txv" | "overcharge" | "dirtyOutdoorCoil"
  | "blowerMotor" | "dirtyFilter" | "ductOff";

export const GP_DIAGNOSES: Readonly<Record<GpDiagnosis, { readonly label: string; readonly group: string }>> = {
  breaker: { label: "Breaker tripped", group: "Power" },
  disconnectOff: { label: "Disconnect left off", group: "Power" },
  transformer: { label: "Transformer open", group: "Power" },
  rGrounded: { label: "Thermostat wire shorted, fuse blown", group: "Power" },
  rWire: { label: "R wire broken", group: "Thermostat" },
  yWire: { label: "Y wire broken", group: "Thermostat" },
  wWire: { label: "W wire broken", group: "Thermostat" },
  inducerMotor: { label: "Inducer motor", group: "Draft" },
  inducerRelay: { label: "Board's inducer relay", group: "Draft" },
  hoseOff: { label: "Pressure switch hose off", group: "Draft" },
  flueBlocked: { label: "Flue blocked", group: "Draft" },
  pressureSwitchStuckClosed: { label: "Pressure switch stuck closed", group: "Draft" },
  igniter: { label: "Spark igniter", group: "Gas and ignition" },
  valveCoil: { label: "Gas valve coil", group: "Gas and ignition" },
  gasOff: { label: "Gas shut off at the cock", group: "Gas and ignition" },
  lowGas: { label: "Low gas supply pressure", group: "Gas and ignition" },
  flameSensor: { label: "Dirty flame sensor", group: "Gas and ignition" },
  primaryLimit: { label: "Primary limit failed open", group: "Safeties" },
  rollout: { label: "Rollout switch tripped", group: "Safeties" },
  contactorCoil: { label: "Contactor coil", group: "Cooling electrical" },
  contacts: { label: "Pitted contactor contacts", group: "Cooling electrical" },
  capacitor: { label: "Weak run capacitor", group: "Cooling electrical" },
  condFan: { label: "Condenser fan motor", group: "Cooling electrical" },
  compressorLocked: { label: "Compressor locked", group: "Refrigerant and compressor" },
  lowCharge: { label: "Low charge (leak)", group: "Refrigerant and compressor" },
  txv: { label: "TXV restricted", group: "Refrigerant and compressor" },
  overcharge: { label: "Overcharged", group: "Refrigerant and compressor" },
  dirtyOutdoorCoil: { label: "Dirty outdoor coil", group: "Refrigerant and compressor" },
  blowerMotor: { label: "Blower motor", group: "Airflow" },
  dirtyFilter: { label: "Dirty filter", group: "Airflow" },
  ductOff: { label: "Supply duct off at the curb", group: "Airflow" },
};

/** The day: the thermostat's mode, outside and inside, F. */
export type GpDay = { readonly mode: "heat" | "cool"; readonly outdoorF: number; readonly insideF: number };
const COLD: GpDay = { mode: "heat", outdoorF: 28, insideF: 61 };
const CHILLY: GpDay = { mode: "heat", outdoorF: 41, insideF: 63 };
const FREEZING: GpDay = { mode: "heat", outdoorF: 17, insideF: 58 };
const HOT: GpDay = { mode: "cool", outdoorF: 94, insideF: 80 };
const WARM: GpDay = { mode: "cool", outdoorF: 88, insideF: 78 };
const SCORCHER: GpDay = { mode: "cool", outdoorF: 101, insideF: 83 };

export type GpFault = {
  readonly id: string;
  readonly name: string;
  readonly section: GpSection;
  readonly answer: GpDiagnosis;
  readonly level: 1 | 2 | 3;
  readonly day: GpDay;
  readonly parts: Partial<GpParts>;
  readonly fix: string;
  readonly why: string;
};

export const GP_FAULTS: readonly GpFault[] = [
  // Power
  { id: "gp-breaker", name: "The breaker is tripped", section: "power", answer: "breaker", level: 1, day: COLD, parts: { breakerTripped: true },
    fix: "Check the unit for a short, then reset the breaker.", why: "Nothing at the disconnect's line side, so nothing anywhere: no 24 volts, no board light. The problem is back at the panel." },
  { id: "gp-disconnect", name: "The disconnect was left off", section: "power", answer: "disconnectOff", level: 1, day: HOT, parts: { disconnectOff: true },
    fix: "Put the disconnect back in (find out why it was pulled first).", why: "240 on the disconnect's line side and nothing on its load side: it's off." },
  { id: "gp-transformer", name: "The control transformer is open", section: "power", answer: "transformer", level: 2, day: CHILLY, parts: { transformerOpen: true },
    fix: "Replace the transformer, and check the 24 volt circuit for a short before you power it.", why: "240 reaches the transformer's primary, but nothing comes out of the secondary. The board has no power, so its light is off and nothing runs in either mode." },
  { id: "gp-r-short", name: "The thermostat cable is rubbed through, the fuse is blown", section: "power", answer: "rGrounded", level: 3, day: COLD, parts: { rGrounded: true },
    fix: "Repair and protect the cable where it rubbed, then replace the 3 A fuse.", why: "24 volts out of the transformer, but the board's 3 amp fuse is open: 24 across it. A fuse blows for a reason: the thermostat cable rubbed through on the cabinet edge and shorted R to ground." },

  // Thermostat
  { id: "gp-r-wire", name: "The R wire is broken", section: "thermostat", answer: "rWire", level: 2, day: CHILLY, parts: { openWires: ["statR"] },
    fix: "Repair the thermostat cable.", why: "The board has 24 volts on its R terminal and its light is steady, but the thermostat's R reads nothing: no power reaches the thermostat, so it can't call for anything." },
  { id: "gp-y-wire", name: "The Y wire is broken", section: "thermostat", answer: "yWire", level: 2, day: WARM, parts: { openWires: ["statY"] },
    fix: "Repair the thermostat cable.", why: "The thermostat puts 24 volts on its Y, but the board's Y reads nothing. The cooling call never arrives." },
  { id: "gp-w-wire", name: "The W wire is broken", section: "thermostat", answer: "wWire", level: 2, day: COLD, parts: { openWires: ["statW"] },
    fix: "Repair the thermostat cable.", why: "24 volts on the thermostat's W, nothing on the board's W. The heat call never arrives: no inducer, no code." },

  // Draft
  { id: "gp-inducer", name: "The inducer motor has failed", section: "draft", answer: "inducerMotor", level: 2, day: COLD, parts: { inducerDead: true },
    fix: "Replace the inducer motor.", why: "The red light flashes 2: the pressure switch never closes. The board sends the inducer its 240 volts, and the motor doesn't turn. Power off, its winding reads open." },
  { id: "gp-inducer-relay", name: "The board's inducer relay has failed", section: "draft", answer: "inducerRelay", level: 3, day: CHILLY, parts: { inducerRelayFailed: true },
    fix: "Replace the control board.", why: "2 flashes again, and the inducer sits still. But this time there's no voltage at the inducer's plug, and the motor reads about 26 ohms: the board never powers it." },
  { id: "gp-hose", name: "The pressure switch hose is off", section: "draft", answer: "hoseOff", level: 1, day: COLD, parts: { hoseSeal: 0 },
    fix: "Put the hose back on (replace it if it's cracked).", why: "The inducer runs, 2 flashes, and there's no draft at the switch: the hose is off its port." },
  { id: "gp-flue", name: "The flue hood is blocked by a wasp nest", section: "draft", answer: "flueBlocked", level: 2, day: CHILLY, parts: { flueOpen: 0.25 },
    fix: "Clear the flue hood and put the screen back.", why: "The inducer runs but the draft at the switch is weak, so it never closes: 2 flashes. The hose and the inducer are fine. Look at the flue hood: packed with a wasp nest." },
  { id: "gp-ps-closed", name: "The pressure switch is stuck closed", section: "draft", answer: "pressureSwitchStuckClosed", level: 3, day: COLD, parts: { pressureSwitchStuckClosed: true },
    fix: "Replace the pressure switch.", why: "3 flashes: the board found the switch already closed before the inducer started. It won't start the inducer with a switch that can't prove draft. The switch reads closed with the inducer off." },

  // Gas and ignition
  { id: "gp-igniter", name: "The spark igniter is not sparking", section: "ignition", answer: "igniter", level: 2, day: COLD, parts: { igniterDead: true },
    fix: "Replace the spark electrode and check its lead.", why: "The inducer runs, the gas valve gets its 24 volts and the gas is there, but nothing lights: no spark. Three tries, then 1 flash, locked out." },
  { id: "gp-valve", name: "The gas valve's coil is open", section: "ignition", answer: "valveCoil", level: 2, day: FREEZING, parts: { valveCoilOpen: true },
    fix: "Replace the gas valve.", why: "It sparks, and the valve gets 24 volts, but no gas reaches the manifold: zero. Power off, the valve's coil reads open." },
  { id: "gp-gas-off", name: "The gas cock is closed", section: "ignition", answer: "gasOff", level: 1, day: CHILLY, parts: { gasCockClosed: true },
    fix: "Open the gas cock (find out why it was closed).", why: "Spark, 24 volts at the valve, but zero at the valve's inlet: no gas is reaching the unit. The cock outside is closed." },
  { id: "gp-low-gas", name: "The gas supply pressure is low", section: "ignition", answer: "lowGas", level: 3, day: FREEZING, parts: { gasSupply: 2.0 },
    fix: "Call the gas utility: the supply should be 5 to 10 in. w.c.", why: "The valve opens on its 24 volts, but the inlet reads 2.0 in. w.c. (1.5 with the valve open) where it should be 5 to 10. With so little behind it, the manifold can't reach its setting and the burners won't carry: 1 flash after three tries." },
  { id: "gp-sensor", name: "The flame sensor is coated", section: "ignition", answer: "flameSensor", level: 2, day: COLD, parts: { rodClean: 0.1 },
    fix: "Clean the flame sensor with steel wool (or replace it).", why: "The burners light, then go out after a few seconds. The amber light flashes once: low flame signal. The sensor reads about half a microamp where 4 to 6 is normal." },

  // Safeties
  { id: "gp-limit", name: "The primary limit has failed open", section: "safeties", answer: "primaryLimit", level: 2, day: COLD, parts: { primaryLimitFailed: true },
    fix: "Replace the primary limit.", why: "4 flashes: the limit string is open, and the inducer and blower run with no flame. 24 volts across the limit, cold: it's open with nothing to trip it." },
  { id: "gp-rollout", name: "The rollout switch is tripped", section: "safeties", answer: "rollout", level: 3, day: CHILLY, parts: { rolloutTripped: true },
    fix: "Find why the flames rolled out (a blocked flue, a cracked heat exchanger), fix it, then reset the rollout switch.", why: "4 flashes, the same as a limit. But the 24 volts are across the rollout switch, not the limit. It's a manual reset, and it tripped for a reason: find it before you push the button." },

  // Cooling electrical
  { id: "gp-coil", name: "The contactor coil is open", section: "cooling", answer: "contactorCoil", level: 2, day: HOT, parts: { contactorCoilOpen: true },
    fix: "Replace the contactor.", why: "The coil gets its 24 volts and the contactor never pulls in. Power off, the coil reads open." },
  { id: "gp-contacts", name: "The contactor's contacts are pitted", section: "cooling", answer: "contacts", level: 2, day: SCORCHER, parts: { contactsPitted: true },
    fix: "Replace the contactor.", why: "The contactor pulls in, but there's 34 volts across its closed contacts: they're burned. The compressor runs on what's left." },
  { id: "gp-cap", name: "The run capacitor is weak", section: "cooling", answer: "capacitor", level: 2, day: HOT, parts: { hermUf: 22 },
    fix: "Replace the capacitor.", why: "The contactor pulls in, the fan runs, and the compressor hums and trips its overload. The HERM side reads 22 µF on a 45 µF capacitor." },
  { id: "gp-fan", name: "The condenser fan motor has failed", section: "cooling", answer: "condFan", level: 2, day: SCORCHER, parts: { condFanDead: true },
    fix: "Replace the condenser fan motor.", why: "The compressor runs and the condenser fan doesn't: the head pressure climbs until the high pressure switch opens (9 flashes). The fan gets its 240 volts; its winding reads open." },

  // Refrigerant and compressor
  { id: "gp-locked", name: "The compressor is locked", section: "compressor", answer: "compressorLocked", level: 3, day: WARM, parts: { compLocked: true },
    fix: "Replace the compressor.", why: "It hums and trips, like a weak capacitor. But the capacitor reads 45 µF and the windings read right: 0.8, 2.1 and 2.9 ohms. The compressor is stuck." },
  { id: "gp-leak", name: "It's low on charge", section: "compressor", answer: "lowCharge", level: 2, day: HOT, parts: { charge: 0.68 },
    fix: "Find and fix the leak, evacuate, weigh in the charge.", why: "Low suction, high superheat, and almost no subcooling: short of refrigerant." },
  { id: "gp-txv", name: "The TXV is restricted", section: "compressor", answer: "txv", level: 3, day: WARM, parts: { txvFlow: 0.4 },
    fix: "Replace the TXV (and the filter drier).", why: "Low suction and high superheat like a leak, but the subcooling is high: the refrigerant is backed up behind the valve, not missing." },
  { id: "gp-overcharge", name: "It's overcharged", section: "compressor", answer: "overcharge", level: 2, day: HOT, parts: { charge: 1.25 },
    fix: "Recover to the nameplate charge.", why: "High head, high subcooling, low superheat: too much refrigerant." },
  { id: "gp-outdoor-coil", name: "The outdoor coil is dirty", section: "compressor", answer: "dirtyOutdoorCoil", level: 2, day: SCORCHER, parts: { outdoorCoilOpen: 0.3 },
    fix: "Clean the outdoor coil.", why: "The fan runs, but the head pressure climbs until the high pressure switch opens: 9 flashes. Look at the coil: packed with cottonwood and dirt." },

  // Airflow
  { id: "gp-blower", name: "The blower motor has failed", section: "air", answer: "blowerMotor", level: 2, day: COLD, parts: { blowerDead: true },
    fix: "Replace the blower motor.", why: "The burners light, but no air moves, so the limit trips: 4 flashes, over and over, until 7 (five trips). The blower gets its 240 volts and its winding reads open." },
  { id: "gp-filter", name: "The filter is plugged", section: "air", answer: "dirtyFilter", level: 1, day: FREEZING, parts: { filterOpen: 0.2 },
    fix: "Replace the filter (and show them where it is).", why: "Weak air, and the limit trips after a few minutes of high fire. The blower runs and draws less than it should. The filter is packed with dust." },
  { id: "gp-duct", name: "The supply duct is off at the curb", section: "air", answer: "ductOff", level: 3, day: HOT, parts: { ductOff: true },
    fix: "Reconnect and seal the supply duct at the curb.", why: "The unit cools perfectly at the unit: a 20 degree drop, right superheat and subcooling. But the registers are barely cool: the air is going into the roof cavity." },
];

export function gpPartsFor(fault: GpFault | null): GpParts {
  return fault ? { ...GOOD_GP, ...fault.parts } : GOOD_GP;
}
export const gpCallNumber = (id: string) => GP_FAULTS.findIndex((f) => f.id === id) + 1;
export const gpFaultById = (id: string) => GP_FAULTS.find((f) => f.id === id);
