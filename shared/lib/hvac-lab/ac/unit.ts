/**
 * The training air conditioner as a running machine, stepped in real seconds: the contactor, the motors and their
 * protectors, the pressure switches, and the refrigerant side (pressures, superheat, subcooling, air temperatures,
 * ice on the indoor coil).
 *
 * Like the furnace, nothing here asks which fault was chosen. A fault changes a part (`AcParts`), and every symptom
 * and reading follows from the same model. The electrical side is solved as a circuit (circuit.ts). The refrigerant
 * side is a lumped model: each condition moves the evaporating and condensing temperatures, superheat and
 * subcooling in the direction, and by roughly the amount, the standard troubleshooting charts give, from a healthy
 * operating point at 90 F outdoors and 78 F return air (TXV system, 10 F subcooling target):
 *   suction 118 psig (40 F), liquid about 392 psig (114 F), superheat about 11 F, split about 19 F.
 * Pressures come from an R-410A table generated with CoolProp.
 *
 * [M] printed on the nameplate or a part. [T] typical, chosen for this training unit.
 *
 * Pure module. `stepAc` returns a new state.
 */
import { type AcCircuitState, type AcWireId, acCurrents, readAcVolts } from "@/shared/lib/hvac-lab/ac/circuit";

// ------------------------------------------------------------------ R-410A (CoolProp, saturated)
const T_F = [-20, -15, -10, -5, 0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60, 65, 70, 75, 80, 85, 90, 95, 100, 105, 110, 115, 120, 125, 130, 135, 140, 145, 150, 155];
const DEW_PSIG = [26.2, 31.0, 36.3, 42.0, 48.2, 54.9, 62.2, 70.0, 78.4, 87.4, 97.0, 107.3, 118.4, 130.1, 142.6, 156.0, 170.1, 185.1, 201.1, 217.9, 235.7, 254.6, 274.5, 295.4, 317.6, 340.8, 365.4, 391.2, 418.3, 446.8, 476.8, 508.4, 541.5, 576.3, 613.0, 651.7];
const BUBBLE_PSIG = [26.3, 31.2, 36.5, 42.2, 48.4, 55.2, 62.4, 70.3, 78.7, 87.7, 97.4, 107.7, 118.8, 130.6, 143.1, 156.5, 170.7, 185.8, 201.7, 218.6, 236.5, 255.4, 275.3, 296.4, 318.5, 341.9, 366.5, 392.3, 419.5, 448.0, 478.0, 509.5, 542.6, 577.4, 613.9, 652.3];

function interp(xs: readonly number[], ys: readonly number[], x: number): number {
  if (x <= xs[0]) return ys[0] + ((x - xs[0]) * (ys[1] - ys[0])) / (xs[1] - xs[0]);
  for (let i = 1; i < xs.length; i += 1) {
    if (x <= xs[i]) return ys[i - 1] + ((x - xs[i - 1]) * (ys[i] - ys[i - 1])) / (xs[i] - xs[i - 1]);
  }
  const n = xs.length - 1;
  return ys[n] + ((x - xs[n]) * (ys[n] - ys[n - 1])) / (xs[n] - xs[n - 1]);
}
/** Saturation pressure, psig, at a temperature (vapor side, for suction). */
export const suctionPsigAt = (f: number) => interp(T_F, DEW_PSIG, f);
/** Saturation pressure, psig, at a temperature (liquid side, for the liquid line). */
export const liquidPsigAt = (f: number) => interp(T_F, BUBBLE_PSIG, f);
/** Saturation temperature at a gauge pressure: what a manifold shows beside the needle. */
export const dewAt = (psig: number) => interp(DEW_PSIG, T_F, psig);
export const bubbleAt = (psig: number) => interp(BUBBLE_PSIG, T_F, psig);

// ------------------------------------------------------------------ the unit
/** The condition of every part. A healthy unit is `GOOD_AC`. */
export type AcParts = {
  readonly openWires: readonly AcWireId[];
  /** The breaker is found tripped. */
  readonly breakerTripped: boolean;
  readonly fuseBlown: boolean;
  readonly statYFailed: boolean;
  readonly yGrounded: boolean;
  readonly lowFuseBlown: boolean;
  readonly floatTripped: boolean;
  readonly lpsFailedOpen: boolean;
  readonly hpsFailedOpen: boolean;
  readonly coilOpen: boolean;
  /** Ohms across the L1 contact when it is closed. Clean is about 0.015. */
  readonly contactOhms: number;
  readonly contactWelded: boolean;
  /** [M] 45 + 5 uF. */
  readonly hermUf: number;
  readonly fanUf: number;
  readonly capBulged: boolean;
  /** The compressor arrives hot, off on its internal overload. */
  readonly compHot: boolean;
  readonly startWindingOpen: boolean;
  readonly compGrounded: boolean;
  /** Mechanically stuck: windings and capacitor fine, it will not turn. */
  readonly compLocked: boolean;
  readonly fanSeized: boolean;
  readonly fanWindingOpen: boolean;
  /** 1 clean condenser coil, lower when matted with dirt. */
  readonly condenserClean: number;
  /** 1 the factory charge. */
  readonly charge: number;
  /** 1 the TXV feeds normally; lower when stuck closed. */
  readonly meterFlow: number;
  /** 1 a clean filter drier; lower when restricted. */
  readonly drierFlow: number;
  /** The TXV's sensing bulb has come loose: it overfeeds. */
  readonly txvOverfeed: boolean;
  /** 1 a clean air filter, lower when loaded. */
  readonly filterOpen: number;
  readonly blowerDead: boolean;
};

export const GOOD_AC: AcParts = {
  openWires: [], breakerTripped: false, fuseBlown: false, statYFailed: false, yGrounded: false, lowFuseBlown: false,
  floatTripped: false, lpsFailedOpen: false, hpsFailedOpen: false, coilOpen: false, contactOhms: 0.015, contactWelded: false,
  hermUf: 45, fanUf: 5, capBulged: false, compHot: false, startWindingOpen: false, compGrounded: false, compLocked: false,
  fanSeized: false, fanWindingOpen: false, condenserClean: 1, charge: 1, meterFlow: 1, drierFlow: 1, txvOverfeed: false,
  filterOpen: 1, blowerDead: false,
};

/** What the technician controls. */
export type AcControls = {
  /** The breaker handle. Turning it off and on again resets a trip. */
  readonly breaker: boolean;
  /** The disconnect's pull-out. */
  readonly disconnect: boolean;
  /** The thermostat calling for cooling (Y and G). */
  readonly callCool: boolean;
  readonly lifted: readonly AcWireId[];
  /**
   * The day the call happens on: outdoor air and the air coming back from the house, F. Each call can differ, so the
   * same problem never reads the same twice and can't be memorized (competitor research, 2026-12-21). Default 90 / 78.
   */
  readonly outdoorF?: number;
  readonly returnF?: number;
};

export const AC_CONTROLS: AcControls = { breaker: true, disconnect: true, callCool: true, lifted: [] };

/** [T] Conditions for every call. */
export const OUTDOOR_F = 90;
export const RETURN_F = 78;
/** [T] With the compressor off both sides settle near the outdoor temperature, a little under it: about 244 psig on a 90 F day. */
const equalizedF = (s: { readonly outdoorF: number }) => s.outdoorF - 8;
/** [T] Pressure switches: the low opens at 50 psig and closes at 95; the high opens at 610 and closes at 420. */
export const LPS_OPENS = 50;
export const LPS_CLOSES = 95;
export const HPS_OPENS = 610;
export const HPS_CLOSES = 420;
/** [T] The compressor needs this much of its HERM capacitance, and this much voltage, to start against its load. */
const START_UF = 34;
const START_VOLTS = 200;
const FAN_START_UF = 3.5;

export type AcState = {
  readonly time: number;
  readonly outdoorF: number;
  readonly returnF: number;
  /** The breaker's latch: tripped until the handle goes off and back on. */
  readonly tripped: boolean;
  readonly breakerHandle: boolean;
  readonly lowFuse: boolean;
  readonly contactClosed: boolean;
  readonly compRunning: boolean;
  /** Seconds the compressor has been powered without turning. */
  readonly compStalled: number;
  /** 0 cool, 1 the internal overload opens. */
  readonly compHeat: number;
  readonly overloadOpen: boolean;
  readonly fanRunning: boolean;
  readonly fanSpeed: number;
  readonly fanHeat: number;
  readonly fanProtectorOpen: boolean;
  readonly blowerRunning: boolean;
  readonly lpsOpen: boolean;
  readonly hpsOpen: boolean;
  /** Saturated evaporating and condensing temperatures, F. */
  readonly te: number;
  readonly tc: number;
  readonly superheat: number;
  readonly subcooling: number;
  /** 0 a dry coil, 1 a solid block of ice. */
  readonly ice: number;
  readonly supplyAir: number;
  /** How long the call has had a cooling coil to work with: the split takes a few minutes to show. */
  readonly coolTime: number;
  readonly circuit: AcCircuitState;
};

const approach = (now: number, target: number, tau: number, dt: number) => now + (target - now) * (1 - Math.exp(-dt / tau));
const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x));

/** The circuit as it stands, from the state, the parts and the controls. */
export function circuitOf(s: Omit<AcState, "circuit">, parts: AcParts, controls: AcControls): AcCircuitState {
  return {
    breaker: controls.breaker && !s.tripped,
    disconnect: controls.disconnect,
    fuse1: !parts.fuseBlown,
    fuse2: true,
    contactClosed: s.contactClosed,
    contactOhms: parts.contactOhms,
    coilOpen: parts.coilOpen,
    overloadClosed: !s.overloadOpen,
    startWindingOpen: parts.startWindingOpen,
    compGrounded: parts.compGrounded,
    compMotion: s.compRunning ? "running" : "stopped",
    compLoad: compLoad(s, parts),
    hermUf: parts.hermUf,
    fanUf: parts.fanUf,
    fanMotion: s.fanRunning ? "running" : "stopped",
    fanWindingOpen: parts.fanWindingOpen || s.fanProtectorOpen,
    lowFuse: s.lowFuse,
    statY: controls.callCool && !parts.statYFailed,
    statG: controls.callCool,
    floatClosed: !parts.floatTripped,
    lpsClosed: !parts.lpsFailedOpen && !s.lpsOpen,
    hpsClosed: !parts.hpsFailedOpen && !s.hpsOpen,
    yGrounded: parts.yGrounded,
    blowerRelay: s.blowerRunning || (controls.callCool && s.lowFuse),
    blowerOpen: parts.blowerDead,
    openWires: [...parts.openWires, ...controls.lifted],
  };
}

/** The running compressor's load: more amps as head pressure climbs, fewer when it has little to pump. */
function compLoad(s: { readonly te: number; readonly tc: number; readonly compRunning: boolean }, parts: AcParts): number {
  if (!s.compRunning) return 1;
  const feed = Math.min(parts.meterFlow, parts.drierFlow, chargeFeed(parts.charge));
  return clamp((0.75 + 0.25 * feed) * (1 + 0.02 * (s.tc - 114)) * (1 + 0.004 * (s.te - 40)), 0.55, 1.7);
}

/** How well the charge keeps the TXV fed: full until the condenser can no longer hold a column of liquid. */
const chargeFeed = (q: number) => (q >= 0.88 ? 1 : clamp(1 - (0.88 - q) * 2.2, 0.25, 1));

/** Where the refrigerant side heads, with the compressor running. */
function refrigerantTargets(s: AcState, parts: AcParts) {
  const air = s.blowerRunning ? parts.filterOpen ** 0.7 * (1 - 0.6 * s.ice) : 0.08 * (1 - 0.6 * s.ice);
  const feed = Math.min(parts.meterFlow, parts.drierFlow, chargeFeed(parts.charge));
  const restricted = Math.min(parts.meterFlow, parts.drierFlow);
  // A warmer house loads the coil more and lifts the evaporating temperature; a cooler one lowers it.
  let te = 40 + 0.45 * (s.returnF - RETURN_F) - 24 * (1 - air) - 30 * (1 - feed) + (parts.txvOverfeed ? 3 : 0);
  te = clamp(te, -10, 55);
  const load = clamp(air, 0.2, 1) * feed;
  const rejection = Math.max(0.1, s.fanSpeed * parts.condenserClean);
  const tc = s.outdoorF + (24 * (0.55 + 0.45 * load)) / rejection + (parts.charge > 1.05 ? 40 * (parts.charge - 1.05) : 0);
  let sc = parts.charge < 1 ? Math.max(0, 10 - 45 * (1 - parts.charge)) : 10 + 50 * (parts.charge - 1);
  if (restricted < 1) sc += 14 * (1 - restricted);
  let sh: number;
  if (parts.txvOverfeed) sh = 1.5;
  else if (air < 0.3) sh = 3;
  else sh = 11 + 38 * (1 - feed) - 2 * (1 - air);
  const split = s.blowerRunning ? clamp((19 * feed * (1 - 0.5 * s.ice)) / (0.55 + 0.45 * air), 2, 34) : 0;
  return { te, tc, sc, sh, split, air };
}

export function startAc(parts: AcParts, controls: AcControls = AC_CONTROLS): AcState {
  const outdoorF = controls.outdoorF ?? OUTDOOR_F;
  const returnF = controls.returnF ?? RETURN_F;
  const base: Omit<AcState, "circuit"> = {
    time: 0, outdoorF, returnF, tripped: parts.breakerTripped, breakerHandle: controls.breaker, lowFuse: !parts.lowFuseBlown && !parts.yGrounded,
    contactClosed: parts.contactWelded, compRunning: false, compStalled: 0, compHeat: parts.compHot ? 4 : 0, overloadOpen: parts.compHot,
    fanRunning: false, fanSpeed: 0, fanHeat: 0, fanProtectorOpen: false, blowerRunning: false, lpsOpen: false, hpsOpen: false,
    te: outdoorF - 8, tc: outdoorF - 8, superheat: 8, subcooling: 0, ice: 0, supplyAir: returnF, coolTime: 0,
  };
  return { ...base, circuit: circuitOf(base, parts, controls) };
}

/** One step of dt seconds (the bench steps a tenth of a second at a time). */
export function stepAc(prev: AcState, parts: AcParts, controls: AcControls, dt: number): AcState {
  let s: Omit<AcState, "circuit"> = { ...prev, time: prev.time + dt };
  // The breaker: off-and-on resets a trip.
  if (!controls.breaker && s.tripped) s = { ...s, tripped: false };
  s = { ...s, breakerHandle: controls.breaker };

  let circuit = circuitOf(s, parts, controls);
  let amps = acCurrents(circuit);
  // A short on Y (or anywhere on 24 V) blows the 3 A fuse at once; a grounded compressor trips the breaker.
  if (s.lowFuse && (amps.lowFuse ?? 0) > 3) s = { ...s, lowFuse: false };
  if (!s.tripped && (amps.groundFault ?? 0) > 15) s = { ...s, tripped: true };

  // The contactor pulls in on about 18 V or more; welded contacts stay closed no matter what.
  circuit = circuitOf(s, parts, controls);
  const coilVolts = parts.coilOpen ? 0 : readAcVolts(circuit, "CC1", "CC2");
  s = { ...s, contactClosed: parts.contactWelded || coilVolts > 18 };
  circuit = circuitOf(s, parts, controls);

  amps = acCurrents(circuit);
  // The compressor: power across C and R, through its overload.
  const compVolts = readAcVolts(circuit, "COMPC", "COMPR");
  const compFed = compVolts > 150 && !s.overloadOpen;
  let compRunning = s.compRunning;
  let compStalled = s.compStalled;
  if (!compFed) {
    compRunning = false;
    compStalled = 0;
  } else if (compRunning && compVolts < 150) {
    compRunning = false;
  } else if (!compRunning) {
    const canStart = !parts.compLocked && !parts.startWindingOpen && parts.hermUf >= START_UF && compVolts >= START_VOLTS;
    compStalled += dt;
    if (canStart && compStalled > 0.3) {
      compRunning = true;
      compStalled = 0;
    }
  }
  // The internal overload: heats with the current it carries while stalled (locked-rotor amps trip it in about
  // 12 seconds, a stall at lower voltage takes longer), slowly when running loaded, and cools when off.
  let compHeat = s.compHeat;
  const stallAmps = compRunning || s.overloadOpen ? 0 : (amps.compRun ?? 0);
  if (stallAmps > 3) compHeat += (dt / 12) * Math.min(1.5, (stallAmps / 75) ** 2) + dt / 400;
  else if (compRunning) compHeat = approach(compHeat, 0.25 + 0.5 * Math.max(0, compLoad({ ...s, compRunning }, parts) - 1), 300, dt);
  else compHeat = Math.max(0, compHeat - dt / (parts.compHot ? 1200 : 240));
  let overloadOpen = s.overloadOpen;
  if (!overloadOpen && compHeat >= 1) {
    overloadOpen = true;
    compRunning = false;
    compStalled = 0;
  } else if (overloadOpen && compHeat < 0.35) overloadOpen = false;

  // The condenser fan: power across its common and run leads.
  const fanVolts = readAcVolts(circuit, "FANCOM", "FANRUN");
  const fanFed = fanVolts > 150 && !s.fanProtectorOpen && !parts.fanWindingOpen;
  const fanCanTurn = fanFed && !parts.fanSeized && parts.fanUf >= FAN_START_UF;
  const fanSpeed = approach(s.fanSpeed, fanCanTurn ? 1 : 0, fanCanTurn ? 1.5 : 4, dt);
  const fanRunning = fanCanTurn && fanSpeed > 0.3;
  let fanHeat = s.fanHeat;
  if (fanFed && !fanCanTurn) fanHeat += dt / 90;
  else fanHeat = Math.max(0, fanHeat - dt / 300);
  let fanProtectorOpen = s.fanProtectorOpen;
  if (!fanProtectorOpen && fanHeat >= 1) fanProtectorOpen = true;
  else if (fanProtectorOpen && fanHeat < 0.3) fanProtectorOpen = false;

  // The indoor blower runs whenever G reaches the furnace board (and its motor is good).
  const gVolts = readAcVolts(circuit, "FG", "EARTH");
  const blowerRunning = gVolts > 18 && !parts.blowerDead;

  s = { ...s, compRunning, compStalled, compHeat, overloadOpen, fanSpeed, fanRunning, fanHeat, fanProtectorOpen, blowerRunning };

  // The refrigerant side.
  let { te, tc, superheat, subcooling, ice, supplyAir, coolTime } = s;
  if (compRunning) {
    const t = refrigerantTargets({ ...s, circuit } as AcState, parts);
    te = approach(te, t.te, 30, dt);
    tc = approach(tc, t.tc, 45, dt);
    superheat = approach(superheat, t.sh, 30, dt);
    subcooling = approach(subcooling, t.sc, 40, dt);
    coolTime += dt;
    ice = te < 29 ? Math.min(1, ice + (dt * (29 - te)) / 2400) : Math.max(0, ice - dt / 1800);
    supplyAir = approach(supplyAir, s.returnF - t.split, 60, dt);
  } else {
    te = approach(te, equalizedF(s), 50, dt);
    tc = approach(tc, equalizedF(s), 50, dt);
    superheat = approach(superheat, s.outdoorF - te, 120, dt);
    subcooling = approach(subcooling, 0, 60, dt);
    coolTime = 0;
    ice = Math.max(0, ice - dt / 1800);
    supplyAir = approach(supplyAir, s.returnF - (s.blowerRunning ? 0 : 2), 90, dt);
  }

  // The pressure switches, with their reset bands.
  const suction = suctionPsigAt(te);
  const liquid = liquidPsigAt(tc);
  const lpsOpen = s.lpsOpen ? suction < LPS_CLOSES : suction < LPS_OPENS && compRunning;
  const hpsOpen = s.hpsOpen ? liquid > HPS_CLOSES : liquid > HPS_OPENS;

  const next = { ...s, te, tc, superheat, subcooling, ice, supplyAir, coolTime, lpsOpen, hpsOpen };
  return { ...next, circuit: circuitOf(next, parts, controls) };
}

// ------------------------------------------------------------------ what a technician can read off it
export type AcGauge = "suction" | "liquid";
export type AcProbe = "suctionLine" | "liquidLine" | "drierOut" | "returnAir" | "supplyAir" | "outdoorAir";

export function readGauge(s: AcState, g: AcGauge): number {
  return g === "suction" ? suctionPsigAt(s.te) : liquidPsigAt(s.tc);
}

export function readProbe(s: AcState, parts: AcParts, p: AcProbe): number {
  switch (p) {
    case "suctionLine":
      return s.te + s.superheat;
    case "liquidLine":
      return s.tc - s.subcooling;
    case "drierOut":
      return s.compRunning && parts.drierFlow < 1 ? s.tc - s.subcooling - 30 * (1 - parts.drierFlow) : s.tc - s.subcooling - (s.compRunning ? 0.5 : 0);
    case "returnAir":
      return s.returnF;
    case "supplyAir":
      return s.supplyAir;
    case "outdoorAir":
      return s.outdoorF;
  }
}

/** Superheat and subcooling the way a tech works them out: line temperature against the gauge's saturation temperature. */
export const superheatFrom = (s: AcState) => readProbe(s, GOOD_AC, "suctionLine") - dewAt(readGauge(s, "suction"));
export const subcoolingFrom = (s: AcState, parts: AcParts) => bubbleAt(readGauge(s, "liquid")) - readProbe(s, parts, "liquidLine");
