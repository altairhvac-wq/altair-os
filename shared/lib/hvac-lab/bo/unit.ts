/**
 * The HVAC Lab's boiler: a cast-iron, atmospheric gas boiler on a hot-water heating system (one circulator, an
 * expansion tank, a fill valve, a 30 psi relief valve and a temperature/pressure gauge). Its integrated control follows
 * a published boiler manual's sequence, settings and status display [M] (Burnham ES2: STA status numbers, a 180 F
 * setpoint with a 15 F differential, circulator pre-purge when the boiler is warm, a vent damper that must prove open,
 * a 5 minute retry after a failed light-off, a 10 s recycle after a lost flame and a soft lockout after six). Its
 * intermittent pilot follows the common spark-to-pilot sequence (Honeywell S8610U type: spark and pilot together, the
 * pilot is proven, then the main valve opens). [T] marks a typical value the manual doesn't print.
 *
 * The first Lab unit with a water side: the boiler's temperature, the flow through the system, and the system pressure
 * the expansion tank and the relief valve answer to.
 *
 * Pure module.
 */

// ------------------------------------------------------------------ the parts
export type BoWireId = "line" | "neutral" | "statT1" | "statT2" | "damperOut" | "damperBack";

export type BoParts = {
  readonly openWires: readonly BoWireId[];
  /** The boiler's service switch (the red-plate switch at the top of the basement stairs) left off. */
  readonly switchOff: boolean;
  /** The control's 24 V transformer is open. */
  readonly transformerOpen: boolean;
  /** The control's circulator relay never closes. */
  readonly circRelayFailed: boolean;
  /** The boiler temperature sensor is open. */
  readonly sensorOpen: boolean;
  // Water
  /** Cold fill pressure, psi [M] about 12 when right. */
  readonly fillPsi: number;
  /** The fill valve leaks through: the cold pressure creeps up to city pressure. */
  readonly fillLeaks: boolean;
  /** The expansion tank is waterlogged (lost its air charge). */
  readonly tankWaterlogged: boolean;
  /** Air in the system: 1 none, lower when air-bound. */
  readonly airFree: number;
  readonly circDead: boolean;
  readonly circSeized: boolean;
  /** A supply isolation valve left closed. */
  readonly valveClosed: boolean;
  // Venting and safeties
  readonly damperStuck: boolean;
  /** The damper opens, but its end switch never makes. */
  readonly endSwitchFailed: boolean;
  /** 1 a clear chimney, lower when blocked (the spill switch trips). */
  readonly chimneyOpen: number;
  readonly rolloutTripped: boolean;
  /** The auxiliary (external) high limit has failed open. */
  readonly auxLimitFailed: boolean;
  // Ignition and gas
  readonly sparkDead: boolean;
  readonly pilotPlugged: boolean;
  /** 1 a clean flame rod, lower when coated. */
  readonly rodClean: number;
  readonly mainCoilOpen: boolean;
  readonly gasCockClosed: boolean;
  /** Supply pressure, no gas flowing, in. w.c. [M] natural gas, about 7. */
  readonly gasSupply: number;
};

export const GOOD_BO: BoParts = {
  openWires: [], switchOff: false, transformerOpen: false, circRelayFailed: false, sensorOpen: false,
  fillPsi: 12, fillLeaks: false, tankWaterlogged: false, airFree: 1, circDead: false, circSeized: false, valveClosed: false,
  damperStuck: false, endSwitchFailed: false, chimneyOpen: 1, rolloutTripped: false, auxLimitFailed: false,
  sparkDead: false, pilotPlugged: false, rodClean: 1, mainCoilOpen: false, gasCockClosed: false, gasSupply: 7.0,
};

/** What the technician controls, and the day. */
export type BoControls = {
  readonly serviceSwitch: boolean;
  /** The thermostat calling for heat. */
  readonly call: boolean;
  readonly lifted: readonly BoWireId[];
  readonly outdoorF?: number;
  readonly insideF?: number;
  /** The boiler's temperature when the tech walks up (it has been off, or cycling). */
  readonly startWaterF?: number;
};
export const BO_CONTROLS: BoControls = { serviceSwitch: true, call: true, lifted: [] };
export const OUTDOOR_F = 22;
export const INSIDE_F = 61;

// ------------------------------------------------------------------ the numbers
export const TIMING = {
  damperOpens: 12, // [T] the damper motor's travel
  damperWait: 60, // [M] STA 20 after 60 s without the end switch
  prePurge: 2, // [M] "damper is open for a 2 second delay"
  trial: 15, // [M] S8610U-type trial for ignition (15 s setting)
  retryDelay: 300, // [M] 5 minutes, no limit to the retries
  recycleDelay: 10, // [M]
  recycles: 6, // [M] six recycles, then a soft lockout
  softLockout: 3600, // [M]
  circPrePurge: 120, // [M] factory 2 minutes, when the boiler is above the start temperature
} as const;
/** [M] Setpoint 180 F, differential 15 F, start temperature 140 F. */
export const SETPOINT = 180;
export const DIFFERENTIAL = 15;
export const START_TEMP = 140;
/** [T] A clean flame rod on a good pilot, µA DC; below the threshold the control can't prove the pilot. */
export const GOOD_FLAME_UA = 4.2;
export const PROVE_UA = 1.0;
/** [T] Natural gas manifold pressure on this atmospheric boiler, in. w.c. */
export const MANIFOLD = 3.5;
/** [T] Below this manifold pressure the main flame lifts off and the rod loses it. */
const MAIN_HOLDS = 2.4;
/** [T] 80,000 BTU/h input at 82%. */
const OUTPUT = 65600;
/** [T] The radiation: 450 BTU/h per degree between the water and the room. */
const RAD_UA = 450;
/** [T] Water and iron: the boiler alone, and with the system's water moving through it. */
const MASS_BOILER = 60;
const MASS_SYSTEM = 140;
/** [M] The relief valve's setting, psi; [T] system pressure rise per degree above 60 F, good tank and waterlogged. */
export const RELIEF_PSI = 30;
const RISE_GOOD = 0.055;
const RISE_LOGGED = 0.3;
/** [T] City pressure behind the fill valve. */
const CITY_PSI = 55;
/** [T] The low-water cutoff trips when the cold fill is below this (the boiler isn't full). */
const LWCO_PSI = 4;

// ------------------------------------------------------------------ the state
export type BoPhase = "standby" | "circPurge" | "damper" | "damperFailed" | "prePurge" | "trial" | "running" | "retry" | "recycle" | "softLockout" | "limit" | "satisfied" | "sensorFault";
/** [M] The control's STA status number, or "off" (no power), or "Err" (sensor failure). */
export type BoStatus = 1 | 4 | 6 | 7 | 8 | 10 | 13 | 15 | 18 | 20 | "off" | "Err";

export type BoState = {
  readonly time: number;
  readonly outdoorF: number;
  readonly insideF: number;
  /** 120 V reaches the control (the service switch and the low-water cutoff are closed). */
  readonly powered: boolean;
  readonly lowWater: boolean;
  /** 24 V from the control's transformer. */
  readonly low: boolean;
  readonly callSeen: boolean;
  readonly phase: BoPhase;
  readonly phaseTime: number;
  readonly recycles: number;
  // Burners
  readonly damperPos: number;
  readonly endSwitch: boolean;
  readonly sparking: boolean;
  readonly pilotValve: boolean;
  readonly pilotLit: boolean;
  readonly mainValve: boolean;
  readonly mainLit: boolean;
  readonly flameUa: number;
  readonly limitsClosed: boolean;
  readonly spillOpen: boolean;
  // Water
  readonly circOut: boolean;
  readonly circRunning: boolean;
  readonly circHumming: boolean;
  /** gpm through the boiler. */
  readonly flow: number;
  /** Boiler water temperature (the supply), and the return. */
  readonly waterF: number;
  readonly returnF: number;
  readonly psi: number;
  /** The fill pressure right now (a leaking fill valve creeps up). */
  readonly fillNow: number;
  readonly reliefDripping: boolean;
  readonly gurgling: boolean;
  readonly status: BoStatus;
  readonly ctl: BoControls;
  readonly parts: BoParts;
};

const approach = (now: number, target: number, tau: number, dt: number) => now + (target - now) * (1 - Math.exp(-dt / tau));
const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x));

/** What has power: 120 V to the control (through the service switch and the low-water cutoff), and its 24 V. */
export function powerOf(parts: BoParts, c: BoControls, lowWater: boolean) {
  const live = (w: BoWireId) => !parts.openWires.includes(w) && !c.lifted.includes(w);
  const atSwitch = c.serviceSwitch && !parts.switchOff;
  const toLwco = atSwitch && live("line") && live("neutral");
  const control = toLwco && !lowWater;
  const low = control && !parts.transformerOpen;
  const call = low && c.call && live("statT1") && live("statT2");
  return { atSwitch, toLwco, control, low, call, live };
}

export function startBo(parts: BoParts, c: BoControls = BO_CONTROLS): BoState {
  const outdoorF = c.outdoorF ?? OUTDOOR_F;
  const insideF = c.insideF ?? INSIDE_F;
  const waterF = c.startWaterF ?? insideF + 25;
  const fillNow = parts.fillLeaks ? 29.5 : parts.fillPsi;
  const lowWater = fillNow < LWCO_PSI;
  const base = {
    time: 0, outdoorF, insideF, powered: false, lowWater, low: false, callSeen: false, phase: "standby" as BoPhase, phaseTime: 0, recycles: 0,
    damperPos: 0, endSwitch: false, sparking: false, pilotValve: false, pilotLit: false, mainValve: false, mainLit: false, flameUa: 0,
    limitsClosed: true, spillOpen: false, circOut: false, circRunning: false, circHumming: false, flow: 0, waterF, returnF: waterF,
    psi: pressureAt(parts, fillNow, waterF), fillNow, reliefDripping: false, gurgling: false, status: "off" as BoStatus,
  };
  return { ...base, ctl: c, parts };
}

function pressureAt(parts: BoParts, fill: number, waterF: number): number {
  const rise = Math.max(0, waterF - 60) * (parts.tankWaterlogged ? RISE_LOGGED : RISE_GOOD);
  // The relief valve holds the system at its setting (and drips while it does).
  return Math.min(RELIEF_PSI + 0.5, fill + rise);
}

/** One step of dt seconds. */
export function stepBo(prev: BoState, parts: BoParts, c: BoControls, dt: number): BoState {
  const time = prev.time + dt;
  // The fill valve leaking through: the cold pressure creeps toward city pressure (the relief caps it).
  const fillNow = parts.fillLeaks ? Math.min(CITY_PSI, prev.fillNow + dt * 0.01) : parts.fillPsi;
  const lowWater = fillNow < LWCO_PSI;
  const p = powerOf(parts, c, lowWater);
  let { phase, phaseTime, recycles, damperPos } = prev;
  phaseTime += dt;
  const go = (next: BoPhase) => { phase = next; phaseTime = 0; };

  // The limit string: the spill switch (a blocked chimney spills flue gas at the draft hood), the rollout, the aux limit.
  const spillOpen = prev.spillOpen || (prev.mainLit && parts.chimneyOpen < 0.5 && prev.phaseTime > 20);
  const limitsClosed = !spillOpen && !parts.rolloutTripped && !parts.auxLimitFailed;
  const call = p.call;

  if (!p.control) {
    phase = "standby"; phaseTime = 0; recycles = 0;
  } else if (parts.sensorOpen) {
    if (phase !== "sensorFault") go("sensorFault");
  } else if (!call) {
    if (phase !== "softLockout" && phase !== "standby") go("standby");
    if (phase === "softLockout" && phaseTime >= TIMING.softLockout) go("standby");
  } else {
    if (phase === "standby" || phase === "satisfied" && prev.waterF < SETPOINT - DIFFERENTIAL) {
      if (phase === "standby" && prev.waterF > START_TEMP) go("circPurge");
      else if (prev.waterF < SETPOINT - DIFFERENTIAL || phase === "standby") go("damper");
    }
    if (phase === "circPurge" && (phaseTime >= TIMING.circPrePurge || prev.waterF < START_TEMP)) go("damper");
    if (!limitsClosed && ["damper", "prePurge", "trial", "running", "retry", "recycle", "satisfied", "circPurge"].includes(phase)) go("limit");
    if (phase === "limit" && limitsClosed) go("damper");
    if (phase === "damper") {
      if (prev.endSwitch) go("prePurge");
      else if (phaseTime >= TIMING.damperWait) go("damperFailed");
    }
    if (phase === "damperFailed" && prev.endSwitch) go("prePurge");
    if (phase === "prePurge" && phaseTime >= TIMING.prePurge) go("trial");
    if (phase === "trial") {
      if (prev.pilotLit && prev.flameUa >= PROVE_UA) go("running");
      else if (phaseTime >= TIMING.trial) go("retry");
    }
    if (phase === "retry" && phaseTime >= TIMING.retryDelay) go("damper");
    if (phase === "running") {
      if (prev.waterF >= SETPOINT) go("satisfied");
      else if (prev.flameUa < PROVE_UA && phaseTime > 3) {
        recycles += 1;
        go(recycles >= TIMING.recycles ? "softLockout" : "recycle");
      }
    }
    if (phase === "recycle" && phaseTime >= TIMING.recycleDelay) go("damper");
    if (phase === "softLockout" && phaseTime >= TIMING.softLockout) { go("standby"); recycles = 0; }
  }

  // The vent damper: driven open from the call until the call ends (and closed in a lockout or on a limit).
  const damperDriven = p.low && p.live("damperOut") && ["damper", "damperFailed", "prePurge", "trial", "running"].includes(phase);
  damperPos = parts.damperStuck ? 0 : approach(damperPos, damperDriven ? 1 : 0, TIMING.damperOpens / 3, dt);
  // The end switch makes at the damper; the control hears it only through the harness's return wire.
  const endSwitch = damperPos > 0.95 && !parts.endSwitchFailed && p.live("damperBack");
  // Ignition: spark and the pilot valve together; the main valve once the pilot is proven.
  const sparking = phase === "trial" && !parts.sparkDead;
  const pilotValve = phase === "trial" || phase === "running";
  const gas = !parts.gasCockClosed;
  const pilotLit = pilotValve && gas && !parts.pilotPlugged && parts.gasSupply > 1.5 && (prev.pilotLit || sparking);
  const mainValve = phase === "running" && !parts.mainCoilOpen;
  const inletFlowing = gas ? parts.gasSupply - (mainValve ? 0.6 : 0) : 0;
  const manifold = mainValve ? clamp(Math.min(MANIFOLD, inletFlowing - 0.4), 0, MANIFOLD) : 0;
  const mainLit = mainValve && pilotLit && manifold > 0.5;
  // The rod sits in the pilot flame; a main flame that lifts off (low gas) pulls the pilot with it.
  const lifting = mainLit && manifold < MAIN_HOLDS;
  const flameTarget = pilotLit ? GOOD_FLAME_UA * parts.rodClean * (lifting ? 0.15 : 1) : 0;
  const flameUa = approach(prev.flameUa, flameTarget, lifting ? 2.5 : 0.6, dt);

  // The circulator: on with the call (and through a limit or a retry), off in standby and lockout.
  const circOut = p.control && call && !parts.sensorOpen && phase !== "softLockout" && !parts.circRelayFailed;
  const circRunning = circOut && !parts.circDead && !parts.circSeized;
  const circHumming = circOut && parts.circSeized;
  const flow = circRunning ? (parts.valveClosed ? 0 : 7 * parts.airFree) : 0;
  const gurgling = circRunning && parts.airFree < 0.6;

  // Heat: the main burners in, the radiation out (only with flow), standby loss always.
  const qIn = mainLit ? OUTPUT * (lifting ? 0.6 : 1) : 0;
  const qOut = flow > 0 ? (RAD_UA * (prev.waterF - prev.insideF)) / (1 + RAD_UA / (1000 * flow)) : 900 + 8 * (prev.waterF - prev.insideF);
  const mass = flow > 0 ? MASS_SYSTEM : MASS_BOILER;
  const waterF = clamp(prev.waterF + ((qIn - qOut) / 3600) * (dt / mass), prev.insideF - 5, 250);
  const returnF = flow > 0 ? waterF - qOut / (500 * flow) : approach(prev.returnF, prev.insideF + 15, 300, dt);
  const psi = pressureAt(parts, fillNow, waterF);
  const reliefDripping = psi >= RELIEF_PSI;

  const status: BoStatus = !p.control ? "off" : parts.sensorOpen ? "Err"
    : phase === "circPurge" ? 1
      : phase === "damper" ? 18
        : phase === "damperFailed" ? 20
          : phase === "prePurge" ? 4
            : phase === "trial" ? (pilotLit ? 7 : 6)
              : phase === "running" ? 8
                : phase === "retry" || phase === "recycle" ? 10
                  : phase === "softLockout" ? 13
                    : phase === "limit" ? 15
                      : 1;
  return {
    time, outdoorF: prev.outdoorF, insideF: prev.insideF, powered: p.control, lowWater, low: p.low, callSeen: call, phase, phaseTime, recycles,
    damperPos, endSwitch, sparking, pilotValve, pilotLit, mainValve, mainLit, flameUa, limitsClosed, spillOpen,
    circOut, circRunning, circHumming, flow, waterF, returnF, psi, fillNow, reliefDripping, gurgling, status, ctl: c, parts,
  };
}

// ------------------------------------------------------------------ what a technician reads off it
/** The boiler's gas valve taps, in. w.c. */
export function readGas(s: BoState, tap: "inlet" | "manifold"): number {
  const pt = s.parts;
  if (pt.gasCockClosed) return 0;
  const inlet = pt.gasSupply - (s.mainValve ? 0.6 : 0);
  return tap === "inlet" ? inlet : s.mainValve ? clamp(Math.min(MANIFOLD, inlet - 0.4), 0, MANIFOLD) : 0;
}
export type BoProbe = "supplyPipe" | "returnPipe" | "room";
export function readProbe(s: BoState, p: BoProbe): number {
  return p === "supplyPipe" ? s.waterF : p === "returnPipe" ? s.returnF : s.insideF;
}
export const STATUS_WORDS: Readonly<Record<string, string>> = {
  off: "The control's display is dark.",
  Err: "The display shows Err: temperature sensor failure.",
  1: "STA 1: standby.",
  4: "STA 4: pre-purge.",
  6: "STA 6: spark.",
  7: "STA 7: flame proving.",
  8: "STA 8: running.",
  10: "STA 10: retry or recycle delay.",
  13: "STA 13: soft lockout.",
  15: "STA 15: waiting for a limit to close.",
  18: "STA 18: waiting for the damper to open.",
  20: "STA 20: damper failed to open.",
};
export const statusWords = (s: BoState) => STATUS_WORDS[String(s.status)];
