/**
 * The HVAC Lab's air handler: a single-duct VAV air handling unit in a school, served by the building's chilled water
 * (the chiller plant) and hot water (the boiler plant). Its parts, in the air's order: outdoor and return air dampers on
 * one spring-return actuator, the mixing box with its mixed air sensor, the filter bank, the hot water preheat coil, the
 * freezestat across the coil, the chilled water coil, the belt-driven supply fan on an ABB ACH580 drive, and the supply
 * duct with its static pressure tap, duct smoke detector and supply air sensor.
 *
 * Sources (the research pack, gold_assets/research/ahu_lab/RESEARCH.md, page-cited there):
 * [G36] ASHRAE Guideline 36 as published in its free addenda and LBNL's open implementation: the fan-failure rule (15 s,
 *   Level 2), the fixed dry bulb economizer high limit (75 F), the filter alarm (10 min, scaled with airflow ^1.4), the
 *   freezestat shutdown (fan off, outdoor air closed, chilled water valve 100%, heating valve open), the SAT requests
 *   (setpoint + 5 F for 2 min).
 * [ABB] ACH580 HVAC firmware manual: AI1 speed reference, DI1 start, DI4 start interlock 1, RO3 fault relay (25-26 made on
 *   a fault), faults 3130 (input phase loss) and 80A0 (AI supervision, aux 0001: AI1 below its minimum).
 * [BEL] Belimo LF24-SR, AFRB24-SR: 24 VAC on wires 1 (common) and 2, a 2-10 VDC command on wire 3, 2-10 VDC position
 *   feedback on wire 5, spring return on power loss.
 * [FZ] Honeywell L482A / JCI A70: a manual-reset low-limit, its capillary tripping when any foot of it is below the
 *   setpoint (38 F here). [SD] System Sensor D4120: the alarm latches until reset at the detector.
 * [PNNL] the conventional sequence: SAT setpoint 55 F, the economizer holding mixed air, minimum outdoor air.
 * [T] the training unit's own numbers where no source gives one; they are tuned so a healthy unit holds its setpoints in
 * every season and each fault shows the way it does in the field.
 *
 * Pure module.
 */

export type AhWireId = "speedLead";

export type AhParts = {
  readonly openWires: readonly AhWireId[];
  /** The 24 V control transformer's built-in breaker has tripped (a shorted actuator lead). */
  readonly ctrlBreaker: boolean;
  /** Someone pressed Off on the drive's keypad and left it there. */
  readonly driveOff: boolean;
  /** One of the drive's input fuses (in its disconnect) has blown. */
  readonly phaseLost: boolean;
  /** The duct smoke detector is in alarm (its chamber is dirty): its contact in the fan's safety string is open. */
  readonly smoke: boolean;
  /** The freezestat's capillary has lost its charge: it reads as frozen and won't reset. */
  readonly freezestatFailed: boolean;
  readonly beltBroken: boolean;
  /** 1 clean filters; less is loaded. */
  readonly filters: number;
  /** The fan-proving switch's tube has come off its fitting. */
  readonly proofTubeOff: boolean;
  /** The duct static tube has come off the transducer: it reads zero. */
  readonly staticTubeOff: boolean;
  /** The static transducer has failed with its output pegged at full scale. */
  readonly staticPegged: boolean;
  /** The chilled water valve's actuator has failed, its valve shut. */
  readonly chwActuatorDead: boolean;
  /** The chilled water valve's seat is worn: water passes when it's closed (fraction of full flow). */
  readonly chwLeak: number;
  /** The hot water valve's actuator has failed, its valve shut. */
  readonly hwActuatorDead: boolean;
  readonly hwLeak: number;
  /** The chilled water the plant sends, F (44 normal). */
  readonly chwSupplyF: number;
  /** 1 a clean chilled water strainer. */
  readonly strainer: number;
  /** The mixing damper actuator has failed: its spring holds the outdoor air closed. */
  readonly damperActuatorDead: boolean;
  /** The outdoor air damper's crank has slipped on its shaft: the blades sit wide open whatever the actuator does. */
  readonly oaLinkageSlipped: boolean;
  readonly satOpen: boolean;
  /** Water in the mixed air sensor's box: a leakage path across the thermistor (ohms in parallel), so it reads warm. */
  readonly matLeakOhms: number;
  /** A corroded splice in the outdoor air sensor's lead (ohms in series), so it reads cold. */
  readonly oatSeriesOhms: number;
};

export const GOOD_AH: AhParts = {
  openWires: [], ctrlBreaker: false, driveOff: false, phaseLost: false, smoke: false, freezestatFailed: false, beltBroken: false, filters: 1,
  proofTubeOff: false, staticTubeOff: false, staticPegged: false, chwActuatorDead: false, chwLeak: 0, hwActuatorDead: false, hwLeak: 0, chwSupplyF: 44,
  strainer: 1, damperActuatorDead: false, oaLinkageSlipped: false, satOpen: false, matLeakOhms: Infinity, oatSeriesOhms: 0,
};

/** What the technician controls, and the day. */
export type AhControls = {
  /** The drive's disconnect (480 V to the drive and the control transformer). */
  readonly disconnect: boolean;
  /** The unit's occupied command at the controller. */
  readonly run: boolean;
  /** Reset: the controller's alarms, the drive's fault and the freezestat's button. */
  readonly reset: boolean;
  readonly lifted: readonly AhWireId[];
  /** Outdoor air, F. */
  readonly oatF?: number;
  /** The building's cooling load, 0 to 1 of design. */
  readonly load?: number;
  /** The rooms when the tech arrives, F. */
  readonly startZoneF?: number;
  /** Operator overrides from the service tool (a laptop on the controller's USB port): each output held where the tech
   * puts it instead of where the program would, until released. They win over the program's own logic, the freeze
   * response included, the way an operator's override does; the hard-wired safeties (the freezestat and the smoke
   * detector in the drive's interlock) still stop the fan. */
  readonly overrides?: AhOverrides;
  /** When each override runs out, in the unit's own seconds (an override with a time limit); none: it holds until
   * released. Past it, the output goes back to the program. */
  readonly overrideUntil?: Readonly<Partial<Record<keyof AhOverrides, number>>>;
  /** The controller's alarm reset from the service tool (a count: each press adds one): clears its latched alarms only (a freezestat still tripped or
   * a drive still faulted raises its alarm again). The bench's Reset also presses the freezestat's button and the
   * drive's reset. */
  readonly alarmResets?: number;
  /** Setpoints changed from the service tool; none: the design ones (SAT_SP, STATIC_SP, MIN_OA). */
  readonly satSp?: number;
  readonly staticSp?: number;
  /** Minimum outdoor air, 0 to 1. */
  readonly minOa?: number;
};
export type AhOverrides = {
  /** BO1, the supply fan's start. */
  readonly fan?: boolean;
  /** AO1, the fan's speed, % (2-10 V). */
  readonly speed?: number;
  /** AO2, the chilled water valve, %. */
  readonly chw?: number;
  /** AO3, the hot water valve, %. */
  readonly hw?: number;
  /** AO4, the outdoor air damper, %. */
  readonly oa?: number;
};
/** The setpoints the program is working to. The economizer's mixed air target moves with the supply air's. */
export const ahSetpoints = (c: AhControls) => {
  const sat = c.satSp ?? SAT_SP;
  return { sat, static: c.staticSp ?? STATIC_SP, minOa: c.minOa ?? MIN_OA, mat: MAT_SP + (sat - SAT_SP) };
};
export const AH_CONTROLS: AhControls = { disconnect: true, run: true, reset: false, lifted: [] };

// ------------------------------------------------------------------ the numbers
export const SAT_SP = 55; // [PNNL]
export const STATIC_SP = 1.5; // [T] in. w.c. at the sensor two-thirds down the duct
export const MAT_SP = 53; // [T] the economizer's mixed air target (SAT less the fan's heat)
export const MIN_OA = 0.3; // [T] a school's minimum outdoor air
export const HIGH_LIMIT = 75; // [G36] fixed dry bulb, 24 C
export const MAT_LOW_LIMIT = 45; // [T] the economizer closes to minimum below it
export const FREEZE_F = 38; // [FZ]
export const PREHEAT_SP = 45; // [T] the preheat coil holds its leaving air above this
export const MIN_HZ = 15; // [T] the drive's minimum frequency
export const FLA = 14; // [T] a 10 hp, 460 V motor (NEC 430.250's full-load current)
export const HWS_F = 160; // [T] the boiler plant's supply water
export const FAN_HEAT = 1.5; // [T] F across the draw-through fan
export const Q_MAX = 1.1; // [T] the boxes' maximums, all together, as a fraction of design airflow
export const TIMES = {
  fanProof: 15, // [G36] status differs from the command for 15 s
  satAlert: 120, // [G36] SAT above setpoint + 5 F for 2 min
  filterAlert: 600, // [G36] 10 min
  accel: 30, // [T] s from 0 to 60 Hz
  stroke: 95, // [BEL] AFRB24-SR, s for full travel
  springClose: 18, // [BEL] under 20 s
  phaseLossDetect: 3, // [T]
} as const;

// ------------------------------------------------------------------ the codes
export type Code = "FANFAIL" | "VFDFAULT" | "LOWLIMIT" | "SATSENSOR" | "SATHIGH" | "SATLOW" | "FILTER";
export const CODE_TEXT: Readonly<Record<Code, string>> = {
  FANFAIL: "Supply fan failure (commanded on, no status)",
  VFDFAULT: "Supply fan VFD fault",
  LOWLIMIT: "Low limit (freezestat) tripped",
  SATSENSOR: "Supply air temperature sensor failure",
  SATHIGH: "Supply air temperature high",
  SATLOW: "Supply air temperature low",
  FILTER: "Filter dirty",
};
/** Alarms latch and shut the fan down; alerts only report. */
const ALARMS: readonly Code[] = ["FANFAIL", "VFDFAULT", "LOWLIMIT"];
export type DriveFault = "" | "3130" | "80A0";
export const DRIVE_FAULT_TEXT: Readonly<Record<Exclude<DriveFault, "">, string>> = {
  "3130": "Fault 3130 Input phase loss",
  "80A0": "Fault 80A0 AI supervision (aux 0001: AI1 below its minimum)",
};

// ------------------------------------------------------------------ thermistors: 10k Type III, approximated by a beta curve
export const ntcOhms = (f: number) => 10000 * Math.exp(3975 * (1 / ((f - 32) / 1.8 + 273.15) - 1 / 298.15));
export const ntcF = (ohms: number) => {
  if (!Number.isFinite(ohms) || ohms > 1e6) return -40;
  if (ohms < 50) return 250;
  const k = 1 / (1 / 298.15 + Math.log(ohms / 10000) / 3975);
  return Math.max(-40, Math.min(250, (k - 273.15) * 1.8 + 32));
};

// ------------------------------------------------------------------ the state
export type Phase = "dark" | "off" | "starting" | "running" | "tripped";

export type AhState = {
  readonly time: number;
  readonly line: boolean;
  readonly control: boolean;
  readonly phase: Phase;
  readonly phaseTime: number;
  readonly alarms: readonly Code[];
  readonly alerts: readonly Code[];
  readonly history: readonly Code[];
  /** Seconds each alert's condition has held. */
  readonly timers: Readonly<Record<string, number>>;
  readonly fanCmd: boolean;
  /** The drive is putting out power: started, enabled, not faulted. */
  readonly driveRun: boolean;
  readonly driveFault: DriveFault;
  readonly interlock: boolean;
  readonly hz: number;
  /** The controller's speed command, %. */
  readonly speedCmd: number;
  /** Airflow, fraction of design (8,500 cfm: the Gold unit's 1.6 x 1.0 m coil face at 500 fpm). */
  readonly q: number;
  readonly static: number;
  readonly filterDp: number;
  readonly fanDp: number;
  readonly proven: boolean;
  readonly amps: number;
  /** The controller's loops' integral terms, %: the supply air (+ cooling, - heating), the economizer, the preheat. */
  readonly loopI: number;
  readonly econI: number;
  readonly preheatI: number;
  readonly oaCmd: number;
  readonly oaPos: number;
  readonly chwCmd: number;
  readonly chwPos: number;
  readonly hwCmd: number;
  readonly hwPos: number;
  /** The outdoor air fraction actually coming in. */
  readonly oaFrac: number;
  readonly mat: number;
  readonly pht: number;
  readonly sat: number;
  readonly rat: number;
  readonly zone: number;
  readonly chwOut: number;
  readonly hwOut: number;
  /** The freezestat's capillary, F (it lags the coldest foot of air across the coil). */
  readonly bulb: number;
  readonly freezeTripped: boolean;
  readonly ctl: AhControls;
  readonly parts: AhParts;
};

const approach = (now: number, target: number, tau: number, dt: number) => now + (target - now) * (1 - Math.exp(-dt / tau));
const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x));
const toward = (now: number, target: number, rate: number, dt: number) => (target > now ? Math.min(target, now + rate * dt) : Math.max(target, now - rate * dt));

export function powerOf(parts: AhParts, c: AhControls) {
  const live = (w: AhWireId) => !parts.openWires.includes(w) && !c.lifted.includes(w);
  const line = c.disconnect;
  return { live, line, control: line && !parts.ctrlBreaker };
}

/** What the controller's sensors tell it. */
export function sensed(s: Pick<AhState, "sat" | "mat" | "parts">, oat: number) {
  const satOhms = s.parts.satOpen ? Infinity : ntcOhms(s.sat);
  const matRaw = ntcOhms(s.mat);
  const matOhms = Number.isFinite(s.parts.matLeakOhms) ? (matRaw * s.parts.matLeakOhms) / (matRaw + s.parts.matLeakOhms) : matRaw;
  const oatOhms = ntcOhms(oat) + s.parts.oatSeriesOhms;
  return { satOhms, matOhms, oatOhms, sat: ntcF(satOhms), mat: ntcF(matOhms), oat: ntcF(oatOhms) };
}

/** The coil effectiveness for a valve passing a fraction of full flow [T]. */
const effOf = (max: number, flow: number) => (max * (1 - Math.exp(-3 * flow))) / (1 - Math.exp(-3));

export function startAh(parts: AhParts, c: AhControls = AH_CONTROLS): AhState {
  const zone = c.startZoneF ?? 76;
  const inside = Math.min(zone, 72) + 2;
  return {
    time: 0, line: false, control: false, phase: "off", phaseTime: 0, alarms: [], alerts: [], history: [], timers: {},
    fanCmd: false, driveRun: false, driveFault: "", interlock: true, hz: 0, speedCmd: 0, q: 0, static: 0, filterDp: 0, fanDp: 0, proven: false, amps: 0,
    loopI: 0, econI: MIN_OA * 100, preheatI: 0, oaCmd: 0, oaPos: 0, chwCmd: 0, chwPos: 0, hwCmd: 0, hwPos: 0, oaFrac: parts.oaLinkageSlipped ? 1 : 0,
    mat: inside, pht: inside, sat: inside, rat: zone + 1, zone, chwOut: parts.chwSupplyF + 8, hwOut: 120,
    bulb: inside, freezeTripped: parts.freezestatFailed, ctl: c, parts,
  };
}

/** One step of dt seconds. */
export function stepAh(prev: AhState, parts: AhParts, c: AhControls, dt: number): AhState {
  const p = powerOf(parts, c);
  const oat = c.oatF ?? 92;
  const load = c.load ?? 0.8;
  const time = prev.time + dt;
  let { phase, phaseTime, alarms, alerts, history, driveFault, freezeTripped } = prev;
  const timers: Record<string, number> = { ...prev.timers };
  phaseTime += dt;
  const go = (next: Phase) => { phase = next; phaseTime = 0; };
  const raise = (code: Code) => {
    if (!alarms.includes(code)) { alarms = [...alarms, code]; history = [...history, code]; }
  };
  const alert = (code: Code, on: boolean, hold: number) => {
    timers[code] = on ? (timers[code] ?? 0) + dt : 0;
    const now = on && timers[code] >= hold;
    if (now && !alerts.includes(code)) { alerts = [...alerts, code]; history = [...history, code]; }
    if (!on && alerts.includes(code)) alerts = alerts.filter((x) => x !== code);
  };
  const reading = sensed(prev, oat);

  // ---------------------------------------------------------------- the safeties
  // The freezestat: its capillary lags the coldest foot of air across the coil face; it trips below 38 and holds until
  // its button is pressed with the air warm again [FZ]. Stratification: the outdoor air runs along the bottom [T].
  const coldest = prev.pht - (prev.q > 0.05 ? 10 * prev.oaFrac : 0);
  const bulb = approach(prev.bulb, coldest, 60, dt);
  if (parts.freezestatFailed || bulb < FREEZE_F) freezeTripped = true;
  const resetPressed = c.reset && !prev.ctl.reset;
  if (resetPressed && !parts.freezestatFailed && bulb > FREEZE_F + 4) freezeTripped = false;
  const interlock = !freezeTripped && !parts.smoke;

  // ---------------------------------------------------------------- the drive [ABB]
  const threePhase = p.line && !parts.phaseLost;
  if (p.line && !p.live("speedLead") && driveFault === "") driveFault = "80A0";
  if (resetPressed && driveFault !== "") driveFault = p.live("speedLead") && !(driveFault === "3130" && parts.phaseLost) ? "" : driveFault;
  if (!p.line) driveFault = "";

  // ---------------------------------------------------------------- the controller
  if (p.control && reading.sat < -30) alert("SATSENSOR", true, 0);
  else if (alerts.includes("SATSENSOR")) alert("SATSENSOR", false, 0);
  if (resetPressed || (c.alarmResets ?? 0) !== (prev.ctl.alarmResets ?? 0)) alarms = [];
  if (prev.control && prev.fanCmd && !prev.proven && prev.phaseTime >= TIMES.fanProof) raise("FANFAIL");
  if (prev.control && driveFault !== "") raise("VFDFAULT");
  if (prev.control && freezeTripped) raise("LOWLIMIT");
  const tripped = alarms.some((a) => ALARMS.includes(a));
  if (!p.control) { if (phase !== "dark") go("dark"); }
  else if (phase === "dark") go("off");
  if (p.control) {
    if (tripped && phase !== "tripped") go("tripped");
    else if (!tripped && phase === "tripped") go("off");
    if (phase === "off" && c.run) go("starting");
    if ((phase === "starting" || phase === "running") && !c.run) go("off");
    if (phase === "starting" && prev.proven) go("running");
    if (phase === "running" && !prev.proven) go("starting");
  }
  // The operator's overrides still in force (one with a time limit lapses back to the program).
  const ov: AhOverrides = Object.fromEntries(Object.entries(c.overrides ?? {}).filter(([k]) => {
    const until = c.overrideUntil?.[k as keyof AhOverrides];
    return until === undefined || time < until;
  }));
  const sp = ahSetpoints(c);
  const fanCmd = p.control && (ov.fan !== undefined ? ov.fan : phase === "starting" || phase === "running");
  const freezeMode = p.control && alarms.includes("LOWLIMIT");

  // The fan: the static loop [T: integral, % per s per in.] from the drive's minimum, ramped in from a start.
  let speedCmd = prev.speedCmd;
  if (!fanCmd) speedCmd = 0;
  else if (ov.speed !== undefined) speedCmd = clamp(ov.speed, 0, 100);
  else {
    const staticSensed = parts.staticPegged ? 5 : parts.staticTubeOff ? 0 : prev.static;
    speedCmd = clamp((speedCmd || 25) + 4 * (sp.static - staticSensed) * dt, 25, 100);
  }
  const aoSpeed = p.control ? 2 + (8 * speedCmd) / 100 : 0;
  const ai1 = p.live("speedLead") ? aoSpeed : 0;
  const start = fanCmd;
  const enabled = start && interlock && !parts.driveOff && driveFault === "" && p.line;
  const targetHz = enabled ? Math.max(MIN_HZ, (60 * (ai1 - 2)) / 8) : 0;
  let hz = toward(prev.hz, targetHz, 60 / TIMES.accel, dt);
  if (enabled && !threePhase && prev.driveRun && prev.hz > 0) {
    timers.phaseLoss = (timers.phaseLoss ?? 0) + dt;
    if (timers.phaseLoss >= TIMES.phaseLossDetect) { driveFault = "3130"; hz = 0; timers.phaseLoss = 0; }
  }
  if (driveFault !== "" || !p.line) hz = 0;
  const driveRun = hz > 0.5;
  const s = hz / 60;

  // Air: the VAV boxes open as the rooms warm [T]; the fan pushes against the coils, the filters and the duct.
  // The boxes are pressure independent: past their maximums (110% of design all together) they throttle [T].
  const box = clamp(0.3 + (prev.zone - 73) * 0.25, 0.3, 1);
  const rFilter = 0.5 / Math.max(parts.filters, 0.05) ** 2;
  let rDuct = 1.5 * (0.5 / box) ** 2;
  let qFan = parts.beltBroken ? 0 : (s / 0.85) * Math.sqrt(3 / (1.0 + rFilter + rDuct));
  if (qFan > Q_MAX) { rDuct = (3 * (s / 0.85) ** 2) / Q_MAX ** 2 - 1.0 - rFilter; qFan = Q_MAX; }
  const rTot = 1.0 + rFilter + rDuct;
  const q = approach(prev.q, qFan, 4, dt);
  const stat = rDuct * q * q;
  const filterDp = rFilter * q * q;
  const fanDp = parts.beltBroken ? 0 : rTot * q * q;
  const proven = !parts.proofTubeOff && fanDp > 0.15; // [T] the proving switch's setpoint
  // The motor's amps on a volts-per-hertz drive: its magnetizing current (about a third of nameplate) holds at every
  // speed, and the load current follows the fan's torque (its air power over its speed). A broken belt leaves the
  // magnetizing current alone: no-load amps, whatever the speed.
  const iLoad = (FLA * 1.0 * ((0.5 * rTot * q ** 3) / 3)) / Math.max(s, 0.15);
  const amps = driveRun ? Math.min(FLA * 1.5, Math.hypot(0.32 * FLA, iLoad)) : 0;

  // The temperature loop, the economizer and the preheat [PNNL], or the freezestat's response [G36].
  // Each loop is PI [T: gains that settle within the actuators' 95 s stroke].
  let { loopI, econI, preheatI } = prev;
  let oaCmd = 0;
  let loop = 0;
  let preheat = 0;
  if (p.control && !freezeMode && fanCmd && prev.proven) {
    const eSat = reading.sat - sp.sat;
    loopI = clamp(loopI + 0.04 * eSat * dt, -100, 100);
    loop = clamp(loopI + 5 * eSat, -100, 100);
    const ePre = PREHEAT_SP - prev.pht;
    preheatI = clamp(preheatI + 0.05 * ePre * dt, 0, 100);
    preheat = clamp(preheatI + 5 * ePre, 0, 100);
    const econ = reading.oat < HIGH_LIMIT && reading.oat < prev.rat;
    const lowLimit = reading.mat < MAT_LOW_LIMIT;
    const eMat = reading.mat - sp.mat;
    econI = clamp(econI + 0.05 * eMat * dt, sp.minOa * 100, 100);
    oaCmd = econ && !lowLimit ? clamp(econI + 4 * eMat, sp.minOa * 100, 100) : sp.minOa * 100;
    if (!econ || lowLimit) econI = sp.minOa * 100;
  } else {
    loopI = 0;
    preheatI = 0;
    econI = sp.minOa * 100;
  }
  if (p.control && ov.oa !== undefined) oaCmd = clamp(ov.oa, 0, 100);
  const chwCmd = p.control && ov.chw !== undefined ? clamp(ov.chw, 0, 100) : freezeMode ? 100 : Math.max(0, loop);
  const hwCmd = p.control && ov.hw !== undefined ? clamp(ov.hw, 0, 100) : freezeMode ? 100 : Math.max(preheat, -loop);
  // The actuators [BEL]: powered they drive at their stroke rate; unpowered the springs close the outdoor air and the
  // chilled water valve and open the hot water valve [T: the usual fail positions]; a dead motor stays where it is.
  const drive = (now: number, cmd: number, dead: boolean, fail: number) =>
    !p.control ? toward(now, fail, 100 / TIMES.springClose, dt) : dead ? now : toward(now, cmd, 100 / TIMES.stroke, dt);
  const oaPos = parts.damperActuatorDead ? toward(prev.oaPos, 0, 100 / TIMES.springClose, dt) : drive(prev.oaPos, oaCmd, false, 0);
  const chwPos = drive(prev.chwPos, chwCmd, parts.chwActuatorDead, 0);
  const hwPos = drive(prev.hwPos, hwCmd, parts.hwActuatorDead, 100);
  const oaFrac = parts.oaLinkageSlipped ? 1 : oaPos / 100;

  // ---------------------------------------------------------------- the air and the water
  const moving = q > 0.05;
  const rat = prev.zone + 1;
  const matTarget = moving ? oaFrac * oat + (1 - oaFrac) * rat : (oat + 3 * rat) / 4;
  const mat = approach(prev.mat, matTarget, moving ? 8 : 300, dt);
  const hwFlow = Math.min(1, hwPos / 100 + parts.hwLeak);
  const rise = moving ? (effOf(0.25, hwFlow) * (HWS_F - mat)) / Math.max(q, 0.4) ** 0.5 : hwFlow > 0.05 ? 15 : 0;
  const pht = approach(prev.pht, mat + rise, moving ? 10 : 200, dt);
  const chwFlow = Math.min(1, chwPos / 100 + parts.chwLeak) * parts.strainer;
  const dropAir = effOf(0.9, chwFlow) * (pht - parts.chwSupplyF);
  const dropWater = 34 * Math.sqrt(chwFlow);
  const drop = moving ? Math.max(0, Math.min(dropAir, dropWater)) / Math.max(q, 0.4) ** 0.5 : 0;
  const sat = approach(prev.sat, pht - drop + (moving ? FAN_HEAT : 0), moving ? 10 : 200, dt);
  const chwOut = approach(prev.chwOut, chwFlow > 0.02 ? parts.chwSupplyF + Math.min(pht - parts.chwSupplyF, (9 * drop * q) / 38 / chwFlow) : pht, 30, dt);
  const hwOut = approach(prev.hwOut, hwFlow > 0.02 ? HWS_F - Math.min(HWS_F - mat, (20 * rise * Math.max(q, 0.1)) / 40 / hwFlow) : (mat + HWS_F) / 2 - 20, 30, dt);
  // The rooms: their load warms them, the supply air cools them, the boxes' reheat holds them above 68 [T: 50 minutes
  // per degree at full imbalance].
  const gain = 19 * load + Math.max(0, 68 - prev.zone) * 6;
  const cooling = moving ? q * (prev.zone - sat) : 0;
  const zone = clamp(prev.zone + (dt * (gain - cooling)) / 3000, 55, 90);

  // ---------------------------------------------------------------- the alerts [G36]
  const runningSteady = p.control && phase === "running" && phaseTime > 300;
  alert("SATHIGH", runningSteady && reading.sat > sp.sat + 5, TIMES.satAlert);
  alert("SATLOW", runningSteady && reading.sat < sp.sat - 5 && reading.sat > -30, TIMES.satAlert);
  alert("FILTER", p.control && moving && q > 0.2 && filterDp > 1.0 * q ** 1.4, TIMES.filterAlert);

  return {
    time, line: p.line, control: p.control, phase, phaseTime, alarms, alerts, history, timers,
    fanCmd, driveRun, driveFault, interlock, hz, speedCmd, q, static: stat, filterDp, fanDp, proven, amps,
    loopI, econI, preheatI, oaCmd, oaPos, chwCmd, chwPos, hwCmd, hwPos, oaFrac, mat, pht, sat, rat, zone, chwOut, hwOut, bulb, freezeTripped, ctl: c, parts,
  };
}

// ------------------------------------------------------------------ what a technician reads off it
export type AhPort = "filter" | "static" | "fan";
export type AhProbe = "oat" | "mat" | "pht" | "sat" | "rat" | "chwIn" | "chwOut" | "hwIn" | "hwOut";
/** A manometer, in. w.c.: across the filters, at the static tap (to the room), across the fan. */
export function readPort(s: AhState, port: AhPort): number {
  if (port === "filter") return s.filterDp;
  if (port === "static") return s.static;
  return s.fanDp;
}
export function readProbe(s: AhState, pr: AhProbe): number {
  switch (pr) {
    case "oat":
      return s.ctl.oatF ?? 92;
    case "mat":
      return s.mat;
    case "pht":
      return s.pht;
    case "sat":
      return s.sat;
    case "rat":
      return s.rat;
    case "chwIn":
      return s.parts.chwSupplyF;
    case "chwOut":
      return s.chwOut;
    case "hwIn":
      return HWS_F;
    case "hwOut":
      return s.hwOut;
  }
}
