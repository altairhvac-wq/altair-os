/**
 * The HVAC Lab's rooftop unit: a 40-ton packaged rooftop, cooling only, VAV (the controller holds duct static with the
 * supply fan's drive and holds the discharge air temperature with the economizer and three manifolded scroll
 * compressors, 8 / 13 / 13 tons, on one R-454B circuit). The controller follows the manufacturer's controller guide
 * and the unit's IOM [M]:
 * - 60 s start-up; the phase monitor's permissive; an emergency stop input.
 * - Supply fan on the drive: Supply Fan Failure after 40 s without running status (manual reset); broken belt; drive
 *   faults shut the unit down (auto reset); duct static high limit: fan off 3 minutes, the third trip = lockout.
 * - Economizer: free cooling first when the outdoor air is cool enough; no compressor until the damper and the fan
 *   have been at 100% for 5 minutes; a failed outdoor sensor disables it.
 * - Cooling stages 1-5 = CPR1, CPR2, CPR1+2, CPR2+3, all; 3 minutes minimum on and off.
 * - Proving: a contactor not closed within 5 s = Proving Lockout; proving lost while running = Proving Trip (circuit
 *   off 15 minutes, 4 in one call = lockout); closed with the output off = Contactor Failure.
 * - LPC: open 1 s after the bypass = LPC Trip (circuit off 3 minutes); 4 without a 3-minute run = LPC Lockout.
 * - FroStat: compressors off while it is closed, the fan keeps running. Condensate overflow: everything off while the
 *   switch is closed 6 s. Refrigerant leak sensor alarm or failure: compressors off, fan on, at least 5 minutes after it
 *   clears.
 * - Condenser fans: Fan 1 with any compressor; Fan 2 at OAT >= 70 F (stages 1-2) or 45 F (3-5); Fans 3&4 at OAT >= 85 F
 *   (1-2), 80 F (3-4) or 70 F (5).
 * - Power-up clears every diagnostic.
 * [T] marks the training unit's own value where the manuals print none (switch set points, the duct static setpoint,
 * the high limit, sensor curves). R-454B pressures from rt/r454b.ts.
 *
 * Pure module.
 */
import { bubblePsig, dewPsig } from "@/shared/lib/hvac-lab/rt/r454b";

// ------------------------------------------------------------------ the parts
export type Comp = 1 | 2 | 3;
export type RtWireId = "estop" | "comp3T1" | "econHarness";

export type RtParts = {
  readonly openWires: readonly RtWireId[];
  /** Two legs swapped on the feeder (after utility work). */
  readonly phaseReversed: boolean;
  /** A fuse out upstream: the unit's L3 is dead. */
  readonly lostLeg: boolean;
  /** The economizer harness rubbed through to the cabinet: 24 V to ground trips the transformer's breaker. */
  readonly lowShorted: boolean;
  // Supply fan
  readonly beltBroken: boolean;
  /** The fan motor's insulation has broken down: the drive sees a ground fault. */
  readonly motorGrounded: boolean;
  /** A fire damper closed in the supply duct. */
  readonly fireDamperClosed: boolean;
  /** The duct static sensor's tube is kinked: the controller sees a fraction of the real static. */
  readonly staticTubeKinked: boolean;
  // Economizer and sensors
  readonly actuatorFailed: boolean;
  readonly oatOpen: boolean;
  readonly datOpen: boolean;
  // Compressors
  readonly coilOpen: Comp | 0;
  readonly welded: Comp | 0;
  readonly hpcFailedOpen: Comp | 0;
  readonly compLocked: Comp | 0;
  // Refrigerant
  /** 1 the nameplate charge (57.2 lb). */
  readonly charge: number;
  /** 1 a clean liquid line drier, lower when restricted. */
  readonly drierFlow: number;
  /** 1 a clean condenser coil. */
  readonly condCoil: number;
  readonly fan1Dead: boolean;
  // Air side
  /** 1 clean filters. */
  readonly filters: number;
  /** 1 a clean evaporator coil. */
  readonly evapCoil: number;
  readonly drainPlugged: boolean;
  /** A brazed joint leaking: refrigerant reaches the leak sensor. */
  readonly leaking: boolean;
  readonly leakSensorFailed: boolean;
};

export const GOOD_RT: RtParts = {
  openWires: [], phaseReversed: false, lostLeg: false, lowShorted: false,
  beltBroken: false, motorGrounded: false, fireDamperClosed: false, staticTubeKinked: false,
  actuatorFailed: false, oatOpen: false, datOpen: false,
  coilOpen: 0, welded: 0, hpcFailedOpen: 0, compLocked: 0,
  charge: 1, drierFlow: 1, condCoil: 1, fan1Dead: false,
  filters: 1, evapCoil: 1, drainPlugged: false, leaking: false, leakSensorFailed: false,
};

/** What the technician controls, and the day. */
export type RtControls = {
  /** The unit's disconnect handle. Off and on again clears every diagnostic (the controller restarts). */
  readonly disconnect: boolean;
  /** The control transformer's breaker: pressing it in resets a trip. Out = off. */
  readonly xfmrBreaker: boolean;
  /** The building automation system's occupied command (the call for cooling). */
  readonly occupied: boolean;
  readonly lifted: readonly RtWireId[];
  readonly outdoorF?: number;
  /** The return air (the building) temperature. */
  readonly insideF?: number;
};
export const RT_CONTROLS: RtControls = { disconnect: true, xfmrBreaker: true, occupied: true, lifted: [] };
export const OUTDOOR_F = 92;
export const INSIDE_F = 77;

// ------------------------------------------------------------------ the numbers
export const TIMING = {
  boot: 60, // [M]
  fanProving: 40, // [M] Supply Fan Failure
  minOn: 180, // [M]
  minOff: 180, // [M]
  proveWithin: 5, // [M]
  provingOff: 900, // [M] a proving trip disables the circuit 15 minutes
  provingTrips: 4, // [M]
  lpcOff: 180, // [M]
  lpcTrips: 4, // [M]
  lpcReset: 180, // [M] a 3-minute run resets the counter
  econToDx: 300, // [M]
  ductOff: 180, // [M]
  ductTrips: 3, // [M]
  overflow: 6, // [M]
  leakHold: 300, // [M]
  stageStep: 240, // [T] between stage changes
  overloadTrips: 12, // [T] a stalled compressor's internal overload
  overloadResets: 300, // [T]
} as const;

/** [M] Stage n runs these compressors; capacity share 24 / 38 / 62 / 76 / 100%. */
export const STAGES: readonly (readonly Comp[])[] = [[], [1], [2], [1, 2], [2, 3], [1, 2, 3]];
export const STAGE_SHARE = [0, 0.24, 0.38, 0.62, 0.76, 1] as const;
/** Each compressor's share of the full capacity (8 / 13 / 13 tons of 34). */
const COMP_SHARE: Readonly<Record<Comp, number>> = { 1: 8 / 34, 2: 13 / 34, 3: 13 / 34 };
/** [M] Rated load amps at 208 V (RLA 32.2 / 45.9 / 45.9); [T] locked rotor amps. */
export const RLA: Readonly<Record<Comp, number>> = { 1: 32.2, 2: 45.9, 3: 45.9 };
export const LRA: Readonly<Record<Comp, number>> = { 1: 195, 2: 285, 3: 285 };
/** [M] Condenser fan FLA 4.4 A each; supply fan FLA 56.1 A (20 hp). */
export const COND_FAN_FLA = 4.4;
export const SUPPLY_FAN_FLA = 56.1;
/** [T] The training unit's switch set points, psig (R-454B). */
export const HPC_OPENS = 630;
export const HPC_CLOSES = 480;
export const LPC_OPENS = 55;
export const LPC_CLOSES = 95;
/** [T] The FroStat closes on a coil colder than this (saturated suction, °F) for 30 s, opens again above FROST_OPENS. */
const FROST_CLOSES = 26;
const FROST_OPENS = 42;
/** [T] Duct static setpoint and the high limit, in. w.c. */
export const STATIC_SETPOINT = 1.5;
export const STATIC_HIGH_LIMIT = 3.0;
/** [M] The drive's programmed speed limits, Hz. */
export const HZ_MIN = 35;
export const HZ_MAX = 60;
/** [T] The discharge air setpoint, °F; the economizer enable temperature. */
export const DAT_SETPOINT = 55;
export const ECON_ENABLE = 62;
/** [M] Occupied minimum outdoor air: 25%. */
export const OA_MIN = 0.25;
/** [T] Seconds of proven airflow before the first compressor (the guide stages only with the fan running). */
export const FAN_PROVEN = 30;
/** [T] The leak sensor's alarm, % of the lower flammability limit (UL 60335-2-40 requires an alarm by 25%). */
export const LEAK_ALARM = 25;
/** [T] Pressure drops at full airflow, in. w.c.: clean filters and a clean evaporator coil. */
export const FILTER_DP = 0.45;
export const COIL_DP = 0.65;

// ------------------------------------------------------------------ the state
export type Phase = "off" | "booting" | "stopped" | "running";
/** What the controller is shut down by, if anything (shown on its display). */
export type Diag =
  | "phase" | "estop" | "fanFailure" | "brokenBelt" | "vfdGround" | "ductTrip" | "ductLockout" | "oat" | "dat"
  | "proving1Trip" | "proving2Trip" | "proving3Trip" | "proving1Lockout" | "proving2Lockout" | "proving3Lockout"
  | "contactor1" | "contactor2" | "contactor3" | "lpcTrip" | "lpcLockout" | "frostat" | "condensate" | "leak" | "leakSensor";

export type RtState = {
  readonly time: number;
  readonly outdoorF: number;
  readonly insideF: number;
  /** The control transformer's breaker has tripped. */
  readonly xfmrTripped: boolean;
  /** Power at the unit's line side, after the disconnect, at the controller. */
  readonly line: boolean;
  readonly phaseOk: boolean;
  readonly control: boolean;
  readonly phase: Phase;
  readonly phaseTime: number;
  readonly diags: readonly Diag[];
  /** Every diagnostic since the controller powered up, oldest first (the display's alarm history). */
  readonly history: readonly Diag[];
  // Supply fan
  readonly fanCommand: boolean;
  readonly fanRunning: boolean;
  /** Seconds the supply fan has been turning (the controller waits for proven airflow before it stages). */
  readonly fanTime: number;
  /** The drive's output, Hz (0 stopped). */
  readonly hz: number;
  readonly fanNoProof: number;
  readonly ductTrips: number;
  readonly ductOffTime: number;
  readonly ductRun: number;
  /** Real static in the supply duct, and what the controller's sensor sees. */
  readonly ductStatic: number;
  readonly sensedStatic: number;
  /** Airflow as a share of design (15,000 cfm). */
  readonly air: number;
  // Economizer
  readonly econ: boolean;
  readonly damperCommand: number;
  readonly damper: number;
  readonly econFull: number;
  // Cooling
  readonly stage: number;
  readonly stageTime: number;
  readonly outputs: Readonly<Record<Comp, boolean>>;
  readonly onTime: Readonly<Record<Comp, number>>;
  readonly offTime: Readonly<Record<Comp, number>>;
  readonly contact: Readonly<Record<Comp, boolean>>;
  readonly running: Readonly<Record<Comp, boolean>>;
  readonly stalled: Readonly<Record<Comp, number>>;
  readonly overload: Readonly<Record<Comp, number>>;
  readonly proveWait: Readonly<Record<Comp, number>>;
  readonly weldTime: Readonly<Record<Comp, number>>;
  readonly provingTrips: number;
  readonly circuitOff: number;
  readonly lpcOpen: boolean;
  readonly lpcTime: number;
  readonly lpcTrips: number;
  readonly lpcRun: number;
  readonly hpcOpen: boolean;
  readonly frostCold: number;
  readonly frostat: boolean;
  /** The condenser fans' contactors (commanded) and which fans actually turn. */
  readonly fanOut: readonly [boolean, boolean, boolean, boolean];
  readonly fans: readonly [boolean, boolean, boolean, boolean];
  // Refrigerant (saturated suction and condensing temperatures, superheat, subcooling)
  readonly te: number;
  readonly tc: number;
  readonly superheat: number;
  readonly subcooling: number;
  /** Temperature drop across the liquid line drier. */
  readonly drierDrop: number;
  // Air
  readonly mixedAir: number;
  readonly dischargeAir: number;
  // Condensate and leak
  readonly panLevel: number;
  readonly overflowTime: number;
  readonly leakLfl: number;
  readonly leakHold: number;
  readonly ctl: RtControls;
  readonly parts: RtParts;
};

const approach = (now: number, target: number, tau: number, dt: number) => now + (target - now) * (1 - Math.exp(-dt / tau));
const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x));
const COMPS: readonly Comp[] = [1, 2, 3];
const per = <T,>(v: T): Record<Comp, T> => ({ 1: v, 2: v, 3: v });

/** What has power: the line side (all three legs), the controller's 24 V, and whether the phase monitor allows a run. */
export function powerOf(s: { readonly xfmrTripped: boolean }, parts: RtParts, c: RtControls) {
  const live = (w: RtWireId) => !parts.openWires.includes(w) && !c.lifted.includes(w);
  const line = c.disconnect;
  // [M] The control transformer is across L1-L2: a dead L3 leaves the controller powered.
  const control = line && c.xfmrBreaker && !s.xfmrTripped;
  const phaseOk = line && !parts.phaseReversed && !parts.lostLeg;
  return { live, line, control, phaseOk, l3: line && !parts.lostLeg };
}

export function startRt(parts: RtParts, c: RtControls = RT_CONTROLS): RtState {
  const outdoorF = c.outdoorF ?? OUTDOOR_F;
  const insideF = c.insideF ?? INSIDE_F;
  const s: Omit<RtState, "ctl" | "parts"> = {
    time: 0, outdoorF, insideF, xfmrTripped: false, line: false, phaseOk: false, control: false, phase: "off", phaseTime: 0, diags: [], history: [],
    fanCommand: false, fanRunning: false, fanTime: 0, hz: 0, fanNoProof: 0, ductTrips: 0, ductOffTime: 0, ductRun: 0, ductStatic: 0, sensedStatic: 0, air: 0,
    econ: false, damperCommand: 0, damper: 0, econFull: 0,
    stage: 0, stageTime: 0, outputs: per(false), onTime: per(0), offTime: per(TIMING.minOff), contact: per(false), running: per(false), stalled: per(0),
    overload: per(0), proveWait: per(0), weldTime: per(0), provingTrips: 0, circuitOff: 0, lpcOpen: false, lpcTime: 0, lpcTrips: 0, lpcRun: 0, hpcOpen: false,
    frostCold: 0, frostat: false, fanOut: [false, false, false, false], fans: [false, false, false, false],
    te: outdoorF - 4, tc: outdoorF - 2, superheat: 4, subcooling: 0, drierDrop: 0,
    mixedAir: insideF, dischargeAir: insideF, panLevel: 0, overflowTime: 0, leakLfl: 0, leakHold: 0,
  };
  return { ...s, ctl: c, parts };
}

/**
 * The air side as a fan against three resistances [T]: the fan's head is 4.6 in. w.c. at 60 Hz with nothing flowing and
 * drops with the square of the flow; inside the unit the filters (0.45 in. clean), the coil (0.65) and the cabinet
 * (0.3); then the supply duct and the VAV boxes (2.2 at design flow, 3.3 at the boxes' usual part-load position). The
 * controller's static sensor sits two-thirds of the way down the main duct; a fire damper shut past it adds its
 * resistance in front of the sensor. Flow is a share of design (15,000 cfm).
 */
const DUCT_R = 3.3;
const FAN_HEAD = 4.6;
const SENSOR_AT = 0.7;
const FIRE_DAMPER_R = 23;
/** [T] The fire damper in the faulted call drops shut this long after the unit starts (its alarm history shows the spike). */
export const FIRE_DAMPER_SHUTS = 150;
function airSide(hz: number, p: RtParts, time: number) {
  const n = hz / HZ_MAX;
  const inside = FILTER_DP / p.filters ** 2 + COIL_DP / p.evapCoil ** 2 + 0.3;
  const damper = p.fireDamperClosed && time >= FIRE_DAMPER_SHUTS ? FIRE_DAMPER_R : 0;
  const q2 = (FAN_HEAD * n * n) / (1 + inside + DUCT_R + damper);
  return { q: Math.sqrt(q2), sensorStatic: q2 * (DUCT_R * SENSOR_AT + damper), discharge: q2 * (DUCT_R + damper) };
}

/** One step of dt seconds. */
export function stepRt(prev: RtState, parts: RtParts, c: RtControls, dt: number): RtState {
  let s: Omit<RtState, "ctl" | "parts"> = { ...prev, time: prev.time + dt };
  // The transformer's breaker: out and back in resets it; a 24 V short trips it again the moment it has power.
  if (!c.xfmrBreaker && s.xfmrTripped) s = { ...s, xfmrTripped: false };
  const p0 = powerOf(s, parts, c);
  if (p0.control && parts.lowShorted && !c.lifted.includes("econHarness")) s = { ...s, xfmrTripped: true };
  const p = powerOf(s, parts, c);
  const outdoorF = c.outdoorF ?? s.outdoorF;
  const insideF = c.insideF ?? s.insideF;
  s = { ...s, outdoorF, insideF, line: p.line, phaseOk: p.phaseOk, control: p.control };

  // ---------------------------------------------------------------- the controller [M]
  if (!p.control) {
    // No 24 V: everything stops; power-up will clear every diagnostic.
    return finish({ ...s, phase: "off", phaseTime: 0, diags: [], history: [], fanCommand: false, outputs: per(false), stage: 0, stageTime: 0, provingTrips: 0, circuitOff: 0,
      lpcTrips: 0, lpcTime: 0, ductTrips: 0, ductOffTime: 0, damperCommand: 0, econ: false, econFull: 0, fanNoProof: 0, proveWait: per(0), weldTime: per(0) });
  }
  let phase: Phase = s.phase === "off" ? "booting" : s.phase;
  let phaseTime = s.phase === "off" ? 0 : s.phaseTime + dt;
  if (phase === "booting" && phaseTime >= TIMING.boot) { phase = "stopped"; phaseTime = 0; }
  let diags = new Set<Diag>(s.diags);
  const set = (d: Diag, on: boolean) => { if (on) diags.add(d); else diags.delete(d); };

  // Shutdown inputs (auto reset).
  set("phase", !p.phaseOk);
  set("estop", !p.live("estop"));
  set("oat", parts.oatOpen);
  set("dat", parts.datOpen);
  // The leak sensor: a failed sensor, or refrigerant above the alarm level, holds mitigation; the alarm 5 minutes past.
  const leakAlarm = !parts.leakSensorFailed && s.leakLfl >= LEAK_ALARM;
  let { leakHold } = s;
  leakHold = leakAlarm ? TIMING.leakHold : Math.max(0, leakHold - dt);
  set("leak", leakAlarm || leakHold > 0);
  set("leakSensor", parts.leakSensorFailed);
  // Condensate: the switch closed 6 s shuts everything off; open 6 s clears it.
  const overflowClosed = s.panLevel >= 1;
  let overflowTime = overflowClosed ? Math.max(0, s.overflowTime) + dt : Math.min(0, s.overflowTime) - dt;
  if (overflowTime >= TIMING.overflow) set("condensate", true);
  if (overflowTime <= -TIMING.overflow) set("condensate", false);
  overflowTime = clamp(overflowTime, -60, 60);

  const booted = phase !== "booting";
  const shutdown = !booted || ["phase", "estop", "fanFailure", "brokenBelt", "vfdGround", "ductLockout", "condensate"].some((d) => diags.has(d as Diag));
  const occupied = c.occupied && booted;
  if (booted) { phase = shutdown || !occupied ? "stopped" : "running"; }

  // ---------------------------------------------------------------- the supply fan and the drive [M]
  let { ductTrips, ductOffTime, ductRun, fanNoProof, hz } = s;
  ductOffTime = Math.max(0, ductOffTime - dt);
  if (ductOffTime <= 0) set("ductTrip", false);
  const lineToDrive = p.line && p.l3;
  const fanCommand = phase === "running" && ductOffTime <= 0 && !diags.has("ductLockout");
  // The drive faults the moment it starts into a grounded motor and won't run again while the motor is grounded; the
  // controller's diagnostic resets itself once the drive does [M].
  set("vfdGround", lineToDrive && parts.motorGrounded && (fanCommand || diags.has("vfdGround")));
  const driveRuns = fanCommand && lineToDrive && !diags.has("vfdGround");
  // The drive holds the controller's sensed static at the setpoint between its speed limits [M].
  const kink = parts.staticTubeKinked ? 0.15 : 1;
  const belt = parts.beltBroken ? 0 : 1;
  if (driveRuns) {
    const sensedNow = airSide(Math.max(hz, HZ_MIN), parts, s.time).sensorStatic * kink * belt;
    hz = clamp(Math.max(hz, HZ_MIN) + (STATIC_SETPOINT - sensedNow) * 4 * dt, HZ_MIN, HZ_MAX);
  } else hz = 0; // a drive told to stop (or without power) puts out nothing; the wheel coasts down on its own (air below)
  const wheelTurns = hz > 1 && !parts.beltBroken;
  const side = airSide(wheelTurns ? hz : 0, parts, s.time);
  const ductStatic = wheelTurns ? side.discharge : approach(s.ductStatic, 0, 4, dt);
  const realAtSensor = wheelTurns ? side.sensorStatic : approach(s.sensedStatic / kink, 0, 4, dt);
  const sensedStatic = realAtSensor * kink;
  // [M] The drive detects a broken belt (unloaded motor) once it is up to speed.
  if (driveRuns && parts.beltBroken && hz >= HZ_MIN) { set("brokenBelt", true); set("fanFailure", true); }
  // [M] Running status false for 40 s while the fan is requested.
  fanNoProof = fanCommand && !driveRuns ? fanNoProof + dt : 0;
  if (fanNoProof >= TIMING.fanProving) set("fanFailure", true);
  // [M] The duct static high limit: fan off 3 minutes; the third trip without 3 minutes of running = lockout.
  if (fanCommand && sensedStatic > STATIC_HIGH_LIMIT) {
    ductTrips += 1;
    ductOffTime = TIMING.ductOff;
    set("ductTrip", true);
    if (ductTrips >= TIMING.ductTrips) set("ductLockout", true);
    hz = 0;
  }
  ductRun = driveRuns && ductOffTime <= 0 ? ductRun + dt : 0;
  if (ductRun >= TIMING.ductOff) ductTrips = 0;
  const air = approach(s.air, wheelTurns ? side.q : 0, 3, dt);

  // ---------------------------------------------------------------- the economizer [M]
  const oatKnown = !parts.oatOpen;
  const econ = phase === "running" && oatKnown && outdoorF < ECON_ENABLE && !diags.has("dat");
  let damperCommand = phase === "running" ? OA_MIN : 0;
  let { econFull } = s;
  if (econ) {
    // Modulate toward the discharge air setpoint.
    const err = s.dischargeAir - DAT_SETPOINT;
    damperCommand = clamp(s.damperCommand + err * 0.004 * dt, OA_MIN, 1);
  }
  econFull = econ && damperCommand >= 0.99 ? econFull + dt : 0;
  const damper = parts.actuatorFailed ? approach(s.damper, phase === "running" ? OA_MIN : 0, 20, dt) : approach(s.damper, damperCommand, 20, dt);
  const oa = damper;
  const mixedAir = air > 0.05 ? insideF * (1 - oa) + outdoorF * oa : insideF;

  // ---------------------------------------------------------------- cooling: stages, proving, safeties [M]
  const fanTime = wheelTurns ? s.fanTime + dt : 0;
  const coolAllowed = phase === "running" && driveRuns && wheelTurns && fanTime >= FAN_PROVEN && !diags.has("dat") && !diags.has("leak") && !diags.has("leakSensor") && !diags.has("frostat")
    && !diags.has("lpcLockout") && !["proving1Lockout", "proving2Lockout", "proving3Lockout", "contactor1", "contactor2", "contactor3"].some((d) => diags.has(d as Diag));
  let { stage, stageTime, circuitOff, provingTrips, lpcTrips, lpcRun, lpcTime, frostCold } = s;
  circuitOff = Math.max(0, circuitOff - dt);
  if (circuitOff <= 0) { set("proving1Trip", false); set("proving2Trip", false); set("proving3Trip", false); set("lpcTrip", false); }
  // Load: how far the discharge air is above setpoint decides the stage, one step every few minutes.
  const dxAllowed = coolAllowed && circuitOff <= 0 && (!econ || econFull >= TIMING.econToDx);
  stageTime += dt;
  if (!dxAllowed) { stage = 0; }
  else if (stageTime >= TIMING.stageStep || stage === 0) {
    const err = s.dischargeAir - DAT_SETPOINT;
    if (err > 2 && stage < 5) { stage += 1; stageTime = 0; }
    else if (err < -2 && stage > 0) { stage -= 1; stageTime = 0; }
  }
  const want = new Set<Comp>(STAGES[stage]);
  const outputs = per(false);
  const onTime = { ...s.onTime };
  const offTime = { ...s.offTime };
  for (const k of COMPS) {
    const was = s.outputs[k];
    // [M] 3 minutes minimum on and off (protection overrides: a dropped stage still respects the minimum on).
    let on = want.has(k) ? (was || offTime[k] >= TIMING.minOff) : (was && onTime[k] < TIMING.minOn && dxAllowed);
    if (!dxAllowed) on = false;
    outputs[k] = on;
    if (on) { onTime[k] = was ? onTime[k] + dt : 0; offTime[k] = 0; } else { offTime[k] = was ? 0 : offTime[k] + dt; onTime[k] = 0; }
  }
  // The coil circuits: the output through the HPC and DLTS to the contactor's coil.
  const hpcOpen = s.hpcOpen ? bubblePsig(s.tc) > HPC_CLOSES : bubblePsig(s.tc) > HPC_OPENS;
  const contact = per(false);
  for (const k of COMPS) {
    const coil = outputs[k] && !hpcOpen && parts.hpcFailedOpen !== k && parts.coilOpen !== k;
    contact[k] = coil || parts.welded === k;
  }
  const proveWait = { ...s.proveWait };
  const weldTime = { ...s.weldTime };
  let tripNow = false;
  for (const k of COMPS) {
    if (outputs[k]) {
      proveWait[k] += dt;
      // [M] Not closed within 5 s of the start: lockout.
      if (!contact[k] && proveWait[k] <= TIMING.proveWithin + dt && proveWait[k] >= TIMING.proveWithin && !s.contact[k]) set(`proving${k}Lockout` as Diag, true);
      // [M] Proving lost after 5 s: a trip.
      else if (!contact[k] && s.contact[k] && proveWait[k] > TIMING.proveWithin) tripNow = true;
    } else proveWait[k] = 0;
    // [M] Proving closed 5 s with the output off: contactor failure.
    weldTime[k] = !outputs[k] && contact[k] ? weldTime[k] + dt : 0;
    if (weldTime[k] >= TIMING.proveWithin) set(`contactor${k}` as Diag, true);
  }
  if (tripNow) {
    provingTrips += 1;
    circuitOff = TIMING.provingOff;
    for (const k of COMPS) if (s.outputs[k] || outputs[k]) set(`proving${k}Trip` as Diag, true);
    if (provingTrips >= TIMING.provingTrips) for (const k of COMPS) if (s.outputs[k]) set(`proving${k}Lockout` as Diag, true);
  }
  // [M] The LPC (no bypass above 50 F outdoors): open 1 s while a compressor runs = a trip.
  const suction = dewPsig(s.te);
  const lpcOpen = s.lpcOpen ? suction < LPC_CLOSES : suction < LPC_OPENS;
  const anyOut = COMPS.some((k) => outputs[k]);
  const bypass = outdoorF < 40 ? 60 : outdoorF < 50 ? 30 : 0;
  const ran = Math.max(...COMPS.map((k) => onTime[k]));
  lpcTime = anyOut && lpcOpen && ran >= bypass ? lpcTime + dt : 0;
  if (lpcTime >= 1) {
    lpcTrips += 1;
    lpcTime = 0;
    circuitOff = Math.max(circuitOff, TIMING.lpcOff);
    set("lpcTrip", true);
    if (lpcTrips >= TIMING.lpcTrips) set("lpcLockout", true);
  }
  lpcRun = anyOut ? lpcRun + dt : 0;
  if (lpcRun >= TIMING.lpcReset) lpcTrips = 0;
  // [M] FroStat: closes on a frozen coil; compressors off until it opens. A starved coil (short of charge, a restriction)
  // is mostly superheated vapor: its surface stays warmer than its saturated suction.
  const starve = 1 - Math.min(parts.drierFlow, parts.charge < 1 ? clamp(1 - (1 - parts.charge) * 2.4, 0.15, 1) : 1);
  const coilSurface = s.te + 25 * starve;
  frostCold = coilSurface < FROST_CLOSES && anyOut ? frostCold + dt : 0;
  const frostat = s.frostat ? coilSurface < FROST_OPENS : frostCold >= 30;
  set("frostat", frostat);
  // A compressor runs when its contactor is closed and it has all three legs; a stalled one trips its internal overload.
  const running = per(false);
  const stalled = { ...s.stalled };
  const overload = { ...s.overload };
  for (const k of COMPS) {
    if (overload[k] > 0) overload[k] = Math.max(0, overload[k] - dt);
    const legs = p.line && p.l3 && !(k === 3 && !p.live("comp3T1"));
    const powered = contact[k] && p.line;
    const canRun = legs && parts.compLocked !== k;
    running[k] = powered && overload[k] <= 0 && canRun;
    stalled[k] = powered && overload[k] <= 0 && !canRun ? stalled[k] + dt : 0;
    if (stalled[k] >= TIMING.overloadTrips) { overload[k] = TIMING.overloadResets; stalled[k] = 0; }
  }
  // [M] Condenser fans.
  const ranStage = stage;
  const anyRun = COMPS.some((k) => running[k]);
  const f2 = anyRun && (ranStage <= 2 ? outdoorF >= 70 : outdoorF >= 45);
  const f34 = anyRun && (ranStage <= 2 ? outdoorF >= 85 : ranStage <= 4 ? outdoorF >= 80 : outdoorF >= 70);
  const fanOn: readonly [boolean, boolean, boolean, boolean] = [anyRun && !diags.has("condensate"), f2, f34, f34];
  const fans: readonly [boolean, boolean, boolean, boolean] = [fanOn[0] && !parts.fan1Dead, fanOn[1], fanOn[2], fanOn[3]];

  // Condensate builds while cooling with the fan on; a plugged drain lets it rise to the switch.
  const wet = anyRun && air > 0.1 ? 1 : 0;
  const panLevel = clamp(s.panLevel + (parts.drainPlugged ? wet * dt / 420 : -dt / 60), 0, 1.2);
  // Refrigerant at the leak sensor: the fan dilutes it.
  const leakLfl = approach(s.leakLfl, parts.leaking ? (air > 0.1 ? 31 : 48) : 0, 40, dt);

  diags = new Set([...diags].filter((d) => d !== "ductTrip" || ductOffTime > 0));
  const history = [...s.history];
  for (const d of diags) if (!s.diags.includes(d)) history.push(d);
  const next: Omit<RtState, "ctl" | "parts"> = {
    ...s, phase, phaseTime, diags: [...diags].sort(), history: history.slice(-12), fanCommand, fanRunning: wheelTurns, fanTime, hz, fanNoProof, ductTrips, ductOffTime, ductRun, ductStatic, sensedStatic, air,
    econ, damperCommand, damper, econFull, stage, stageTime, outputs, onTime, offTime, contact, running, stalled, overload, proveWait, weldTime, provingTrips, circuitOff,
    lpcOpen, lpcTime, lpcTrips, lpcRun, hpcOpen, frostCold, frostat, fanOut: fanOn, fans, mixedAir, panLevel, overflowTime, leakLfl, leakHold,
  };
  return finish(next);

  function finish(n: Omit<RtState, "ctl" | "parts">): RtState {
    const capacity = COMPS.reduce((a, k) => a + (n.running[k] ? COMP_SHARE[k] : 0), 0);
    let { te, tc, superheat, subcooling, drierDrop, dischargeAir } = n;
    const step = dt;
    if (capacity > 0) {
      const t = refrigerantTargets(n, parts, capacity);
      te = approach(te, t.te, 20, step);
      tc = approach(tc, t.tc, 25, step);
      superheat = approach(superheat, t.sh, 30, step);
      subcooling = approach(subcooling, t.sc, 35, step);
      drierDrop = approach(drierDrop, t.drierDrop, 20, step);
    } else {
      const rest = n.outdoorF - 4;
      te = approach(te, rest, 90, step);
      tc = approach(tc, rest + 2, 90, step);
      superheat = approach(superheat, 4, 60, step);
      subcooling = approach(subcooling, 0, 60, step);
      drierDrop = approach(drierDrop, 0, 30, step);
    }
    // [T] The coil cools the mixed air by up to about 24 °F at full capacity and design air.
    const split = n.air > 0.05 && capacity > 0 ? clamp(24 * (capacity / Math.max(0.35, n.air)) * Math.min(1, (n.mixedAir - te) / 36), 0, 40) : 0;
    const target = n.air > 0.05 ? n.mixedAir - split + (n.air > 0.05 ? 1.5 : 0) : n.insideF;
    dischargeAir = approach(dischargeAir, target, 25, step);
    return { ...n, te, tc, superheat, subcooling, drierDrop, dischargeAir, ctl: c, parts };
  }
}

/** Where the refrigerant side settles with this much compressor running (0-1 of full capacity). */
function refrigerantTargets(n: Omit<RtState, "ctl" | "parts">, parts: RtParts, capacity: number) {
  const air = Math.max(0.12, n.air);
  const condAir = Math.max(0.08, n.fans.filter(Boolean).length / 4 * 0.9 + 0.1) * parts.condCoil;
  const short = parts.charge < 1 ? clamp(1 - (1 - parts.charge) * 2.4, 0.15, 1) : 1;
  const feed = Math.min(parts.drierFlow, short);
  // Saturated suction: about 45 °F at design, colder with little air, a starved coil or a dirty one.
  const te = clamp(52 - 8 * (capacity / air) ** 1.5 + 0.35 * (n.mixedAir - 75) - 45 * (1 - feed) - 14 * (1 - parts.evapCoil), -5, 58);
  const over = parts.charge > 1.04 ? 55 * (parts.charge - 1.04) : 0;
  const tc = clamp(n.outdoorF + (10 + 17 * capacity) / condAir + over - 10 * (1 - short), te + 6, 160);
  const sh = feed < 0.95 ? 12 + 40 * (1 - feed) : parts.charge > 1.06 ? 6 : 12;
  const sc = parts.charge < 1 ? Math.max(0, 12 - 48 * (1 - parts.charge)) : parts.drierFlow < 0.95 ? 12 + 16 * (1 - parts.drierFlow) : 12 + 70 * Math.max(0, parts.charge - 1);
  const drierDrop = parts.drierFlow < 0.95 ? 18 * (1 - parts.drierFlow) / 0.5 : 0.5;
  return { te, tc, sh, sc, drierDrop };
}

// ------------------------------------------------------------------ what a technician reads off it
export type RtGauge = "suction" | "discharge";
export type RtProbe = "suctionLine" | "liquidLine" | "drierOut" | "dischargeAir" | "returnAir" | "outdoorAir" | "mixedAir";
export type RtPort = "duct" | "acrossFilters" | "acrossCoil";

export function readGauge(s: RtState, g: RtGauge): number {
  return g === "suction" ? dewPsig(s.te) : bubblePsig(s.tc);
}
export function readProbe(s: RtState, pr: RtProbe): number {
  switch (pr) {
    case "suctionLine":
      return s.te + s.superheat;
    case "liquidLine":
      return s.tc - s.subcooling;
    case "drierOut":
      return s.tc - s.subcooling - s.drierDrop;
    case "dischargeAir":
      return s.dischargeAir;
    case "returnAir":
      return s.insideF;
    case "outdoorAir":
      return s.outdoorF;
    case "mixedAir":
      return s.mixedAir;
  }
}
/** A manometer: duct static (the real one, not the controller's), or the drop across the filters or the coil. */
export function readStatic(s: RtState, port: RtPort): number {
  const a = s.air;
  if (port === "duct") return s.ductStatic;
  if (port === "acrossFilters") return (FILTER_DP / s.parts.filters ** 2) * a * a;
  return (COIL_DP / s.parts.evapCoil ** 2) * a * a;
}
