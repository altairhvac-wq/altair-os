/**
 * The training ductless mini split (a 12,000 BTU single-zone heat pump, R-410A, Mitsubishi MSZ-FH / MUZ-FH style),
 * second by second: the boards and their codes, the inverter compressor and fans, the LEV, the thermistors and the
 * refrigerant side.
 *
 * Unlike the furnace, the AC and the heat pump, most of this unit is driven by electronics: the compressor and the
 * outdoor fan run on three-phase from the inverter, the indoor fan is a DC motor, the boards talk on S2-S3. So the
 * electrical side is not one passive network: each terminal carries an AC part (a phasor, what an AC meter reads
 * between two terminals) and a DC part (what a DC meter reads), set by the boards' logic; the ohmmeter reads the
 * parts themselves with the power off (circuit.ts).
 *
 * ============ WHERE THE NUMBERS COME FROM ============
 * [M] the Mitsubishi MSZ-FH (OBH683E) / MUZ-FH (OBH584A) service manuals in the research folder: bus 260-370 VDC,
 *     serial signal 10-20 VDC between S2 and S3, compressor U-V-W 1.60-2.17 ohms, fan 29-40 ohms, reversing valve
 *     coil 0.97-1.38 k, LEV coil 37-54 ohms per phase from its red common, the lamp and LED codes, the 6-minute serial
 *     error, three start failures in a minute, the discharge protection at 241 F (restart at 212 F).
 * [T] typical for this size of unit, chosen for the training unit.
 *
 * Pure module.
 */
import { bubbleAt, dewAt, liquidPsigAt, suctionPsigAt } from "@/shared/lib/hvac-lab/ac/unit";

export { bubbleAt, dewAt, liquidPsigAt, suctionPsigAt };

// ------------------------------------------------------------------ the parts
export type MsWireId = "feed1" | "feed2" | "whip1" | "whip2" | "s1" | "s2" | "s3";

export type MsParts = {
  readonly openWires: readonly MsWireId[];
  readonly breakerTripped: boolean;
  /** The disconnect's pull-out was found out and set aside. */
  readonly disconnectOff: boolean;
  /** S2 and S3 landed swapped at the indoor head (an install mistake). */
  readonly s23Swapped: boolean;
  readonly indoorFuseBlown: boolean;
  readonly indoorBoardDead: boolean;
  /** The inverter board: no DC bus (rectifier / power module), its input fuse, or it won't talk. */
  readonly inverterNoBus: boolean;
  readonly inverterFuseBlown: boolean;
  readonly inverterNoComm: boolean;
  /** Thermistors: "ok", "open" or "short"; the defrost one can also read warm (out of calibration). */
  readonly roomTherm: ThermFault;
  readonly coilTherm: ThermFault;
  readonly ambientTherm: ThermFault;
  readonly dischargeTherm: ThermFault;
  readonly defrostReadsWarm: boolean;
  readonly indoorFanDead: boolean;
  readonly outdoorFanSeized: boolean;
  readonly compWindingOpen: boolean;
  readonly compLocked: boolean;
  readonly louverDead: boolean;
  /** The service valves were never opened after the install. */
  readonly valvesClosed: boolean;
  /** 1 the factory charge. */
  readonly charge: number;
  readonly levCoilOpen: boolean;
  readonly levStuckClosed: boolean;
  readonly rvCoilOpen: boolean;
  readonly rvStuck: boolean;
  /** 1 clean filters, lower when loaded. */
  readonly filterOpen: number;
  /** 1 a clean outdoor coil. */
  readonly outdoorCoilOpen: number;
  readonly drainClogged: boolean;
  /** Ice already on the outdoor coil when the tech arrives (it has run iced all night); 0 to 1. Power doesn't melt it. */
  readonly iceAtStart: number;
  /** The remote is left on Dry or Fan (nothing is broken). */
  readonly remoteMode: "auto" | "dry" | "fan";
};
export type ThermFault = "ok" | "open" | "short";

export const GOOD_MS: MsParts = {
  openWires: [], breakerTripped: false, disconnectOff: false, s23Swapped: false, indoorFuseBlown: false, indoorBoardDead: false, inverterNoBus: false, inverterFuseBlown: false,
  inverterNoComm: false, roomTherm: "ok", coilTherm: "ok", ambientTherm: "ok", dischargeTherm: "ok", defrostReadsWarm: false, indoorFanDead: false,
  outdoorFanSeized: false, compWindingOpen: false, compLocked: false, louverDead: false, valvesClosed: false, charge: 1, levCoilOpen: false,
  levStuckClosed: false, rvCoilOpen: false, rvStuck: false, filterOpen: 1, outdoorCoilOpen: 1, drainClogged: false, iceAtStart: 0, remoteMode: "auto",
};

/** What the technician controls, and the day. */
export type MsControls = {
  readonly breaker: boolean;
  readonly disconnect: boolean;
  /** The remote: on, and in cooling or heating. */
  readonly remoteOn: boolean;
  readonly mode: "cool" | "heat";
  /** The manual's test: a jumper across the outdoor terminal block's S2 and S3. */
  readonly bridgeS2S3: boolean;
  readonly lifted: readonly MsWireId[];
  readonly outdoorF?: number;
  readonly roomF?: number;
};

export const MS_CONTROLS: MsControls = { breaker: true, disconnect: true, remoteOn: true, mode: "cool", bridgeS2S3: false, lifted: [] };
export const OUTDOOR_F = 90;
export const ROOM_F = 78;

/** [M] Codes. The indoor lamp: blinks in groups after a 2.5 s pause; "fast" is the serial error's steady 0.5 s blinking. */
export type LampCode = 0 | "fast" | 2 | 3 | 4 | 5 | 6;
/** The inverter board's LED: lit (normal), off (no control power), or N flashes after every 2.5 s off. "bridge" is the S2-S3 test's quick blink. */
export type LedCode = "lit" | "off" | "bridge" | 1 | 2 | 3 | 6 | 11 | 16 | 17;

export type MsState = {
  readonly time: number;
  readonly outdoorF: number;
  readonly roomF: number;
  readonly tripped: boolean;
  /** Seconds since the indoor board last heard the outdoor board (or since power came up). */
  readonly silence: number;
  readonly serialError: boolean;
  readonly lamp: LampCode;
  readonly led: LedCode;
  /** A stop the boards latch until power is cycled (codes that stop the unit). */
  readonly latched: boolean;
  /** Seconds before the compressor may start (the 3-minute restart guard, shorter at power-up). */
  readonly guard: number;
  readonly startFailures: number;
  readonly failWindow: number;
  readonly compFreq: number;
  readonly compRunning: boolean;
  readonly compTrying: number;
  readonly fanRpm: number;
  readonly indoorFanRpm: number;
  /** The reversing valve: 0 cooling, 1 heating (energized in heat on this unit). */
  readonly valve: number;
  /** LEV opening, 0 to 480 pulses [M]. */
  readonly lev: number;
  readonly te: number;
  readonly tc: number;
  readonly superheat: number;
  readonly subcooling: number;
  readonly dischargeF: number;
  readonly supplyAir: number;
  /** Ice on the outdoor coil in heat (0 to 1), and whether it is defrosting. */
  readonly frost: number;
  readonly defrosting: boolean;
  readonly defrostTime: number;
  readonly runTimer: number;
  /** The DC bus, which decays after power is removed (the smoothing capacitor's residual voltage [M]). */
  readonly bus: number;
  /** Water standing in the head's drain pan, 0 to 1 (1 drips out the front). */
  readonly water: number;
  /** The current-limit / high-pressure frequency drops, shown on the LED while it runs. */
  readonly limiting: 0 | 1 | 3;
  /** The controls this moment was run under (the meter needs them: what's switched, lifted or jumpered). */
  readonly ctl: MsControls;
  /** And the parts it was run with (what anyone can see depends on what's powered). */
  readonly parts: MsParts;
};

const approach = (now: number, target: number, tau: number, dt: number) => now + (target - now) * (1 - Math.exp(-dt / tau));
const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x));

/** [T] NTC thermistors: room, indoor coil, ambient, defrost and outdoor coil 10 k at 77 F (B 3950); discharge 200 k (B 4000). */
export function thermistorOhms(f: number, kind: "small" | "discharge"): number {
  const t = (f - 32) / 1.8 + 273.15;
  const [r25, b] = kind === "discharge" ? [200_000, 4000] : [10_000, 3950];
  return r25 * Math.exp(b * (1 / t - 1 / 298.15));
}
export const thermOhms = (fault: ThermFault, f: number, kind: "small" | "discharge" = "small") => (fault === "open" ? Infinity : fault === "short" ? 0.2 : thermistorOhms(f, kind));

/** Power and the boards, from the controls and parts (no history needed). */
export function powerOf(s: { readonly tripped: boolean }, parts: MsParts, c: MsControls) {
  const live = (w: MsWireId) => !parts.openWires.includes(w) && !c.lifted.includes(w);
  const panel = c.breaker && !s.tripped;
  const atDisconnect = panel && live("feed1") && live("feed2");
  const outdoor = atDisconnect && c.disconnect && !parts.disconnectOff && live("whip1") && live("whip2");
  const inverterIn = outdoor && !parts.inverterFuseBlown;
  // S1 and S2 carry 230 V to the head; its fuse, then its board.
  const indoorIn = outdoor && live("s1") && live("s2");
  const indoor = indoorIn && !parts.indoorFuseBlown;
  const indoorBoard = indoor && !parts.indoorBoardDead;
  const outdoorBoard = inverterIn;
  // The serial loop: S2 and S3 between the boards. Swapped S2/S3 or a broken S2/S3 kills it.
  const loop = live("s2") && live("s3") && !parts.s23Swapped;
  const talking = indoorBoard && outdoorBoard && !parts.inverterNoComm && loop && !c.bridgeS2S3;
  return { panel, atDisconnect, outdoor, inverterIn, indoorIn, indoor, indoorBoard, outdoorBoard, loop, talking };
}

export function startMs(parts: MsParts, c: MsControls = MS_CONTROLS): MsState {
  const outdoorF = c.outdoorF ?? OUTDOOR_F;
  const roomF = c.roomF ?? ROOM_F;
  return {
    time: 0, outdoorF, roomF, tripped: parts.breakerTripped, silence: 0, serialError: false, lamp: 0, led: "lit", latched: false, guard: 30,
    startFailures: 0, failWindow: 0, compFreq: 0, compRunning: false, compTrying: 0, fanRpm: 0, indoorFanRpm: 0, valve: 0, lev: 100,
    te: outdoorF - 4, tc: outdoorF - 4, superheat: 3, subcooling: 0, dischargeF: outdoorF, supplyAir: roomF, frost: parts.iceAtStart, defrosting: false,
    defrostTime: 0, runTimer: 0, bus: 0, water: parts.drainClogged ? 0.7 : 0, limiting: 0, ctl: c, parts,
  };
}

/** The refrigerant side's targets with the compressor at `freq` Hz. */
function targets(s: MsState, parts: MsParts, c: MsControls, freq: number) {
  const heat = s.valve > 0.5 && !s.defrosting;
  const load = clamp(freq / 70, 0.2, 1.4);
  const indoorAir = s.indoorFanRpm > 200 ? parts.filterOpen ** 0.7 : 0.08;
  const outdoorAir = Math.max(0.06, (s.fanRpm / 800) * parts.outdoorCoilOpen * (1 - 0.7 * s.frost));
  const short = parts.charge < 1 ? clamp(1 - (1 - parts.charge) * 2.4, 0.15, 1) : 1;
  // The LEV keeps superheat near 8 F if it can; stuck closed or a low charge starves the evaporator.
  const feed = parts.levStuckClosed || parts.levCoilOpen ? 0.25 : short;
  const valves = parts.valvesClosed ? 0.02 : 1;
  const flow = feed * valves;
  if (!heat) {
    let te = 46 + 0.45 * (s.roomF - 78) - 9 * (load - 0.5) - 24 * (1 - indoorAir) - 32 * (1 - flow);
    te = clamp(te, -30, 60);
    const tc = clamp(s.outdoorF + (14 + 12 * load) / outdoorAir ** 0.85 + (parts.charge > 1.05 ? 40 * (parts.charge - 1.05) : 0) - 8 * (1 - short), te + 5, 175);
    const sh = flow < 0.5 ? 35 : parts.charge < 0.95 ? 8 + 36 * (1 - short) : parts.charge > 1.05 ? 2 : indoorAir < 0.3 ? 3 : 8;
    const sc = parts.charge < 1 ? Math.max(0, 9 - 40 * (1 - parts.charge)) : 9 + 55 * (parts.charge - 1);
    const split = s.indoorFanRpm > 200 ? clamp(20 * load * flow * (0.5 + 0.5 * indoorAir) / Math.max(0.5, indoorAir), 0, 30) : 0;
    return { te, tc, sh, sc, supply: s.roomF - split, heat };
  }
  let te = s.outdoorF - 10 - 8 * (load - 0.5) - 20 * (1 - outdoorAir) - 28 * (1 - flow);
  te = clamp(te, -30, s.outdoorF - 2);
  const tc = clamp(s.roomF + (24 + 10 * load) / indoorAir ** 0.85 - 8 * (1 - short), s.roomF + 4, 175);
  const sh = flow < 0.5 ? 30 : parts.charge < 0.95 ? 8 + 30 * (1 - short) : 8;
  const sc = parts.charge < 1 ? Math.max(0, 8 - 40 * (1 - parts.charge)) : 8 + 55 * (parts.charge - 1);
  const rise = s.indoorFanRpm > 200 ? clamp(0.75 * (tc - s.roomF) * (0.5 + 0.5 * clamp(indoorAir, 0, 1)), 0, 60) : 0;
  return { te, tc, sh, sc, supply: s.roomF + rise, heat };
}

/** One step of dt seconds. */
export function stepMs(prev: MsState, parts: MsParts, c: MsControls, dt: number): MsState {
  let s: MsState = { ...prev, time: prev.time + dt, ctl: c, parts };
  if (!c.breaker && s.tripped) s = { ...s, tripped: false };
  const p = powerOf(s, parts, c);

  // The DC bus charges with power and bleeds down slowly without it.
  const busTarget = p.inverterIn && !parts.inverterNoBus ? 332 : 0;
  const bus = approach(s.bus, busTarget, busTarget > s.bus ? 0.5 : 40, dt);

  // Losing power clears the boards (a power cycle is the reset).
  if (!p.indoorBoard && !p.outdoorBoard) {
    return {
      ...s, bus, silence: 0, serialError: false, lamp: 0, led: p.outdoorBoard ? "lit" : "off", latched: false, guard: 30, startFailures: 0,
      failWindow: 0, compFreq: 0, compRunning: false, compTrying: 0, fanRpm: approach(s.fanRpm, 0, 3, dt), indoorFanRpm: approach(s.indoorFanRpm, 0, 2, dt),
      te: approach(s.te, s.outdoorF - 4, 60, dt), tc: approach(s.tc, s.outdoorF - 4, 60, dt), superheat: approach(s.superheat, 3, 60, dt),
      subcooling: approach(s.subcooling, 0, 60, dt), dischargeF: approach(s.dischargeF, s.outdoorF, 300, dt), supplyAir: approach(s.supplyAir, s.roomF, 60, dt),
      defrosting: false, defrostTime: 0, limiting: 0,
    };
  }

  // Serial communication: the indoor board declares an error after 6 minutes of silence [M].
  const silence = p.talking ? 0 : s.silence + dt;
  const serialError = p.indoorBoard && silence >= 360;

  // What the boards see on their thermistors (an open or shorted one is a fault, read as a code).
  const outdoorThermBad = parts.ambientTherm !== "ok" || parts.dischargeTherm !== "ok";
  const indoorThermBad = parts.roomTherm !== "ok" || parts.coilTherm !== "ok";

  // Does the remote ask for the compressor?
  const asked = c.remoteOn && parts.remoteMode === "auto";
  const fanAsked = c.remoteOn;
  const heatMode = c.mode === "heat";

  // The compressor: start attempts, failures, protections.
  let { guard, startFailures, failWindow, compFreq, compRunning, compTrying, latched, limiting } = s;
  guard = Math.max(0, guard - dt);
  failWindow = Math.max(0, failWindow - dt);
  if (failWindow === 0 && !latched) startFailures = 0;
  const canRun = p.talking && p.outdoorBoard && !parts.inverterNoBus && bus > 250 && asked && !latched && !indoorThermBad && !outdoorThermBad && !parts.indoorFanDead;
  let stopReason: LedCode | null = null;
  if (!canRun) {
    compRunning = false;
    compTrying = 0;
    compFreq = approach(compFreq, 0, 2, dt);
  } else if (!compRunning && guard === 0) {
    compTrying += dt;
    const turns = !parts.compLocked && !parts.compWindingOpen;
    if (compTrying > 2) {
      if (turns) {
        compRunning = true;
        compTrying = 0;
      } else {
        // Overcurrent on start: count it, wait, try again (three in a minute latch the stop [M]).
        startFailures += 1;
        failWindow = 60;
        compTrying = 0;
        guard = 15;
        if (startFailures >= 3) latched = true;
      }
    }
  }
  // Frequency: the inverter ramps toward what the room needs, held down by its protections.
  let target = 0;
  if (compRunning) {
    const gap = heatMode ? Math.max(0, 72 - s.roomF) : Math.max(0, s.roomF - 72);
    target = clamp(35 + gap * 6, 25, 90);
  }
  limiting = 0;
  const amps = compRunning ? (compFreq / 70) * 4.2 * (1 + Math.max(0, (s.tc - 115) / 60)) * (parts.filterOpen < 0.5 ? 1.15 : 1) : 0;
  if (compRunning && amps > 4.8) {
    target = Math.min(target, compFreq - 2);
    limiting = 1;
  }
  if (compRunning && s.tc > 140) {
    target = Math.min(target, compFreq - 3);
    limiting = 3;
  }
  // The inverter never runs the compressor below its minimum; still too hot there, it stops on high pressure.
  if (compRunning && limiting) target = Math.max(target, 22);
  compFreq = compRunning ? clamp(approach(compFreq, target, 20, dt), 0, 100) : approach(compFreq, 0, 2, dt);

  // Fans: the indoor DC fan runs whenever the remote is on (it reports its speed back [M]); the outdoor fan with the compressor.
  const indoorFanOn = p.indoorBoard && fanAsked && !serialError && !parts.indoorFanDead && !indoorThermBad;
  const indoorFanRpm = approach(s.indoorFanRpm, indoorFanOn ? 1100 : 0, indoorFanOn ? 2 : 3, dt);
  const fanOn = compRunning && !s.defrosting;
  const fanRpm = approach(s.fanRpm, fanOn && !parts.outdoorFanSeized ? 800 : 0, 3, dt);

  // The reversing valve (energized in heat on this unit) shifts only with the compressor running.
  const rvPowered = p.outdoorBoard && heatMode && !s.defrosting && !parts.rvCoilOpen;
  const valve = parts.rvStuck ? 0 : compRunning ? approach(s.valve, rvPowered ? 1 : 0, 1, dt) : s.valve;

  // The LEV: about 528 pulses closing at power-up, then held for superheat [M]; a dead coil or a stuck pin doesn't move.
  const lev = parts.levCoilOpen || parts.levStuckClosed ? Math.min(s.lev, 40) : approach(s.lev, compRunning ? 220 : 100, 20, dt);

  s = { ...s, bus, silence, serialError, guard, startFailures, failWindow, compFreq, compRunning, compTrying, latched, indoorFanRpm, fanRpm, valve, lev, limiting };

  // The refrigerant side.
  let { te, tc, superheat, subcooling, dischargeF, supplyAir, frost, defrosting, defrostTime, runTimer } = s;
  if (compRunning) {
    const t = targets(s, parts, c, compFreq);
    te = approach(te, t.te, 25, dt);
    tc = approach(tc, t.tc, 35, dt);
    superheat = approach(superheat, t.sh, 30, dt);
    subcooling = approach(subcooling, t.sc, 40, dt);
    supplyAir = approach(supplyAir, t.supply, 40, dt);
    // Discharge temperature climbs with the lift and with superheat; a starved compressor runs hot.
    const dTarget = tc + 30 + 1.6 * superheat + (parts.valvesClosed ? 140 : 0);
    dischargeF = approach(dischargeF, dTarget, 60, dt);
    runTimer += dt;
  } else {
    te = approach(te, s.outdoorF - 4, 60, dt);
    tc = approach(tc, s.outdoorF - 4, 60, dt);
    superheat = approach(superheat, 3, 60, dt);
    subcooling = approach(subcooling, 0, 60, dt);
    dischargeF = approach(dischargeF, s.outdoorF + 10, 240, dt);
    supplyAir = approach(supplyAir, s.roomF, 40, dt);
    runTimer = 0;
  }
  if (compRunning && s.tc > 152) {
    compRunning = false;
    guard = 180;
    stopReason = 3;
  }
  // Discharge protection [M]: stop above 241 F, may restart below 212 F after the guard.
  let led: LedCode = !p.outdoorBoard ? "off" : c.bridgeS2S3 ? (parts.inverterNoComm ? "lit" : "bridge") : "lit";
  if (compRunning && dischargeF > 241) {
    compRunning = false;
    guard = 180;
    stopReason = 3;
  }
  // A closed service valve shows up on the compressor's current [M].
  if (compRunning && parts.valvesClosed && runTimer > 60) {
    compRunning = false;
    latched = true;
    stopReason = 11;
  }
  // Heat mode: frost and defrost by the defrost thermistor (out of calibration, it never sees cold enough).
  const heatNow = s.valve > 0.5;
  if (compRunning && heatNow && !defrosting && te < 28 && s.outdoorF < 45) frost = Math.min(1, frost + (dt * (28 - te)) / 18000);
  else if (defrosting) frost = Math.max(0, frost - dt / 200);
  const defrostSeen = parts.defrostReadsWarm ? te + 30 : te + 2;
  if (!defrosting && heatNow && compRunning && defrostSeen < 30 && runTimer > 2400) {
    defrosting = true;
    defrostTime = 0;
  } else if (defrosting) {
    defrostTime += dt;
    if (frost === 0 || defrostTime > 600) {
      defrosting = false;
      runTimer = 0;
    }
  }
  // The drain: water collects in cooling; a clogged drain brims and drips out the front.
  const water = parts.drainClogged ? Math.min(1, s.water + (compRunning && !heatNow ? dt / 600 : 0)) : Math.max(0, s.water - dt / 60);

  // The codes. Indoor lamp first match; the outdoor LED per its table [M].
  let lamp: LampCode = 0;
  if (p.indoor && parts.indoorBoardDead) lamp = 4;
  else if (!p.indoorBoard) lamp = 0;
  else if (serialError) lamp = "fast";
  else if (indoorThermBad && fanAsked) lamp = 2;
  else if (parts.indoorFanDead && fanAsked) lamp = 3;
  else if (latched && startFailures >= 3) lamp = 5;
  else if (outdoorThermBad && asked) lamp = 6;
  if (p.outdoorBoard && !c.bridgeS2S3) {
    if (!p.talking && silence > 180) led = 6;
    else if (latched && startFailures >= 3) led = 1;
    else if (outdoorThermBad && asked && p.talking) led = 2;
    else if (latched && stopReason === 11) led = 11;
    else if (s.latched && parts.valvesClosed) led = 11;
    else if (stopReason === 3 || (guard > 0 && s.led === 3)) led = 3;
    else if (heatMode && compRunning && runTimer > 300 && (parts.rvCoilOpen || parts.rvStuck)) led = 16;
    else if (compRunning && runTimer > 300 && parts.charge < 0.8) led = 17;
    else if (limiting) led = limiting;
  }

  return {
    ...s, compRunning, guard, latched, te, tc, superheat, subcooling, dischargeF, supplyAir, frost, defrosting, defrostTime, runTimer, water, lamp, led,
  };
}

// ------------------------------------------------------------------ what a technician can read off it
/** Mini splits have one service port, on the larger (vapor) valve: low side in cooling, high side in heat. */
export type MsGauge = "service";
export type MsProbe = "vaporLine" | "liquidLine" | "returnAir" | "supplyAir" | "outdoorAir" | "discharge";

export function readGauge(s: MsState): number {
  const heat = s.valve > 0.5 && !s.defrosting;
  return heat ? liquidPsigAt(s.tc) + (s.compRunning ? 4 : 0) : suctionPsigAt(s.te);
}

export function readProbe(s: MsState, p: MsProbe): number {
  const heat = s.valve > 0.5 && !s.defrosting;
  switch (p) {
    case "vaporLine":
      return heat ? (s.compRunning ? s.tc + 40 : s.tc) : s.te + s.superheat;
    case "liquidLine":
      return s.tc - s.subcooling;
    case "returnAir":
      return s.roomF;
    case "supplyAir":
      return s.supplyAir;
    case "outdoorAir":
      return s.outdoorF;
    case "discharge":
      return s.dischargeF;
  }
}

/** The codes in words, as a tech reads them off the unit. */
export function lampWords(code: LampCode, lit: boolean): string {
  if (code === "fast") return "The left lamp blinks steadily, half a second on, half a second off.";
  if (code === 0) return lit ? "The operation lamp is lit steady." : "The operation lamp is off.";
  return `The left lamp blinks ${code} times, then pauses 2.5 seconds, over and over.`;
}
export function ledWords(code: LedCode): string {
  if (code === "lit") return "The LED on the inverter board is lit steady.";
  if (code === "off") return "The LED on the inverter board is off.";
  if (code === "bridge") return "The LED blinks quickly: 3.6 seconds off, 0.8 seconds on.";
  return `The LED flashes ${code === 1 ? "once" : `${code} times`}, then 2.5 seconds off, over and over.`;
}
