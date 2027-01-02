/**
 * The HVAC Lab's chiller plant: a water-cooled centrifugal chiller with its chilled water pump, condenser water pump and
 * cooling tower, serving a building. It follows Carrier's manuals for the AquaEdge 19XR with PIC6 controls on R-134a
 * [M]: Controls Operation and Troubleshooting (19XR-CLT-7T, "C1") and Start-Up, Operation and Maintenance
 * (19XR-CLT-24SS, "C2"). Where the two disagree, the newer controls guide (C1) wins, and the pick is noted.
 *
 * Start [M C1 p. 26]: pre-start checks (oil warm enough, timers done, no alarms) -> both water pumps on -> both flows
 * proven within the Water Flow Verify Time (5 min) -> guide vanes closed (below 4%) -> oil pump on, oil pressure to
 * 18 psid within the Oil Press Verify Time (40 s) -> 40 s of prelube -> compressor start -> ramp loading.
 * Running: holds leaving chilled water at the control point (45 F, 1 F deadband) with the inlet guide vanes, under
 * the capacity overrides (hold, then unload) for high condenser pressure (140 psig), low evaporator refrigerant
 * temperature (36 F), high motor temperature (200 F) and high current (100%).
 * Stop: vanes close, the compressor stops below 70% amps / 4% vanes / after 4 min, 120 s of post-lube (C1; C2 says
 * 60 s), then the pumps. Restart waits 15 min start-to-start and 2 min stop-to-start (C1 defaults).
 * Alarms trip and latch until reset at the controller (manual) or clear by themselves (automatic, sensor faults);
 * alerts don't stop the machine.
 * Water flow is proven by flow switches (C1 p. 71: Water Flow Determination = 1, Flow Switch; the default proves it
 * from saturated temperatures, which the manuals don't describe).
 * The cooling tower's fan staging follows the older PIC II manual (C3 p. 38), since PIC6's isn't published; its
 * entering-water terms only. [T] marks the training plant's own numbers where the manuals give none.
 *
 * Pure module.
 */
import { satPsig } from "@/shared/lib/hvac-lab/ch/r134a";

export type ChWireId = "chwSwitchLead" | "cwSwitchLead" | "oilPumpLead" | "lcwSensorLead";

export type ChParts = {
  readonly openWires: readonly ChWireId[];
  /** The main disconnect has been left open (someone locked it out and walked away). */
  readonly mainOff: boolean;
  /** The control power transformer's fuse: the controller and starter controls go dark. */
  readonly ctrlFuseOpen: boolean;
  /** The utility swapped two phases: BAC instead of ABC. */
  readonly phaseReversed: boolean;
  /** One phase of the incoming power is lost (a blown main fuse). */
  readonly phaseLost: boolean;
  /** The utility's voltage is low. */
  readonly lowLine: boolean;
  readonly chwPumpDead: boolean;
  readonly cwPumpDead: boolean;
  /** The chilled water flow switch's paddle has broken off: it never closes. */
  readonly chwSwitchFailed: boolean;
  /** A valve on the chilled water loop is closed: the pump runs against it. */
  readonly chwValveClosed: boolean;
  /** 1 a clean condenser water strainer. */
  readonly cwStrainer: number;
  readonly towerFanDead: boolean;
  /** The tower bypass valve is stuck to the tower: all the water goes over the fill, even in cold weather. */
  readonly bypassStuck: boolean;
  /** 1 clean tubes. */
  readonly condTubes: number;
  readonly evapTubes: number;
  /** 1 the full charge. */
  readonly charge: number;
  readonly oilPumpDead: boolean;
  /** 1 a clean oil filter. */
  readonly oilFilter: number;
  readonly oilHeaterOpen: boolean;
  /** The motor's refrigerant cooling line is restricted: the windings run hot. */
  readonly motorCoolingRestricted: boolean;
  readonly lcwSensorOpen: boolean;
  readonly evapTransducerFailed: boolean;
  /** The guide vane actuator has failed with the vanes stuck part open. */
  readonly vanesStuck: boolean;
};

export const GOOD_CH: ChParts = {
  openWires: [], mainOff: false, ctrlFuseOpen: false, phaseReversed: false, phaseLost: false, lowLine: false, chwPumpDead: false, cwPumpDead: false,
  chwSwitchFailed: false, chwValveClosed: false, cwStrainer: 1, towerFanDead: false, bypassStuck: false, condTubes: 1, evapTubes: 1, charge: 1,
  oilPumpDead: false, oilFilter: 1, oilHeaterOpen: false, motorCoolingRestricted: false, lcwSensorOpen: false, evapTransducerFailed: false, vanesStuck: false,
};

/** What the technician controls, and the day. */
export type ChControls = {
  /** The chiller's main disconnect (480 V to the starter). */
  readonly disconnect: boolean;
  /** The controller's Local ON / OFF. */
  readonly run: boolean;
  /** Reset Alarms at the controller: switching it on clears latched alarms whose conditions have cleared. */
  readonly reset: boolean;
  readonly lifted: readonly ChWireId[];
  /** Outdoor wet bulb, F: what the cooling tower can cool to. */
  readonly wetBulbF?: number;
  /** The building's cooling load, 0 to 1 of the chiller's 500 tons. */
  readonly load?: number;
  /** The chilled water coming back from the building when the tech arrives, F. */
  readonly startEcwF?: number;
  /** The oil sump when the tech arrives, F. */
  readonly startOilF?: number;
  /** The leaving chilled water setpoint typed in at the screen, F. */
  readonly lcwSp?: number;
  /** Outputs run by hand from the screen's controls test; only while the chiller is stopped. */
  readonly test?: ChTestOutputs;
  /** Counts presses of Reset at the screen; each press clears the latched alarms once. */
  readonly alarmResets?: number;
};
export type ChTestOutputs = { readonly chwPump?: boolean; readonly cwPump?: boolean; readonly oilPump?: boolean; readonly towerFan?: boolean };
/** The controls test answers only with the chiller switched off at the screen (Local OFF). */
export const chCanTest = (s: { readonly control: boolean; readonly phase: Phase; readonly ctl: ChControls }) => s.control && !s.ctl.run && (s.phase === "off" || s.phase === "tripped");
export const chSetpoint = (c: ChControls) => c.lcwSp ?? SETPOINT;
export const CH_CONTROLS: ChControls = { disconnect: true, run: true, reset: false, lifted: [] };

// ------------------------------------------------------------------ the numbers
export const TONS = 500; // [T]
export const RLA = 380; // [T] amps at 460 V
export const CHW_GPM = 1200; // [T] 2.4 gpm per ton
export const CW_GPM = 1500; // [T] 3.0 gpm per ton
export const SETPOINT = 45; // [M C1 p. 67]
export const DEADBAND = 1; // [M C1 p. 69]
export const TIMES = {
  flowVerify: 300, // [M C1 p. 69]
  oilVerify: 40, // [M C1 p. 69]
  prelube: 40, // [M C1 p. 26]
  postlube: 120, // [M C1 p. 27; C2 says 60]
  startToStart: 900, // [M C1 p. 74]
  stopToStart: 120, // [M C1 p. 74]
  softStopMax: 240, // [M C1 p. 27]
  /** [T] a wye-delta start: 10 s on the wye before the transition. */
  starting: 10,
} as const;
export const LIMITS = {
  condOverride: 140, // [M C1 p. 70] psig
  condCutout: 160, // [M C1 p. 70] psig (cooling-only unit)
  evapTrip: 33, // [M C1 p. 70] F, trips at trip point + 1
  evapOverride: 36, // [M] trip point + 3 F
  motorOverride: 200, // [M C1 p. 70]
  motorTrip: 220, // [M older PIC II, C3 p. 35; PIC6's isn't published]
  oilMin: 18, // [M C1 p. 26] psid to start
  oilCutout: 15, // [M C2 p. 13] psid while running
  oilStartF: 140, // [M C1 p. 27] start delayed while the sump is below this (and below evap sat + 50)
} as const;

// ------------------------------------------------------------------ the codes [M C1 Tables 21, 22]
export type Code =
  | "A200" | "A216" | "A250" | "A251" | "A252" | "A255" | "A257" | "A261" | "A267" | "A401" | "A403" | "A410"
  | "T101" | "T151" | "T152" | "T162";
export const CODE_TEXT: Readonly<Record<Code, string>> = {
  A200: "Alm-200 Sensor Fault \u2014 Leaving Chilled Water",
  A216: "Alm-216 Sensor Fault \u2014 Evaporator Pressure",
  A250: "Alm-250 Protective Limit \u2014 Oil Pressure Difference Failure",
  A251: "Alm-251 Protective Limit \u2014 Low Chilled Water Flow",
  A252: "Alm-252 Protective Limit \u2014 Low Condenser Water Flow",
  A255: "Alm-255 Protective Limit \u2014 High Motor Temperature",
  A257: "Alm-257 Protective Limit \u2014 High Condenser Temperature",
  A261: "Alm-261 Protective Limit \u2014 Evaporator Frozen",
  A267: "Alm-267 Protective Limit \u2014 Guide Vane Fault",
  A401: "Alm-401 ISM Fault \u2014 Line Phase Loss",
  A403: "Alm-403 ISM Fault \u2014 Low Line Voltage",
  A410: "Alm-410 ISM Fault \u2014 Phase Reversal Trip",
  T101: "Alt-101 Prestart Alert \u2014 Low Oil Temperature",
  T151: "Alt-151 Process Alert \u2014 High Evaporator Approach",
  T152: "Alt-152 Process Alert \u2014 High Condenser Approach",
  T162: "Alt-162 Process Alert \u2014 Low Refrigerant Charge",
};
/** Alarms that clear by themselves when the reading comes back (sensor faults) [M C1 p. 39]. */
const AUTO_RESET: readonly Code[] = ["A200", "A216"];

// ------------------------------------------------------------------ the state
export type Phase = "dark" | "off" | "timeout" | "prestart" | "pumps" | "vanes" | "oil" | "prelube" | "starting" | "running" | "softStop" | "postlube" | "tripped";

export type ChState = {
  readonly time: number;
  readonly line: boolean;
  readonly control: boolean;
  readonly phase: Phase;
  readonly phaseTime: number;
  readonly sinceStart: number;
  readonly sinceStop: number;
  /** Latched alarms (shut the machine down), and alerts (don't). */
  readonly alarms: readonly Code[];
  readonly alerts: readonly Code[];
  /** Every alarm and alert since the tech arrived, newest last. */
  readonly history: readonly Code[];
  readonly chwPumpOut: boolean;
  readonly cwPumpOut: boolean;
  readonly oilPumpOut: boolean;
  readonly compOut: boolean;
  readonly towerLow: boolean;
  readonly towerHigh: boolean;
  readonly chwFlow: number;
  readonly cwFlow: number;
  readonly chwProven: boolean;
  readonly cwProven: boolean;
  /** Guide vane position, %: what the vanes are, and what the controller asks for. */
  readonly vanes: number;
  readonly vaneCmd: number;
  readonly compRunning: boolean;
  /** Capacity, 0 to 1 of 500 tons. */
  readonly capacity: number;
  readonly ecw: number;
  readonly lcw: number;
  readonly ecdw: number;
  readonly lcdw: number;
  readonly evapSatF: number;
  readonly condSatF: number;
  readonly oilDp: number;
  readonly oilF: number;
  readonly motorF: number;
  /** Percent of RLA. */
  readonly amps: number;
  /** What the controller is doing about it: "Override — High Condenser Pressure"... */
  readonly override: string;
  readonly ctl: ChControls;
  readonly parts: ChParts;
};

const approach = (now: number, target: number, tau: number, dt: number) => now + (target - now) * (1 - Math.exp(-dt / tau));
const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x));

export function powerOf(parts: ChParts, c: ChControls) {
  const live = (w: ChWireId) => !parts.openWires.includes(w) && !c.lifted.includes(w);
  const line = c.disconnect && !parts.mainOff;
  return { live, line, control: line && !parts.ctrlFuseOpen };
}

export function startCh(parts: ChParts, c: ChControls = CH_CONTROLS): ChState {
  const ecw = c.startEcwF ?? 56;
  return {
    time: 0, line: false, control: false, phase: "off", phaseTime: 0, sinceStart: TIMES.startToStart, sinceStop: TIMES.stopToStart, alarms: [], alerts: [], history: [],
    chwPumpOut: false, cwPumpOut: false, oilPumpOut: false, compOut: false, towerLow: false, towerHigh: false, chwFlow: 0, cwFlow: 0, chwProven: false, cwProven: false,
    vanes: parts.vanesStuck ? 32 : 0, vaneCmd: 0, compRunning: false, capacity: 0, ecw, lcw: ecw, ecdw: (c.wetBulbF ?? 72) + 10, lcdw: (c.wetBulbF ?? 72) + 10,
    evapSatF: ecw - 2, condSatF: (c.wetBulbF ?? 72) + 10, oilDp: 0, oilF: c.startOilF ?? (parts.oilHeaterOpen ? 92 : 146), motorF: 95, amps: 0, override: "", ctl: c, parts,
  };
}

/** One step of dt seconds. */
export function stepCh(prev: ChState, parts: ChParts, c: ChControls, dt: number): ChState {
  const p = powerOf(parts, c);
  const wb = c.wetBulbF ?? 72;
  const load = c.load ?? 0.7;
  const time = prev.time + dt;
  let { phase, phaseTime, sinceStart, sinceStop, alarms, alerts, history } = prev;
  phaseTime += dt;
  sinceStart += dt;
  sinceStop += dt;
  const go = (next: Phase) => { phase = next; phaseTime = 0; };
  const raise = (code: Code) => {
    if (!alarms.includes(code)) { alarms = [...alarms, code]; history = [...history, code]; }
  };
  const alert = (code: Code, on: boolean) => {
    if (on && !alerts.includes(code)) { alerts = [...alerts, code]; history = [...history, code]; }
    if (!on && alerts.includes(code)) alerts = alerts.filter((x) => x !== code);
  };

  // The readings the controller sees (a failed sensor reads out of range).
  const lcwSensed = parts.lcwSensorOpen || !p.live("lcwSensorLead") ? -40 : prev.lcw;
  const evapSensed = parts.evapTransducerFailed ? null : prev.evapSatF;
  // Line problems the starter's module sees as soon as it has power [M C1 p. 47-48].
  if (p.control && parts.phaseReversed) raise("A410");
  if (p.control && parts.phaseLost) raise("A401");
  // Sensor faults: they stop the machine and clear on their own when the reading comes back [M C1 p. 39].
  if (p.control) {
    if (lcwSensed < -39) raise("A200");
    else if (alarms.includes("A200")) alarms = alarms.filter((x) => x !== "A200");
    if (evapSensed === null) raise("A216");
    else if (alarms.includes("A216")) alarms = alarms.filter((x) => x !== "A216");
  }
  // Reset Alarms clears the manual ones (their conditions are checked again at once).
  if ((c.reset && !prev.ctl.reset) || (c.alarmResets ?? 0) > (prev.ctl.alarmResets ?? 0)) alarms = alarms.filter((x) => AUTO_RESET.includes(x));

  const tripped = alarms.length > 0;
  if (!p.control) { if (phase !== "dark") go("dark"); }
  else if (phase === "dark") go("off");
  if (p.control) {
    if (tripped && phase !== "tripped" && phase !== "postlube") go(prev.compRunning || phase === "running" || phase === "starting" ? "postlube" : "tripped");
    if (!tripped && phase === "tripped") go("off");
    if (!c.run && ["prestart", "pumps", "vanes", "oil", "prelube"].includes(phase)) go("off");
    if (!c.run && (phase === "running" || phase === "starting")) go("softStop");
    switch (phase) {
      case "off":
      case "timeout":
        if (c.run && !tripped) {
          if (sinceStart < TIMES.startToStart || sinceStop < TIMES.stopToStart) { if (phase !== "timeout") go("timeout"); }
          else go("prestart");
        }
        break;
      case "prestart": {
        // [M C1 p. 26-27] the start waits while the oil is cold.
        const cold = prev.oilF <= LIMITS.oilStartF && prev.oilF <= prev.evapSatF + 50;
        alert("T101", cold);
        if (!cold && phaseTime >= 1) go("pumps");
        break;
      }
      case "pumps":
        if (prev.chwProven && prev.cwProven && phaseTime > 5) go("vanes");
        else if (phaseTime >= TIMES.flowVerify) raise(!prev.chwProven ? "A251" : "A252");
        break;
      case "vanes":
        if (prev.vanes < 4) go("oil");
        else if (phaseTime >= 30) raise("A267"); // [T] how long it waits for the vanes to close
        break;
      case "oil":
        if (prev.oilDp >= LIMITS.oilMin) go("prelube");
        else if (phaseTime >= TIMES.oilVerify) raise("A250");
        break;
      case "prelube":
        if (phaseTime >= TIMES.prelube) { go("starting"); sinceStart = 0; }
        break;
      case "starting":
        if (phaseTime >= TIMES.starting) go("running");
        break;
      case "running":
        // While running: flows must hold, oil must hold [M C2 p. 13], and the cutouts.
        if (!prev.chwProven) raise("A251");
        if (!prev.cwProven) raise("A252");
        if (prev.oilDp < LIMITS.oilCutout && phaseTime > 10) raise("A250");
        break;
      case "softStop":
        if (prev.amps < 70 || prev.vanes < 4 || phaseTime >= TIMES.softStopMax) { go("postlube"); sinceStop = 0; }
        break;
      case "postlube":
        if (phaseTime >= TIMES.postlube) go(tripped ? "tripped" : "off");
        break;
    }
    if (phase === "postlube" && phaseTime === 0) sinceStop = 0;
  }

  // ---------------------------------------------------------------- outputs
  const on = (...ph: Phase[]) => p.control && ph.includes(phase);
  // The screen's controls test: outputs by hand, with the chiller switched off.
  const test: ChTestOutputs = chCanTest({ control: p.control, phase, ctl: c }) ? (c.test ?? {}) : {};
  const water = on("pumps", "vanes", "oil", "prelube", "starting", "running", "softStop", "postlube");
  const chwPumpOut = water || Boolean(test.chwPump);
  const cwPumpOut = water || Boolean(test.cwPump);
  const oilPumpOut = on("oil", "prelube", "starting", "running", "softStop", "postlube") || Boolean(test.oilPump);
  const compOut = on("starting", "running", "softStop");
  // The compressor runs if its starter has good power: a lost phase or reversed rotation never lets it.
  const powerGood = p.line && !parts.phaseLost && !parts.phaseReversed;
  const compRunning = compOut && powerGood;

  // Water.
  const chwFlow = chwPumpOut && powerGood && !parts.chwPumpDead && !parts.chwValveClosed ? CHW_GPM : 0;
  const cwFlow = cwPumpOut && powerGood && !parts.cwPumpDead ? CW_GPM * parts.cwStrainer : 0;
  // Each flow switch closes above a third of design flow [T].
  const chwProven = chwFlow > CHW_GPM / 3 && !parts.chwSwitchFailed && p.live("chwSwitchLead");
  const cwProven = cwFlow > CW_GPM / 3 && p.live("cwSwitchLead");

  // Guide vanes: closed when not running; the controller holds leaving water at the set point, within the overrides.
  let override = "";
  let vaneCmd = prev.vaneCmd;
  if (!compRunning || phase === "softStop") vaneCmd = Math.max(0, vaneCmd - 2 * dt);
  else {
    const err = lcwSensed - chSetpoint(c);
    // [M C1 p. 30-31] the overrides hold, then unload.
    let hold = false;
    let unload = false;
    const condPsig = satPsig(prev.condSatF);
    if (condPsig > LIMITS.condOverride) { hold = true; override = "Override \u2014 High Condenser Pressure"; if (condPsig > LIMITS.condOverride + 2.4) unload = true; }
    if (prev.evapSatF < LIMITS.evapOverride) { hold = true; override = "Override \u2014 Low Evap Refrig Temp"; if (prev.evapSatF < LIMITS.evapOverride - 1) unload = true; }
    if (prev.motorF > LIMITS.motorOverride) { hold = true; override = "Override \u2014 High Motor Temperature"; if (prev.motorF > LIMITS.motorOverride + 10) unload = true; }
    if (prev.amps > 100) { hold = true; override = "Override \u2014 High Motor Current"; if (prev.amps > 105) unload = true; }
    // Ramp loading: no more than 10% of motor load a minute [M C1 p. 69] while it comes up.
    const ramping = phaseTime < 360 && phase === "running";
    const rate = ramping ? 0.2 : 0.5; // [T] % per second
    if (unload) vaneCmd -= 0.5 * dt;
    else if (err > DEADBAND / 2 && !hold) vaneCmd += rate * dt;
    else if (err < -DEADBAND / 2) vaneCmd -= rate * dt;
    vaneCmd = clamp(vaneCmd, 0, 80); // [M C1 p. 69] GV1 travel limit 80%
  }
  const vanes = parts.vanesStuck ? 32 : approach(prev.vanes, vaneCmd, 3, dt);

  // ---------------------------------------------------------------- the plant
  // Capacity follows the vanes (80% open is full load), less what a starved evaporator or a lost lift costs.
  const lift = prev.condSatF - prev.evapSatF;
  const liftLoss = lift < 25 ? clamp((25 - lift) / 15, 0, 0.7) : 0;
  const capacity = compRunning && chwFlow > 0 ? clamp((vanes / 80) * (1 - liftLoss), 0, 1.05) : 0;
  // Chilled water: the building warms the loop; the chiller cools it. [T] the loop takes about 10 minutes to swing 10 F.
  const range = chwFlow > 0 ? (10 * capacity * CHW_GPM) / chwFlow : 0;
  const ecw = clamp(prev.ecw + (dt * (load - capacity) * 10) / 600, 40, 78);
  const lcw = chwFlow > 0 ? ecw - range : approach(prev.lcw, ecw, 120, dt);
  // Condenser water: the tower cools it toward the wet bulb, its fan staged on the entering water [M C3 p. 38].
  const rejected = capacity * 1.2;
  const staged = prev.towerLow && !prev.ctl.test?.towerFan;
  const towerLow = Boolean(test.towerFan) || (p.control && prev.cwProven && (staged ? prev.ecdw >= 62 : prev.ecdw > 65));
  const towerHigh = p.control && prev.cwProven && (prev.towerHigh ? prev.ecdw >= 72 : prev.ecdw > 75);
  const fanMoving = !parts.towerFanDead && powerGood && (towerHigh || towerLow);
  const towerApproach = (fanMoving ? (towerHigh ? 6 : 9) : 22) * Math.max(rejected, 0.25);
  // [M C2 p. 39] a field-supplied condenser water temperature control: the tower bypass valve sends water around the
  // tower to hold it at 65 F [T] in cold weather.
  const ecdw = approach(prev.ecdw, parts.bypassStuck ? wb + towerApproach : Math.max(wb + towerApproach, 65), 180, dt);
  const lcdw = cwFlow > 0 ? ecdw + (10 * rejected * CW_GPM) / cwFlow : approach(prev.lcdw, ecdw, 120, dt);
  // Refrigerant: each vessel's saturation sits an approach from its leaving water [T: design 2 to 3 F].
  const feed = clamp(1 - (1 - parts.charge) * 2.5, 0.2, 1);
  // Too little lift starves the evaporator (the float can't pass enough liquid) [M C2 p. 12, C3 p. 38].
  const evapApproach = (1.5 + 1.5 * capacity) / parts.evapTubes + (1 - feed) * 14 + liftLoss * 26;
  const condApproach = (1.2 + 1.3 * capacity) / parts.condTubes - (1 - feed) * 1.5;
  const evapTarget = compRunning ? lcw - evapApproach : chwFlow > 0 ? lcw - 1 : prev.lcw - 2;
  const condTarget = compRunning ? (cwFlow > 0 ? lcdw + condApproach : prev.condSatF + 40) : cwFlow > 0 ? lcdw + 1 : ecdw + 2;
  const evapSatF = approach(prev.evapSatF, evapTarget, 25, dt);
  const condSatF = approach(prev.condSatF, Math.min(condTarget, 135), 25, dt);
  // Oil: the pump builds pressure through the filter; the heater keeps the sump warm while it's off [M C1 p. 27].
  const oilRunning = oilPumpOut && powerGood && !parts.oilPumpDead && p.live("oilPumpLead");
  const oilDp = approach(prev.oilDp, oilRunning ? 28 * parts.oilFilter : 0, 4, dt);
  const heaterOn = p.control && !compRunning && !parts.oilHeaterOpen && prev.oilF < 152;
  const oilF = approach(prev.oilF, compRunning ? 140 : heaterOn ? 156 : 80, compRunning ? 300 : 1800, dt);
  // Motor amps (% RLA) follow load and lift; the windings warm with them.
  const amps = compRunning ? (phase === "starting" ? 100 : clamp(15 + 80 * capacity * (lift / 55), 12, 130)) : 0;
  const motorF = approach(prev.motorF, compRunning ? 110 + 0.5 * amps + (parts.motorCoolingRestricted ? 110 : 0) : 85, 240, dt);

  // Trips on the readings [M C1 Appendix A].
  if (compRunning && phase === "running") {
    if (satPsig(condSatF) > LIMITS.condCutout) raise("A257");
    if (evapSatF <= LIMITS.evapTrip + 1) raise("A261");
    if (motorF > LIMITS.motorTrip) raise("A255");
  }
  // Undervoltage: below 85% at the start [M C1 p. 47].
  if (p.control && parts.lowLine && (phase === "prelube" || phase === "starting")) raise("A403");
  // Alerts while running [M C1 Table 22].
  const runningSteady = compRunning && phase === "running" && phaseTime > 120;
  alert("T151", runningSteady && lcw - evapSatF > 5);
  alert("T152", runningSteady && condSatF - lcdw > 6);
  alert("T162", runningSteady && feed < 0.9 && lcw - evapSatF > 3 + 2);

  return {
    time, line: p.line, control: p.control, phase, phaseTime, sinceStart, sinceStop, alarms, alerts, history,
    chwPumpOut, cwPumpOut, oilPumpOut, compOut, towerLow, towerHigh, chwFlow, cwFlow, chwProven, cwProven,
    vanes, vaneCmd, compRunning, capacity, ecw, lcw, ecdw, lcdw, evapSatF, condSatF, oilDp, oilF, motorF, amps, override, ctl: c, parts,
  };
}

// ------------------------------------------------------------------ what a technician reads off it
export type ChGauge = "evap" | "cond" | "oil";
export type ChProbe = "ecw" | "lcw" | "ecdw" | "lcdw" | "oilSump";
export function readGauge(s: ChState, g: ChGauge): number {
  if (g === "oil") return s.oilDp;
  return satPsig(g === "evap" ? s.evapSatF : s.condSatF);
}
export function readProbe(s: ChState, pr: ChProbe): number {
  switch (pr) {
    case "ecw":
      return s.ecw;
    case "lcw":
      return s.lcw;
    case "ecdw":
      return s.ecdw;
    case "lcdw":
      return s.lcdw;
    case "oilSump":
      return s.oilF;
  }
}
/** Water pressure drop across a vessel, psi: it tells the flow. [T] 8 psi across the evaporator and 7 across the condenser at design flow. */
export const evapDropPsi = (s: ChState) => 8 * (s.chwFlow / CHW_GPM) ** 2;
export const condDropPsi = (s: ChState) => 7 * (s.cwFlow / CW_GPM) ** 2;
