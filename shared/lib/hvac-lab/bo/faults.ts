/**
 * The boiler's service calls: a change to the parts and the day, nothing else (the unit works out every reading,
 * status and symptom). `why` is what the technician learns; `fix` is the repair.
 */
import { GOOD_BO, type BoParts } from "@/shared/lib/hvac-lab/bo/unit";

export type BoSection = "power" | "water" | "circulation" | "venting" | "safeties" | "ignition" | "gas";

export const BO_SECTIONS: readonly { readonly id: BoSection; readonly title: string; readonly text: string }[] = [
  { id: "power", title: "Power and controls", text: "The service switch, the transformer, the thermostat and the control itself." },
  { id: "water", title: "Water and pressure", text: "The fill valve, the expansion tank, the relief valve, low water and air." },
  { id: "circulation", title: "Circulation", text: "The circulator, its relay and the valves: is the hot water going anywhere?" },
  { id: "venting", title: "Vent damper", text: "The damper, its end switch and its harness: the control won't light without it." },
  { id: "safeties", title: "Safeties", text: "The spill switch, the rollout and the limit: what opened them." },
  { id: "ignition", title: "Pilot and ignition", text: "The spark, the pilot, the flame rod and the main valve." },
  { id: "gas", title: "Gas", text: "Is the gas there, and at the right pressure?" },
];

export type BoDiagnosis =
  | "switchOff" | "transformer" | "circRelay" | "sensor" | "statWire"
  | "lowWater" | "expansionTank" | "fillValve" | "air"
  | "circDead" | "circSeized" | "valveClosed"
  | "damperStuck" | "endSwitch" | "damperHarness"
  | "chimney" | "rollout" | "auxLimit"
  | "spark" | "pilotOrifice" | "flameRod" | "mainCoil"
  | "gasOff" | "lowGas";

export const BO_DIAGNOSES: Readonly<Record<BoDiagnosis, { readonly label: string; readonly group: string }>> = {
  switchOff: { label: "Service switch off", group: "Power and controls" },
  transformer: { label: "Control transformer open", group: "Power and controls" },
  circRelay: { label: "Control's circulator relay", group: "Power and controls" },
  sensor: { label: "Boiler temperature sensor", group: "Power and controls" },
  statWire: { label: "Thermostat wire broken", group: "Power and controls" },
  lowWater: { label: "Low water (cutoff tripped)", group: "Water and pressure" },
  expansionTank: { label: "Expansion tank waterlogged", group: "Water and pressure" },
  fillValve: { label: "Fill valve leaking through", group: "Water and pressure" },
  air: { label: "Air in the system", group: "Water and pressure" },
  circDead: { label: "Circulator motor", group: "Circulation" },
  circSeized: { label: "Circulator seized", group: "Circulation" },
  valveClosed: { label: "Isolation valve closed", group: "Circulation" },
  damperStuck: { label: "Vent damper stuck shut", group: "Vent damper" },
  endSwitch: { label: "Damper end switch", group: "Vent damper" },
  damperHarness: { label: "Damper harness", group: "Vent damper" },
  chimney: { label: "Blocked chimney (spill switch)", group: "Safeties" },
  rollout: { label: "Rollout switch tripped", group: "Safeties" },
  auxLimit: { label: "Aux limit failed open", group: "Safeties" },
  spark: { label: "No spark", group: "Pilot and ignition" },
  pilotOrifice: { label: "Pilot orifice plugged", group: "Pilot and ignition" },
  flameRod: { label: "Coated flame rod", group: "Pilot and ignition" },
  mainCoil: { label: "Gas valve main coil", group: "Pilot and ignition" },
  gasOff: { label: "Gas shut off", group: "Gas" },
  lowGas: { label: "Low gas pressure", group: "Gas" },
};

/** The day: outside and inside F, and how warm the boiler is when the tech walks up. */
export type BoDay = { readonly outdoorF: number; readonly insideF: number; readonly startWaterF: number };
const COLD: BoDay = { outdoorF: 22, insideF: 61, startWaterF: 82 };
const BITTER: BoDay = { outdoorF: 6, insideF: 57, startWaterF: 76 };
const CHILLY: BoDay = { outdoorF: 36, insideF: 64, startWaterF: 88 };
/** It has been running a while (the water calls show up on a warm boiler). */
const RUNNING: BoDay = { outdoorF: 25, insideF: 66, startWaterF: 150 };

export type BoFault = {
  readonly id: string;
  readonly name: string;
  readonly section: BoSection;
  readonly answer: BoDiagnosis;
  readonly level: 1 | 2 | 3;
  readonly day: BoDay;
  readonly parts: Partial<BoParts>;
  readonly fix: string;
  readonly why: string;
};

export const BO_FAULTS: readonly BoFault[] = [
  // Power and controls
  { id: "bo-switch", name: "The service switch is off", section: "power", answer: "switchOff", level: 1, day: COLD, parts: { switchOff: true },
    fix: "Turn the service switch on (and find out who turned it off and why).", why: "120 volts into the service switch, nothing out of it. The control's display is dark and nothing runs." },
  { id: "bo-transformer", name: "The control's transformer is open", section: "power", answer: "transformer", level: 2, day: CHILLY, parts: { transformerOpen: true },
    fix: "Replace the transformer (check the 24 volt wiring for a short first).", why: "The display is lit, so the control has its 120 volts. But the thermostat terminals read nothing: no 24 volts comes out of the transformer, so the call can't reach the control." },
  { id: "bo-circ-relay", name: "The control's circulator relay has failed", section: "power", answer: "circRelay", level: 3, day: COLD, parts: { circRelayFailed: true },
    fix: "Replace the control.", why: "The boiler fires and gets hot, but the circulator never runs: the control's circulator terminals read zero during the call. The motor reads its 58 ohms, so it's the control." },
  { id: "bo-sensor", name: "The boiler temperature sensor is open", section: "power", answer: "sensor", level: 2, day: COLD, parts: { sensorOpen: true },
    fix: "Replace the temperature sensor.", why: "The display reads Err: temperature sensor failure, and the boiler won't fire. Power off, the sensor reads open where it should be about 8 to 10 k at this water temperature." },
  { id: "bo-stat-wire", name: "A thermostat wire is broken", section: "power", answer: "statWire", level: 2, day: BITTER, parts: { openWires: ["statT1"] },
    fix: "Repair the thermostat wire.", why: "The control shows standby: it never sees the call. The thermostat is calling, but its terminals read nothing, while the control's T1 has its 24 volts. The wire between them is broken." },

  // Water and pressure
  { id: "bo-low-water", name: "The boiler is low on water", section: "water", answer: "lowWater", level: 2, day: COLD, parts: { fillPsi: 2 },
    fix: "Find the leak, refill to 12 psi, purge the air, and test the low-water cutoff.", why: "The display is dark, but there's 120 into the low-water cutoff and nothing out: it tripped. The gauge reads 2 psi cold where it should be about 12." },
  { id: "bo-tank", name: "The expansion tank is waterlogged", section: "water", answer: "expansionTank", level: 2, day: RUNNING, parts: { tankWaterlogged: true },
    fix: "Replace the expansion tank (or recharge its air), and check the relief valve seats clean.", why: "The relief valve drips once the boiler warms up: the pressure climbs to 30 psi as the water heats. A good tank holds the rise to a few psi. Tap the tank: it's full of water." },
  { id: "bo-fill", name: "The fill valve leaks through", section: "water", answer: "fillValve", level: 3, day: COLD, parts: { fillLeaks: true },
    fix: "Replace the fill valve (pressure-reducing valve).", why: "The pressure is high even with the boiler cold, and creeping up: the fill valve is letting city pressure in. The tank isn't the problem: the pressure is high before the water heats." },
  { id: "bo-air", name: "The system is full of air", section: "water", answer: "air", level: 2, day: CHILLY, parts: { airFree: 0.3 },
    fix: "Purge the air from each zone, check the air vents, and make sure the fill pressure is right.", why: "Gurgling, and the boiler hits its temperature fast while the house stays cool: the circulator runs, but it's pushing through air. Supply hot, return much cooler, and the circulator draws less than it should." },

  // Circulation
  { id: "bo-circ-dead", name: "The circulator motor has failed", section: "circulation", answer: "circDead", level: 2, day: COLD, parts: { circDead: true },
    fix: "Replace the circulator (or its motor cartridge).", why: "The boiler gets hot and the house doesn't: no flow. The circulator gets its 120 volts and draws nothing. Power off, its winding reads open." },
  { id: "bo-circ-seized", name: "The circulator is seized", section: "circulation", answer: "circSeized", level: 2, day: BITTER, parts: { circSeized: true },
    fix: "Replace the circulator (or its cartridge).", why: "No flow again, but the circulator hums and draws 1.6 amps: it has power and its winding is whole, and the rotor won't turn." },
  { id: "bo-valve", name: "A supply valve was left closed", section: "circulation", answer: "valveClosed", level: 1, day: CHILLY, parts: { valveClosed: true },
    fix: "Open the valve (and ask who closed it).", why: "The circulator runs and draws its normal current, but nothing moves: the return stays cold. A valve on the supply is closed." },

  // Vent damper
  { id: "bo-damper", name: "The vent damper is stuck shut", section: "venting", answer: "damperStuck", level: 2, day: COLD, parts: { damperStuck: true },
    fix: "Replace the vent damper.", why: "STA 18, then STA 20: the control drives the damper open and never hears the end switch. The damper gets its 24 volts, and the blade hasn't moved." },
  { id: "bo-end-switch", name: "The damper's end switch has failed", section: "venting", answer: "endSwitch", level: 3, day: CHILLY, parts: { endSwitchFailed: true },
    fix: "Replace the vent damper (the end switch is part of it).", why: "STA 20 again, but the blade is wide open. The damper gets its drive, and nothing comes back from the end switch, even at the damper's plug." },
  { id: "bo-harness", name: "The damper harness is broken", section: "venting", answer: "damperHarness", level: 3, day: COLD, parts: { openWires: ["damperBack"] },
    fix: "Repair or replace the damper harness.", why: "STA 20, the blade open, and 24 volts back from the end switch at the damper's plug: the damper is fine. At the control's terminal it's zero. The harness wire between them is broken." },

  // Safeties
  { id: "bo-chimney", name: "The chimney is blocked: the spill switch tripped", section: "safeties", answer: "chimney", level: 3, day: BITTER, parts: { chimneyOpen: 0.15 },
    fix: "Clear the chimney (a fallen liner, a nest), check draft, then reset the spill switch.", why: "STA 15: a limit is open. 24 volts across the spill switch at the draft hood: flue gas spilled out the hood and tripped it. It's a manual reset, and it tripped for a reason." },
  { id: "bo-rollout", name: "The rollout switch is tripped", section: "safeties", answer: "rollout", level: 3, day: COLD, parts: { rolloutTripped: true },
    fix: "Find why the flames rolled out (blocked flue passages, a cracked section), fix it, then reset the rollout.", why: "STA 15, the same as the spill switch. But this time the 24 volts are across the rollout switch, by the burners." },
  { id: "bo-aux-limit", name: "The aux limit has failed open", section: "safeties", answer: "auxLimit", level: 2, day: CHILLY, parts: { auxLimitFailed: true },
    fix: "Replace the aux limit.", why: "STA 15 on a cold boiler. The spill switch and the rollout are closed; the 24 volts are across the aux limit, and there's no heat to trip it. It's failed." },

  // Pilot and ignition
  { id: "bo-spark", name: "No spark: the pilot's insulator is cracked", section: "ignition", answer: "spark", level: 2, day: COLD, parts: { sparkDead: true },
    fix: "Replace the pilot assembly (or the electrode and cable).", why: "STA 6, then STA 10: the control tries for 15 seconds and waits 5 minutes. The pilot valve gets its 24 volts and the gas is there, but there's no spark to light it." },
  { id: "bo-pilot", name: "The pilot orifice is plugged", section: "ignition", answer: "pilotOrifice", level: 2, day: BITTER, parts: { pilotPlugged: true },
    fix: "Clean or replace the pilot orifice.", why: "It sparks, the pilot valve gets 24 volts, the gas is there at the inlet, and no pilot flame ever forms. The orifice is plugged." },
  { id: "bo-rod", name: "The flame rod is coated", section: "ignition", answer: "flameRod", level: 2, day: COLD, parts: { rodClean: 0.15 },
    fix: "Clean the flame rod (follow the boiler maker's instructions) and check its ground.", why: "The pilot lights, but the control can't prove it: under a microamp where a good pilot reads about 4. It never opens the main valve, and retries every 5 minutes." },
  { id: "bo-main-coil", name: "The gas valve's main coil is open", section: "ignition", answer: "mainCoil", level: 2, day: CHILLY, parts: { mainCoilOpen: true },
    fix: "Replace the gas valve.", why: "STA 8, running, with a good flame signal: the pilot is lit and proven. But the main burners never light, and the manifold reads zero. The main coil gets its 24 volts and reads open." },

  // Gas
  { id: "bo-gas-off", name: "The gas is shut off", section: "gas", answer: "gasOff", level: 1, day: COLD, parts: { gasCockClosed: true },
    fix: "Open the gas cock (find out why it was closed), then purge the pilot line.", why: "It sparks, the pilot valve has 24 volts, and the inlet reads zero: no gas reaching the boiler." },
  { id: "bo-low-gas", name: "The gas supply pressure is low", section: "gas", answer: "lowGas", level: 3, day: BITTER, parts: { gasSupply: 3.0 },
    fix: "Call the gas utility: the supply is under what the boiler needs.", why: "The pilot lights and proves, the main burners light, and the flame lifts off and drops out. Ten seconds, again, six times: soft lockout, STA 13. The inlet reads 3 in. w.c.; it needs about 7." },
];

export function boPartsFor(fault: BoFault | null): BoParts {
  return fault ? { ...GOOD_BO, ...fault.parts } : GOOD_BO;
}
export const boCallNumber = (id: string) => BO_FAULTS.findIndex((f) => f.id === id) + 1;
export const boFaultById = (id: string) => BO_FAULTS.find((f) => f.id === id);
