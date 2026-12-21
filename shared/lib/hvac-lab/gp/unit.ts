/**
 * The HVAC Lab's gas pack: a packaged gas/electric unit (gas heat, cooling and the blower in one cabinet, one board
 * runs it all). The board follows a published gas pack manual's sequence, timings and codes [M] (Goodman GPG 16 SEER
 * "M" series installation manual: 15 s pre-purge, 7 s spark trial, 30 s heat fan on, 150 s off, 3 tries then a 1 hour
 * lockout, a 180 s compressor delay, red codes 1-7 and 9, amber 1 for a weak flame). [T] marks a typical value the
 * manual doesn't print. Wire colors and some values are the lab's own.
 *
 * Like the mini split, the unit works out what is running and why; gp/circuit.ts turns that into meter readings.
 *
 * Pure module.
 */
import { bubbleAt, dewAt, liquidPsigAt, suctionPsigAt } from "@/shared/lib/hvac-lab/ac/unit";

export { bubbleAt, dewAt, liquidPsigAt, suctionPsigAt };

// ------------------------------------------------------------------ the parts
export type GpWireId = "feed1" | "feed2" | "whip1" | "whip2" | "statR" | "statY" | "statW" | "statG" | "statC";

export type GpParts = {
  readonly openWires: readonly GpWireId[];
  readonly breakerTripped: boolean;
  readonly disconnectOff: boolean;
  /** The control transformer's secondary is open. */
  readonly transformerOpen: boolean;
  /** The board's 3 A fuse; blown by a thermostat cable rubbed through to the cabinet (R to ground). */
  readonly fuseBlown: boolean;
  readonly rGrounded: boolean;
  readonly boardDead: boolean;
  // Gas heat
  readonly inducerDead: boolean;
  readonly inducerRelayFailed: boolean;
  /** 1 sealed, 0 off the port. */
  readonly hoseSeal: number;
  readonly pressureSwitchStuckClosed: boolean;
  /** 1 clear, 0 blocked (a wasp nest in the flue hood). */
  readonly flueOpen: number;
  /** The spark electrode's gap or lead: no spark. */
  readonly igniterDead: boolean;
  readonly valveCoilOpen: boolean;
  /** The manual gas cock outside the unit. */
  readonly gasCockClosed: boolean;
  /** Supply pressure at the meter, no gas flowing, in. w.c. [M] 5.0 to 10.0 when right. */
  readonly gasSupply: number;
  /** 1 clean, lower when coated. */
  readonly rodClean: number;
  readonly primaryLimitFailed: boolean;
  readonly rolloutTripped: boolean;
  // Cooling
  readonly contactorCoilOpen: boolean;
  readonly contactsPitted: boolean;
  /** The dual run capacitor's HERM side, µF (rated 45). */
  readonly hermUf: number;
  readonly compLocked: boolean;
  readonly condFanDead: boolean;
  /** 1 a clean outdoor coil. */
  readonly outdoorCoilOpen: number;
  /** 1 the nameplate charge. */
  readonly charge: number;
  /** 1 a free TXV, lower when restricted. */
  readonly txvFlow: number;
  // Air
  readonly blowerDead: boolean;
  /** 1 a clean filter. */
  readonly filterOpen: number;
  /** The supply duct came off at the curb: the air goes into the attic or the roof cavity, not the house. */
  readonly ductOff: boolean;
};

export const GOOD_GP: GpParts = {
  openWires: [], breakerTripped: false, disconnectOff: false, transformerOpen: false, fuseBlown: false, rGrounded: false, boardDead: false,
  inducerDead: false, inducerRelayFailed: false, hoseSeal: 1, pressureSwitchStuckClosed: false, flueOpen: 1, igniterDead: false,
  valveCoilOpen: false, gasCockClosed: false, gasSupply: 7.0, rodClean: 1, primaryLimitFailed: false, rolloutTripped: false,
  contactorCoilOpen: false, contactsPitted: false, hermUf: 45, compLocked: false, condFanDead: false, outdoorCoilOpen: 1, charge: 1, txvFlow: 1,
  blowerDead: false, filterOpen: 1, ductOff: false,
};

/** What the technician controls, and the day. */
export type GpControls = {
  readonly breaker: boolean;
  readonly disconnect: boolean;
  /** The thermostat: calling or not, in heat or cool. */
  readonly call: boolean;
  readonly mode: "heat" | "cool";
  /** The thermostat's fan switch on ON (G alone). */
  readonly fanOn: boolean;
  readonly lifted: readonly GpWireId[];
  readonly outdoorF?: number;
  readonly insideF?: number;
};
export const GP_CONTROLS: GpControls = { breaker: true, disconnect: true, call: true, mode: "heat", fanOn: false, lifted: [] };
export const OUTDOOR_F = 30;
export const INSIDE_F = 64;

// ------------------------------------------------------------------ the numbers
/** Seconds. [M] the manual's sequence; [T] the lab's. */
export const TIMING = {
  prePurge: 15, // [M]
  trial: 7, // [M]
  interPurge: 30, // [M]
  postPurge: 30, // [M]
  heatFanOn: 30, // [M]
  heatFanOff: 150, // [M] factory setting
  lowToHigh: 300, // [M] single-stage thermostat: 5 minutes on low fire (jumper), then high
  coolFanOn: 6, // [M]
  coolFanOff: 60, // [M]
  antiShortCycle: 180, // [M]
  tries: 3, // [M]
  lockout: 3600, // [M] resets itself after an hour
  limitTrips: 5, // [M] five limit trips in one call: code 7
} as const;
/** [M] Natural gas manifold pressure, in. w.c.: low fire 2.0, high fire 3.5. */
export const MANIFOLD_LOW = 2.0;
export const MANIFOLD_HIGH = 3.5;
/** [T] Below this manifold pressure the burners won't carry flame across. */
const MANIFOLD_TO_LIGHT = 1.3;
/** [M] A clean flame sensor reads 4 to 6 µA DC; [T] this one reads 4.8. */
export const GOOD_FLAME_UA = 4.8;
/** [T] The board flags a weak flame (amber 1) below this, and loses it below FLAME_LOST_UA. */
export const FLAME_LOW_UA = 1.5;
export const FLAME_LOST_UA = 0.6;
/** [T] The inducer's draft at the pressure switch port with a clear flue; the switch makes and breaks. */
export const GOOD_DRAFT = -1.4;
export const PS_MAKES = -0.9;
export const PS_BREAKS = -0.75;
/** [T] The heat exchanger's temperature above return air where the primary limit opens and resets. */
const LIMIT_OPENS = 160;
const LIMIT_RESETS = 110;
/** [T] 60,000 BTU/h input at 81% (high fire); about 1,150 CFM on the heat tap with a clean filter. */
const OUTPUT_HIGH = 48600;
const GOOD_CFM = 1150;
/** [T] The cooling side's pressure switches, psig. */
export const LPS_OPENS = 50;
export const LPS_CLOSES = 95;
export const HPS_OPENS = 610;
export const HPS_CLOSES = 420;
/** [T] A locked or weak-capacitor compressor's overload opens after humming, and resets after it cools. */
const OVERLOAD_TRIPS = 20;
const OVERLOAD_RESETS = 240;
const START_UF = 34;

// ------------------------------------------------------------------ the state
export type HeatPhase = "idle" | "prePurge" | "trial" | "interPurge" | "heat" | "postPurge" | "limit" | "lockout";
/** The red LED: 0 steady (normal), a flash count, or "off" (no power to the board, or the board failed). */
export type RedCode = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 9 | "off";

export type GpState = {
  readonly time: number;
  readonly outdoorF: number;
  readonly insideF: number;
  readonly tripped: boolean;
  readonly fuseBlown: boolean;
  /** What reaches each part of the board right now. */
  readonly line: boolean;
  readonly low: boolean;
  /** The thermostat's outputs as the board sees them. */
  readonly w: boolean;
  readonly y: boolean;
  readonly g: boolean;
  // Heat
  readonly phase: HeatPhase;
  readonly phaseTime: number;
  readonly tries: number;
  readonly limitCount: number;
  readonly highFire: boolean;
  /** Seconds the burners have been lit this call. */
  readonly burnTime: number;
  readonly inducerOn: boolean;
  readonly inducerSpeed: number;
  /** Draft at the pressure switch's tube, in. w.c. (negative). */
  readonly draft: number;
  readonly psClosed: boolean;
  readonly sparking: boolean;
  readonly valveOn: boolean;
  readonly manifold: number;
  readonly flame: boolean;
  readonly flameUa: number;
  /** The heat exchanger's temperature above return air. */
  readonly hx: number;
  readonly limitOpen: boolean;
  // Cooling
  /** Seconds since the compressor last stopped or the power came on (the board waits 180). */
  readonly asc: number;
  readonly ccOut: boolean;
  /** Seconds the board has had the contactor energized (the blower follows 6 s later). */
  readonly ccTime: number;
  readonly contactClosed: boolean;
  readonly compRunning: boolean;
  readonly compStalled: number;
  readonly overloadOpen: boolean;
  readonly overloadTimer: number;
  readonly fanRunning: boolean;
  readonly lpsOpen: boolean;
  readonly hpsOpen: boolean;
  readonly te: number;
  readonly tc: number;
  readonly superheat: number;
  readonly subcooling: number;
  // The blower
  readonly blowerOut: "off" | "heatLow" | "heatHigh" | "cool";
  readonly blowerRunning: boolean;
  /** Seconds the blower has left on its off delay. */
  readonly blowerHold: number;
  readonly supplyAir: number;
  // The board's lights
  readonly red: RedCode;
  readonly amber: 0 | 1 | 2;
  readonly runTime: number;
  readonly ctl: GpControls;
  readonly parts: GpParts;
};

const approach = (now: number, target: number, tau: number, dt: number) => now + (target - now) * (1 - Math.exp(-dt / tau));
const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x));

/** What has power: the line side, the 24 volts (after the board's fuse), and each thermostat output. */
export function powerOf(s: { readonly tripped: boolean; readonly fuseBlown: boolean }, parts: GpParts, c: GpControls) {
  const live = (w: GpWireId) => !parts.openWires.includes(w) && !c.lifted.includes(w);
  const panel = c.breaker && !s.tripped;
  const line = panel && live("feed1") && live("feed2") && c.disconnect && !parts.disconnectOff && live("whip1") && live("whip2");
  const secondary = line && !parts.transformerOpen;
  const low = secondary && !s.fuseBlown && !parts.fuseBlown;
  const r = low && live("statR");
  const call = c.call;
  return {
    panel, line, secondary, low,
    board: secondary && !parts.boardDead,
    w: r && call && c.mode === "heat" && live("statW"),
    y: r && call && c.mode === "cool" && live("statY"),
    g: r && ((call && c.mode === "cool") || c.fanOn) && live("statG"),
    live,
  };
}

/** Airflow across the coil and heat exchanger, 0 to 1 of design. */
function airflow(parts: GpParts, running: boolean): number {
  return running ? parts.filterOpen ** 0.7 : 0;
}

function coolingTargets(s: Omit<GpState, "ctl" | "parts">, parts: GpParts) {
  const air = Math.max(0.05, airflow(parts, s.blowerRunning));
  const outdoorAir = Math.max(0.05, (s.fanRunning ? 1 : 0.06) * parts.outdoorCoilOpen);
  const charge = parts.charge;
  const short = charge < 1 ? clamp(1 - (1 - charge) * 2.6, 0.2, 1) : 1;
  const feed = Math.min(parts.txvFlow, short);
  const te = clamp(40 + 0.45 * (s.insideF - 76) - 24 * (1 - Math.min(1, air)) - 30 * (1 - feed), -10, 55);
  const tc = clamp(s.outdoorF + 22 / outdoorAir + (charge > 1.05 ? 40 * (charge - 1.05) : 0) - 8 * (1 - short), te + 4, 175);
  // [M] A TXV holds superheat; starved (short of charge or restricted) it can't.
  const sh = feed < 0.95 ? 10 + 36 * (1 - feed) : charge > 1.08 ? 4 : 10;
  const sc = charge < 1 ? Math.max(0, 11 - 45 * (1 - charge)) : parts.txvFlow < 0.95 ? 11 + 14 * (1 - parts.txvFlow) : 11 + 55 * (charge - 1);
  const split = s.blowerRunning ? clamp(20 * feed * Math.min(1.1, 1 / Math.max(0.5, air)), 2, 30) : 0;
  return { te, tc, sh, sc, supply: s.insideF - split };
}

export function startGp(parts: GpParts, c: GpControls = GP_CONTROLS): GpState {
  const outdoorF = c.outdoorF ?? OUTDOOR_F;
  const insideF = c.insideF ?? INSIDE_F;
  const base: Omit<GpState, "ctl" | "parts"> = {
    time: 0, outdoorF, insideF, tripped: parts.breakerTripped, fuseBlown: false, line: false, low: false, w: false, y: false, g: false,
    phase: "idle", phaseTime: 0, tries: 0, limitCount: 0, highFire: false, burnTime: 0, inducerOn: false, inducerSpeed: 0, draft: 0,
    psClosed: parts.pressureSwitchStuckClosed, sparking: false, valveOn: false, manifold: 0, flame: false, flameUa: 0, hx: 0, limitOpen: false,
    asc: 0, ccOut: false, ccTime: 0, contactClosed: false, compRunning: false, compStalled: 0, overloadOpen: false, overloadTimer: 0, fanRunning: false,
    lpsOpen: false, hpsOpen: false, te: outdoorF - 3, tc: outdoorF - 3, superheat: 3, subcooling: 0,
    blowerOut: "off", blowerRunning: false, blowerHold: 0, supplyAir: insideF, red: "off", amber: 0, runTime: 0,
  };
  return { ...base, ctl: c, parts };
}

/** One step of dt seconds. */
export function stepGp(prev: GpState, parts: GpParts, c: GpControls, dt: number): GpState {
  let s: Omit<GpState, "ctl" | "parts"> = { ...prev, time: prev.time + dt };
  // The breaker: off and back on resets a trip.
  if (!c.breaker && s.tripped) s = { ...s, tripped: false };
  // A thermostat cable rubbed through to the cabinet shorts R to ground and blows the board's fuse the moment R is powered.
  const p0 = powerOf(s, parts, c);
  if (parts.rGrounded && p0.secondary && !s.fuseBlown) s = { ...s, fuseBlown: true };
  const p = powerOf(s, parts, c);
  const wasOn = prev.line && !prev.parts.boardDead;
  const board = p.board;
  // Power cycled: the board starts fresh (lockouts and the compressor delay restart).
  if (!board) {
    return finish({ ...s, line: p.line, low: p.low, w: false, y: false, g: false, phase: "idle", phaseTime: 0, tries: 0, limitCount: 0, highFire: false, burnTime: 0,
      inducerOn: false, sparking: false, valveOn: false, ccOut: false, ccTime: 0, asc: 0, blowerOut: "off", blowerHold: 0, red: "off", amber: 0 }, parts, c, dt);
  }
  if (!wasOn) s = { ...s, asc: 0, phase: "idle", phaseTime: 0, tries: 0, limitCount: 0 };
  s = { ...s, line: p.line, low: p.low, w: p.w, y: p.y, g: p.g, phaseTime: s.phaseTime + dt, asc: s.asc + dt };

  // ---------------------------------------------------------------- the heat sequence [M]
  const limitString = !parts.primaryLimitFailed && !parts.rolloutTripped && !s.limitOpen;
  let { phase, phaseTime, tries, limitCount, highFire, burnTime } = s;
  const go = (next: HeatPhase) => { phase = next; phaseTime = 0; };
  if (!limitString && phase !== "lockout" && phase !== "limit") {
    // A limit (or the rollout, in the same string) opens: gas off, inducer and blower on until it closes.
    if (phase === "heat" || phase === "trial") limitCount += 1;
    go(limitCount >= TIMING.limitTrips ? "lockout" : "limit");
  }
  if (phase === "limit" && limitString) { go(s.w ? "prePurge" : "idle"); tries = 0; }
  if (phase === "lockout" && phaseTime >= TIMING.lockout) { go("idle"); tries = 0; limitCount = 0; }
  if (!s.w && phase !== "lockout" && phase !== "limit") {
    if (phase === "heat" || phase === "trial") go("postPurge");
    else if (phase === "prePurge" || phase === "interPurge") go("idle");
    tries = 0;
    limitCount = 0;
  }
  if (!s.w && phase === "lockout") { go("idle"); tries = 0; limitCount = 0; }
  if (phase === "postPurge" && phaseTime >= TIMING.postPurge) go("idle");
  if (s.w && phase === "idle") {
    // [M] Code 3: the pressure switch must be open before the inducer starts.
    if (!s.psClosed) { go("prePurge"); tries = 0; burnTime = 0; highFire = false; }
  }
  if (phase === "prePurge" && s.psClosed && phaseTime >= TIMING.prePurge) { go("trial"); tries += 1; }
  if (phase === "trial") {
    if (s.flame && s.flameUa >= FLAME_LOST_UA) go("heat");
    else if (phaseTime >= TIMING.trial) {
      if (tries >= TIMING.tries) go("lockout");
      else go("interPurge");
    }
  }
  if (phase === "interPurge" && phaseTime >= TIMING.interPurge) { if (s.psClosed) { go("trial"); tries += 1; } else go("prePurge"); }
  if (phase === "heat") {
    burnTime += dt;
    // [M] Single-stage thermostat: low fire for 5 minutes, then high.
    highFire = burnTime >= TIMING.lowToHigh;
    // [M] Flame lost: blower on, new ignition sequence.
    if (!s.flame || s.flameUa < FLAME_LOST_UA) go(tries >= TIMING.tries ? "lockout" : "interPurge");
    // [M] The pressure switch opens during the burn: gas off.
    else if (!s.psClosed) go("prePurge");
  }

  const inducerOn = ["prePurge", "trial", "interPurge", "heat", "postPurge", "limit"].includes(phase) || (phase === "idle" && s.w && !s.psClosed);
  const inducerRuns = inducerOn && !parts.inducerRelayFailed && !parts.inducerDead;
  const inducerSpeed = approach(s.inducerSpeed, inducerRuns ? 1 : 0, inducerRuns ? 2 : 4, dt);
  const draft = GOOD_DRAFT * inducerSpeed * parts.flueOpen * parts.hoseSeal;
  const psClosed = parts.pressureSwitchStuckClosed || (s.psClosed ? draft <= PS_BREAKS : draft <= PS_MAKES);
  const sparking = phase === "trial" && !parts.igniterDead;
  const valveOn = (phase === "trial" || phase === "heat") && limitString && psClosed;
  // Gas: the regulator holds its setting if the supply allows it.
  const gasThere = !parts.gasCockClosed;
  const inlet = gasThere ? parts.gasSupply - (valveOn && !parts.valveCoilOpen ? 0.5 : 0) : 0;
  const setting = highFire ? MANIFOLD_HIGH : MANIFOLD_LOW;
  const manifold = valveOn && !parts.valveCoilOpen && gasThere ? clamp(Math.min(setting, inlet - 0.4), 0, setting) : 0;
  // The burners light on the spark with gas at the manifold; once lit they stay lit while gas flows.
  const flame = manifold >= MANIFOLD_TO_LIGHT && (s.flame || sparking);
  const flameUa = flame ? approach(s.flameUa, GOOD_FLAME_UA * parts.rodClean, 0.8, dt) : approach(s.flameUa, 0, 0.3, dt);

  // ---------------------------------------------------------------- cooling [M]
  const coolCall = s.y;
  let { asc } = s;
  const lpsOpen = s.compRunning ? suctionPsigAt(s.te) < LPS_OPENS || (s.lpsOpen && suctionPsigAt(s.te) < LPS_CLOSES) : s.lpsOpen && suctionPsigAt(s.te) < LPS_CLOSES;
  const hpsOpen = liquidPsigAt(s.tc) > HPS_OPENS || (s.hpsOpen && liquidPsigAt(s.tc) > HPS_CLOSES);
  const ccOut = coolCall && asc >= TIMING.antiShortCycle && !lpsOpen && !hpsOpen;
  if (prev.ccOut && !ccOut) asc = 0;
  const contactClosed = ccOut && !parts.contactorCoilOpen;
  // Pitted contacts still pass power, with a drop across them (gp/circuit.ts): the compressor runs on what's left.
  const compPowered = contactClosed;
  const startsOk = parts.hermUf >= START_UF && !parts.compLocked;
  let { compStalled, overloadOpen, overloadTimer } = s;
  if (overloadOpen) {
    overloadTimer += dt;
    if (overloadTimer >= OVERLOAD_RESETS) { overloadOpen = false; overloadTimer = 0; compStalled = 0; }
  }
  const tryingComp = compPowered && !overloadOpen;
  const compRunning = tryingComp && (s.compRunning || startsOk);
  compStalled = tryingComp && !compRunning ? compStalled + dt : 0;
  if (compStalled >= OVERLOAD_TRIPS) { overloadOpen = true; overloadTimer = 0; compStalled = 0; }
  const fanRunning = compPowered && !parts.condFanDead;

  // ---------------------------------------------------------------- the blower [M]
  let { blowerHold } = s;
  const ccTime = ccOut ? s.ccTime + dt : 0;
  const heatDemand = (phase === "heat" && burnTime >= TIMING.heatFanOn) || phase === "limit" || (phase === "lockout" && limitCount >= TIMING.limitTrips);
  const demand: GpState["blowerOut"] = heatDemand
    ? (highFire || phase !== "heat" ? "heatHigh" : "heatLow")
    : ccOut && ccTime >= TIMING.coolFanOn ? "cool"
      // [M] G alone runs the blower at once; with a cooling call it follows the compressor (6 s).
      : s.g && !s.y ? "heatLow" : "off";
  let blowerOut: GpState["blowerOut"] = demand;
  if (demand !== "off") {
    // [M] After a heat call 150 s, after cooling 60 s, after the fan switch none.
    blowerHold = demand === "cool" ? TIMING.coolFanOff : heatDemand ? TIMING.heatFanOff : 0;
  } else if (blowerHold > 0) {
    blowerHold = Math.max(0, blowerHold - dt);
    blowerOut = blowerHold > 0 ? (s.blowerOut === "off" ? "heatLow" : s.blowerOut) : "off";
  }
  const blowerRunning = blowerOut !== "off" && !parts.blowerDead;

  // ---------------------------------------------------------------- heat and air
  const air = airflow(parts, blowerRunning);
  const input = flame ? (highFire ? 1 : 0.6) : 0;
  const hxTarget = input > 0 ? (air > 0.05 ? (OUTPUT_HIGH * input) / (1.08 * GOOD_CFM * air) * 1.7 : 300) : 0;
  const hx = approach(s.hx, hxTarget, input > 0 && air < 0.05 ? 70 : 45, dt);
  const limitOpen = s.limitOpen ? hx > LIMIT_RESETS : hx > LIMIT_OPENS;

  const next: Omit<GpState, "ctl" | "parts"> = {
    ...s, phase, phaseTime, tries, limitCount, highFire, burnTime, inducerOn, inducerSpeed, draft, psClosed, sparking, valveOn, manifold, flame, flameUa, hx,
    limitOpen, asc, ccOut, ccTime, contactClosed, compRunning, compStalled, overloadOpen, overloadTimer, fanRunning, lpsOpen, hpsOpen, blowerOut, blowerRunning, blowerHold,
    runTime: compRunning ? s.runTime + dt : 0,
  };
  return finish(next, parts, c, dt);

  function finish(n: Omit<GpState, "ctl" | "parts">, pt: GpParts, ctl: GpControls, step: number): GpState {
    // The refrigerant side follows the compressor.
    let { te, tc, superheat, subcooling } = n;
    let supplyAir: number;
    if (n.compRunning) {
      const t = coolingTargets(n, pt);
      te = approach(te, t.te, 25, step);
      tc = approach(tc, t.tc, 30, step);
      superheat = approach(superheat, t.sh, 30, step);
      subcooling = approach(subcooling, t.sc, 40, step);
      supplyAir = approach(n.supplyAir, t.supply, 40, step);
    } else {
      // Off: the pressures even out toward the outdoor temperature.
      const rest = n.outdoorF - 3;
      te = approach(te, rest, 80, step);
      tc = approach(tc, rest, 80, step);
      superheat = approach(superheat, 3, 60, step);
      subcooling = approach(subcooling, 0, 60, step);
      const heatRise = n.blowerRunning ? n.hx / 1.7 : 0;
      supplyAir = approach(n.supplyAir, n.insideF + (n.blowerRunning ? heatRise : 0), 25, step);
    }
    const red: RedCode = !n.line || pt.transformerOpen || pt.boardDead || n.fuseBlown || pt.fuseBlown
      ? "off"
      : n.phase === "lockout" ? (n.limitCount >= TIMING.limitTrips ? 7 : 1)
        : n.phase === "limit" ? 4
          : n.w && n.psClosed && (n.phase === "idle") ? 3
            : (n.phase === "prePurge" || n.phase === "interPurge") && !n.psClosed && n.phaseTime > 5 ? 2
              : n.y && (n.lpsOpen || n.hpsOpen) ? 9
                : n.y && !n.ccOut && n.asc < TIMING.antiShortCycle ? 6
                  : 0;
    const amber = n.flame && n.flameUa < FLAME_LOW_UA ? 1 : 0;
    return { ...n, te, tc, superheat, subcooling, supplyAir, red, amber, ctl, parts: pt };
  }
}

// ------------------------------------------------------------------ what a technician reads off it
export type GpGauge = "suction" | "liquid";
export type GpProbe = "suctionLine" | "liquidLine" | "supplyAir" | "returnAir" | "outdoorAir";

export function readGauge(s: GpState, g: GpGauge): number {
  return g === "suction" ? suctionPsigAt(s.te) : liquidPsigAt(s.tc);
}
export function readProbe(s: GpState, p: GpProbe): number {
  switch (p) {
    case "suctionLine":
      return s.te + s.superheat;
    case "liquidLine":
      return s.tc - s.subcooling;
    case "supplyAir":
      // A duct off at the curb: the air never reaches the register.
      return s.parts.ductOff ? s.insideF + (s.supplyAir - s.insideF) * 0.15 : s.supplyAir;
    case "returnAir":
      return s.insideF;
    case "outdoorAir":
      return s.outdoorF;
  }
}
/** Gas pressures, in. w.c.: the valve's inlet tap and its outlet (manifold) tap. */
export function readGas(s: GpState, tap: "inlet" | "manifold"): number {
  if (tap === "manifold") return s.manifold;
  const pt = s.parts;
  return pt.gasCockClosed ? 0 : pt.gasSupply - (s.valveOn && !pt.valveCoilOpen ? 0.5 : 0);
}
/** The inducer's draft at the pressure switch's tube (a manometer teed in), in. w.c. */
export const readDraft = (s: GpState) => s.draft;

export function redWords(code: RedCode): string {
  if (code === "off") return "The board's red LED is off.";
  if (code === 0) return "The board's red LED is on steady.";
  return `The red LED flashes ${code === 1 ? "once" : `${code} times`}, then pauses, over and over.`;
}
export const amberWords = (a: 0 | 1 | 2) => (a === 0 ? "The amber flame LED is off." : `The amber flame LED flashes ${a === 1 ? "once" : "twice"}, over and over.`);
export const superheatFrom = (s: GpState) => readProbe(s, "suctionLine") - dewAt(readGauge(s, "suction"));
export const subcoolingFrom = (s: GpState) => bubbleAt(readGauge(s, "liquid")) - readProbe(s, "liquidLine");
