/**
 * The training heat pump, second by second: the thermostat, the air handler's board, the defrost board, the
 * reversing valve, both motors, the heat strips and the refrigerant side in heating, cooling and defrost.
 *
 * The refrigerant side is lumped, like the AC's (ac/unit.ts): saturated temperatures head toward targets set by the
 * coils' air, the charge and the metering, with the R-410A table generated from CoolProp. What changes in a heat pump
 * is which coil does what: in heat the OUTDOOR coil boils the refrigerant and the INDOOR coil condenses it.
 *
 * Pure module.
 */
import { bubbleAt, dewAt, liquidPsigAt, suctionPsigAt } from "@/shared/lib/hvac-lab/ac/unit";
import { type HpCircuitState, type HpWireId, hpCurrents, readHpVolts } from "@/shared/lib/hvac-lab/hp/circuit";

export { bubbleAt, dewAt, liquidPsigAt, suctionPsigAt };

// ------------------------------------------------------------------ the unit
/** The condition of every part. A healthy unit is `GOOD_HP`. */
export type HpParts = {
  readonly openWires: readonly HpWireId[];
  readonly breakerTripped: boolean;
  readonly ahBreakerTripped: boolean;
  readonly fuseBlown: boolean;
  /** The thermostat cable rubbed through on the cabinet: R to the chassis, which blows the 3 A fuse. */
  readonly rGrounded: boolean;
  /** The thermostat is set for B (valve energized in heat) on this O system. */
  readonly statSetB: boolean;
  /** Someone left the thermostat on emergency heat. */
  readonly statEmHeat: boolean;
  readonly coilOpen: boolean;
  readonly contactOhms: number;
  readonly hermUf: number;
  readonly fanUf: number;
  readonly capBulged: boolean;
  readonly compLocked: boolean;
  readonly fanSeized: boolean;
  readonly fanWindingOpen: boolean;
  readonly rvCoilOpen: boolean;
  /** The valve's slide is stuck in the cooling position. */
  readonly rvStuckCool: boolean;
  /** The slide won't seat: hot gas leaks straight to suction. */
  readonly rvLeaking: boolean;
  readonly sensorOpen: boolean;
  readonly sensorShorted: boolean;
  readonly boardRvFailed: boolean;
  readonly fanRelayStuckOpen: boolean;
  readonly element1Open: boolean;
  readonly limit1Open: boolean;
  readonly link2Open: boolean;
  readonly heat2RelayFailed: boolean;
  /** 1 the factory charge. */
  readonly charge: number;
  /** 1 the outdoor heating piston feeds normally; lower when restricted. */
  readonly pistonFlow: number;
  /** 1 a clean filter, lower when loaded. */
  readonly filterOpen: number;
  readonly blowerDead: boolean;
  /** 1 a clear outdoor coil, lower when buried in leaves or ice from a downspout. */
  readonly outdoorCoilOpen: number;
  /** How iced the outdoor coil already is when the tech walks up (it has been running all night). */
  readonly startFrost: number;
};

export const GOOD_HP: HpParts = {
  openWires: [], breakerTripped: false, ahBreakerTripped: false, fuseBlown: false, rGrounded: false, statSetB: false, statEmHeat: false,
  coilOpen: false, contactOhms: 0.015, hermUf: 45, fanUf: 5, capBulged: false, compLocked: false, fanSeized: false, fanWindingOpen: false,
  rvCoilOpen: false, rvStuckCool: false, rvLeaking: false, sensorOpen: false, sensorShorted: false, boardRvFailed: false, fanRelayStuckOpen: false,
  element1Open: false, limit1Open: false, link2Open: false, heat2RelayFailed: false, charge: 1, pistonFlow: 1, filterOpen: 1, blowerDead: false,
  outdoorCoilOpen: 1, startFrost: 0,
};

/** What the technician controls, and the day the call happens on. */
export type HpControls = {
  readonly breaker: boolean;
  readonly disconnect: boolean;
  /** The air handler's breaker. */
  readonly ahBreaker: boolean;
  /** The thermostat's mode and whether it is calling. */
  readonly mode: "heat" | "cool";
  readonly call: boolean;
  /** The tech can switch the thermostat to emergency heat to test the strips. */
  readonly emHeat: boolean;
  /** A jumper across the defrost board's TEST pins. */
  readonly testPins: boolean;
  readonly lifted: readonly HpWireId[];
  /** The day: outdoor air, the house, and the thermostat's set point, F. */
  readonly outdoorF?: number;
  readonly insideF?: number;
  readonly setF?: number;
};

export const HP_CONTROLS: HpControls = { breaker: true, disconnect: true, ahBreaker: true, mode: "heat", call: true, emHeat: false, testPins: false, lifted: [] };

/** [T] A typical winter call: 35 outside, the house at 69 with the thermostat on 70. */
export const OUTDOOR_F = 35;
export const INSIDE_F = 69;
export const SET_F = 70;
/** [T] Pressure switches. Heat pumps use a lower low-pressure cut-out than ACs: winter suction is low. */
export const LPS_OPENS = 25;
export const LPS_CLOSES = 50;
export const HPS_OPENS = 610;
export const HPS_CLOSES = 420;
/** [T] Defrost board: 30 minutes of run time with the coil sensor closed, 10 minutes at most per defrost. */
export const DEFROST_EVERY = 1800;
export const DEFROST_MAX = 600;
/** [T] The coil sensor closes below 32 F and opens above 65 F. */
export const SENSOR_CLOSES = 32;
export const SENSOR_OPENS = 65;
/** [T] Stage 2 strips follow stage 1 by 30 seconds (the board's sequencer). */
export const STAGE2_DELAY = 30;
/** [M] 5 kW per stage; [T] about 13 F per stage at 1,200 cfm. */
const STRIP_RISE = 13;
const START_UF = 34;
const START_VOLTS = 200;
const FAN_START_UF = 3.5;

export type HpState = {
  readonly time: number;
  readonly outdoorF: number;
  readonly insideF: number;
  readonly setF: number;
  readonly tripped: boolean;
  readonly ahTripped: boolean;
  readonly lowFuse: boolean;
  readonly contactClosed: boolean;
  readonly compRunning: boolean;
  readonly compStalled: number;
  readonly compHeat: number;
  readonly overloadOpen: boolean;
  readonly fanRunning: boolean;
  readonly fanSpeed: number;
  readonly fanHeat: number;
  readonly fanProtectorOpen: boolean;
  readonly blowerRunning: boolean;
  readonly lpsOpen: boolean;
  readonly hpsOpen: boolean;
  /** The reversing valve's slide: 0 heating, 1 cooling. */
  readonly valve: number;
  readonly defrosting: boolean;
  readonly defrostTime: number;
  /** Run time counted toward the next defrost. */
  readonly runTimer: number;
  /** The TEST jumper has already started its one forced defrost (the board wants it taken off before another). */
  readonly testUsed: boolean;
  readonly sensorClosed: boolean;
  /** The outdoor coil's temperature where the sensor is clipped on. */
  readonly coilTemp: number;
  /** 0 a clean outdoor coil, 1 solid with ice. */
  readonly frost: number;
  /** Seconds W2 has been on at the air handler (stage 2 follows). */
  readonly heatTime: number;
  readonly heat1On: boolean;
  readonly heat2On: boolean;
  /** 0 cool, 1 the heat kit's limits open on heat with no air. */
  readonly kitHeat: number;
  readonly kitLimitOpen: boolean;
  /** Saturated temperatures: te boils (outdoor coil in heat), tc condenses (indoor coil in heat). */
  readonly te: number;
  readonly tc: number;
  readonly superheat: number;
  readonly subcooling: number;
  readonly supplyAir: number;
  readonly runTime: number;
  readonly circuit: HpCircuitState;
};

const approach = (now: number, target: number, tau: number, dt: number) => now + (target - now) * (1 - Math.exp(-dt / tau));
const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x));

/** What the thermostat closes from R. */
export function thermostat(parts: HpParts, controls: HpControls, s: { readonly insideF: number; readonly setF: number }) {
  const em = parts.statEmHeat || controls.emHeat;
  if (!controls.call) return { y: false, o: false, g: false, w: false };
  if (em) return { y: false, o: false, g: true, w: true };
  // O is energized in cooling; a thermostat set for B energizes it in heating instead.
  const cooling = controls.mode === "cool";
  const o = parts.statSetB ? !cooling : cooling;
  // Aux heat when the house is 2 degrees or more behind.
  const w = !cooling && s.setF - s.insideF >= 2;
  return { y: true, o, g: true, w };
}

export function circuitOf(s: Omit<HpState, "circuit">, parts: HpParts, controls: HpControls): HpCircuitState {
  const stat = thermostat(parts, controls, s);
  const heat = s.heat1On;
  return {
    breaker: controls.breaker && !s.tripped,
    disconnect: controls.disconnect,
    fuse1: !parts.fuseBlown,
    fuse2: true,
    contactClosed: s.contactClosed,
    contactOhms: parts.contactOhms,
    coilOpen: parts.coilOpen,
    overloadClosed: !s.overloadOpen,
    startWindingOpen: false,
    compGrounded: false,
    compMotion: s.compRunning ? "running" : "stopped",
    compLoad: compLoad(s, parts),
    hermUf: parts.hermUf,
    fanUf: parts.fanUf,
    fanMotion: s.fanRunning ? "running" : "stopped",
    fanWindingOpen: parts.fanWindingOpen || s.fanProtectorOpen,
    ahBreaker: controls.ahBreaker && !s.ahTripped,
    lowFuse: s.lowFuse,
    statY: stat.y,
    statO: stat.o,
    statG: stat.g,
    statW: stat.w,
    lpsClosed: !s.lpsOpen,
    hpsClosed: !s.hpsOpen,
    rGrounded: parts.rGrounded,
    rvCoilOpen: parts.rvCoilOpen,
    boardRv: s.defrosting && !parts.boardRvFailed,
    boardW: s.defrosting,
    fanRelay: !s.defrosting && !parts.fanRelayStuckOpen,
    sensorClosed: s.sensorClosed,
    blowerRelay: s.blowerRunning || heat,
    blowerOpen: parts.blowerDead,
    heat1: heat,
    heat2: s.heat2On,
    limit1: !parts.limit1Open && !s.kitLimitOpen,
    limit2: !s.kitLimitOpen,
    link1: true,
    link2: !parts.link2Open,
    element1Open: parts.element1Open,
    element2Open: false,
    openWires: [...parts.openWires, ...controls.lifted],
  };
}

function compLoad(s: { readonly te: number; readonly tc: number; readonly compRunning: boolean; readonly valve: number }, parts: HpParts): number {
  if (!s.compRunning) return 1;
  // A leaking valve recirculates hot gas: the compressor does little work.
  const leak = parts.rvLeaking ? 0.62 : 1;
  return clamp((0.8 + 0.2 * Math.min(1, parts.charge)) * (1 + 0.018 * (s.tc - 104)) * (1 + 0.004 * (s.te - 22)) * leak, 0.5, 1.7);
}

/** Is the refrigerant going the cooling way (valve shifted), the way it should for defrost and cooling? */
export const coolingWay = (s: { readonly valve: number }) => s.valve > 0.5;

/** Where the refrigerant side heads, with the compressor running. */
function refrigerantTargets(s: Omit<HpState, "circuit">, parts: HpParts) {
  const indoorAir = s.blowerRunning ? parts.filterOpen ** 0.7 : 0.05;
  const charge = parts.charge;
  const short = charge < 1 ? clamp(1 - (1 - charge) * 2.6, 0.2, 1) : 1;
  if (!coolingWay(s)) {
    // Heating: the outdoor coil boils, the indoor coil condenses.
    const outdoorAir = Math.max(0.05, s.fanSpeed * parts.outdoorCoilOpen * (1 - 0.75 * s.frost));
    const feed = Math.min(parts.pistonFlow, short);
    let te = s.outdoorF - 13 - 22 * (1 - outdoorAir) - 26 * (1 - feed) + (charge > 1.05 ? 6 * (charge - 1) * 10 : 0);
    if (parts.rvLeaking) te += 18;
    te = clamp(te, -30, s.outdoorF - 2);
    const lift = 0.35 * (te - 22);
    let tc = s.insideF + (33 + lift) / indoorAir ** 0.85 + (charge > 1.05 ? 40 * (charge - 1.05) : 0) - 9 * (1 - short);
    if (parts.rvLeaking) tc -= 16;
    tc = clamp(tc, s.insideF + 4, 175);
    const sh = parts.pistonFlow < 1 || charge < 0.95 ? 10 + 32 * (1 - feed) : charge > 1.05 ? 2 : outdoorAir < 0.4 ? 3 : 10;
    const sc = charge < 1 ? Math.max(0, 9 - 40 * (1 - charge)) : charge > 1.05 ? 9 + 60 * (charge - 1) : 9;
    // The indoor coil's heat into the air (a rise of about 28 F at 35 outside, less as it gets colder).
    const rise = s.blowerRunning ? clamp((0.8 * (tc - s.insideF)) * (0.55 + 0.45 * clamp(indoorAir, 0, 1)), 0, 60) : 0;
    return { te, tc, sh, sc, supply: s.insideF + rise };
  }
  // The cooling way (cooling, or defrost): the indoor coil boils, the outdoor coil condenses.
  const outdoorAir = Math.max(0.05, s.fanSpeed * parts.outdoorCoilOpen);
  let te = 40 + 0.45 * (s.insideF - 78) - 24 * (1 - Math.min(1, indoorAir)) - 30 * (1 - short);
  if (parts.rvLeaking) te += 16;
  te = clamp(te, -10, 55);
  let tc = s.defrosting ? Math.max(s.coilTemp + 8, s.outdoorF + 10) : s.outdoorF + 24 / outdoorAir;
  if (parts.rvLeaking) tc -= 14;
  tc = clamp(tc, te + 4, 175);
  const sh = charge < 0.95 ? 11 + 38 * (1 - short) : 11;
  const sc = charge < 1 ? Math.max(0, 10 - 45 * (1 - charge)) : 10 + 50 * (charge - 1);
  const split = s.blowerRunning ? clamp(19 * short, 2, 30) : 0;
  return { te, tc, sh, sc, supply: s.insideF - split };
}

export function startHp(parts: HpParts, controls: HpControls = HP_CONTROLS): HpState {
  const outdoorF = controls.outdoorF ?? OUTDOOR_F;
  const insideF = controls.insideF ?? INSIDE_F;
  const setF = controls.setF ?? SET_F;
  const base: Omit<HpState, "circuit"> = {
    time: 0, outdoorF, insideF, setF, tripped: parts.breakerTripped, ahTripped: parts.ahBreakerTripped, lowFuse: !parts.rGrounded,
    contactClosed: false, compRunning: false, compStalled: 0, compHeat: 0, overloadOpen: false,
    fanRunning: false, fanSpeed: 0, fanHeat: 0, fanProtectorOpen: false, blowerRunning: false, lpsOpen: false, hpsOpen: false,
    valve: parts.rvStuckCool ? 1 : 0, defrosting: false, defrostTime: 0, runTimer: 0, testUsed: false,
    sensorClosed: parts.sensorShorted || (!parts.sensorOpen && outdoorF < SENSOR_CLOSES), coilTemp: outdoorF, frost: parts.startFrost,
    heatTime: 0, heat1On: false, heat2On: false, kitHeat: 0, kitLimitOpen: false,
    te: outdoorF - 3, tc: outdoorF - 3, superheat: 3, subcooling: 0, supplyAir: insideF, runTime: 0,
  };
  return { ...base, circuit: circuitOf(base, parts, controls) };
}

/** One step of dt seconds. */
export function stepHp(prev: HpState, parts: HpParts, controls: HpControls, dt: number): HpState {
  let s: Omit<HpState, "circuit"> = { ...prev, time: prev.time + dt };
  // Breakers: off and back on resets a trip.
  if (!controls.breaker && s.tripped) s = { ...s, tripped: false };
  if (!controls.ahBreaker && s.ahTripped) s = { ...s, ahTripped: false };

  let circuit = circuitOf(s, parts, controls);
  const amps = hpCurrents(circuit);
  if (s.lowFuse && (amps.lowFuse ?? 0) > 3) s = { ...s, lowFuse: false };
  circuit = circuitOf(s, parts, controls);

  // The contactor.
  const coilVolts = parts.coilOpen ? 0 : readHpVolts(circuit, "CC1", "CC2");
  s = { ...s, contactClosed: coilVolts > 18 };
  circuit = circuitOf(s, parts, controls);

  // The compressor (as the AC's: start, stall, internal overload).
  const runAmps = hpCurrents(circuit);
  const compVolts = readHpVolts(circuit, "COMPC", "COMPR");
  const compFed = compVolts > 150 && !s.overloadOpen;
  let { compRunning, compStalled, compHeat, overloadOpen } = s;
  if (!compFed) {
    compRunning = false;
    compStalled = 0;
  } else if (!compRunning) {
    const canStart = !parts.compLocked && parts.hermUf >= START_UF && compVolts >= START_VOLTS;
    compStalled += dt;
    if (canStart && compStalled > 0.3) {
      compRunning = true;
      compStalled = 0;
    }
  }
  const stallAmps = compRunning || overloadOpen ? 0 : (runAmps.compRun ?? 0);
  if (stallAmps > 3) compHeat += (dt / 12) * Math.min(1.5, (stallAmps / 75) ** 2) + dt / 400;
  else if (compRunning) compHeat = approach(compHeat, 0.25, 300, dt);
  else compHeat = Math.max(0, compHeat - dt / 240);
  if (!overloadOpen && compHeat >= 1) {
    overloadOpen = true;
    compRunning = false;
    compStalled = 0;
  } else if (overloadOpen && compHeat < 0.35) overloadOpen = false;

  // The outdoor fan, through the defrost board's relay.
  const fanVolts = readHpVolts(circuit, "FANCOM", "FANRUN");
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

  // The air handler's board: blower on G or heat; stage 1 strips on W2, stage 2 after its delay.
  const gVolts = readHpVolts(circuit, "AG", "AC");
  const wVolts = readHpVolts(circuit, "AW", "AC");
  const wOn = wVolts > 18;
  const heatTime = wOn ? s.heatTime + dt : 0;
  const heat1On = wOn;
  const heat2On = wOn && heatTime >= STAGE2_DELAY && !parts.heat2RelayFailed;
  const blowerRunning = (gVolts > 18 || wOn) && !parts.blowerDead && readHpVolts(circuit, "AL1", "AL2") > 150;
  // The strips' limits open when the strips heat with no air across them, and close again as they cool.
  const stripAmps = (runAmps.element1 ?? 0) + (runAmps.element2 ?? 0);
  let kitHeat = s.kitHeat;
  if (stripAmps > 5 && !blowerRunning) kitHeat += dt / 40;
  else kitHeat = Math.max(0, kitHeat - dt / (blowerRunning ? 30 : 180));
  let kitLimitOpen = s.kitLimitOpen;
  if (!kitLimitOpen && kitHeat >= 1) kitLimitOpen = true;
  else if (kitLimitOpen && kitHeat < 0.4) kitLimitOpen = false;

  // The reversing valve: it moves only while the compressor makes a pressure difference.
  const rvVolts = parts.rvCoilOpen ? 0 : readHpVolts(circuit, "RV1", "RV2");
  const valveTarget = parts.rvStuckCool ? 1 : rvVolts > 18 ? 1 : 0;
  const valve = compRunning ? approach(s.valve, valveTarget, 0.8, dt) : s.valve;

  s = { ...s, compRunning, compStalled, compHeat, overloadOpen, fanSpeed, fanRunning, fanHeat, fanProtectorOpen, blowerRunning, heatTime, heat1On, heat2On, kitHeat, kitLimitOpen, valve };

  // The refrigerant side.
  let { te, tc, superheat, subcooling, supplyAir, frost, coilTemp, runTime } = s;
  // Each stage heats the air by what its element actually draws (a burned wire or open link draws nothing).
  const stripRise = (STRIP_RISE * ((runAmps.element1 ?? 0) + (runAmps.element2 ?? 0))) / 20.8;
  if (compRunning) {
    const t = refrigerantTargets(s, parts);
    te = approach(te, t.te, 30, dt);
    tc = approach(tc, t.tc, 40, dt);
    superheat = approach(superheat, t.sh, 30, dt);
    subcooling = approach(subcooling, t.sc, 40, dt);
    runTime += dt;
    supplyAir = approach(supplyAir, (s.blowerRunning ? t.supply : s.insideF) + (blowerRunning ? stripRise : 0), 45, dt);
  } else {
    const rest = s.outdoorF - 3;
    te = approach(te, rest, 50, dt);
    tc = approach(tc, rest, 50, dt);
    superheat = approach(superheat, 3, 120, dt);
    subcooling = approach(subcooling, 0, 60, dt);
    runTime = 0;
    supplyAir = approach(supplyAir, s.insideF + (blowerRunning ? stripRise : 0), 45, dt);
  }
  // The outdoor coil where the sensor sits: the boiling temperature in heat; in defrost it warms, held near 32 while
  // ice is melting; idle, it drifts to the outdoor air.
  if (compRunning && !coolingWay(s)) coilTemp = approach(coilTemp, te + 2, 20, dt);
  else if (compRunning && coolingWay(s) && s.defrosting) coilTemp = frost > 0.02 ? approach(coilTemp, 33, 20, dt) : approach(coilTemp, 80, 70, dt);
  else if (compRunning) coilTemp = approach(coilTemp, tc - 8, 40, dt);
  else coilTemp = approach(coilTemp, s.outdoorF, 200, dt);
  // Frost builds on a heating coil below 28 F and melts off a warm one.
  if (compRunning && !coolingWay(s) && coilTemp < 28 && s.outdoorF < 45) frost = Math.min(1, frost + (dt * (28 - coilTemp)) / 21600);
  // Hot gas in a defrosting coil melts a full load of ice in about 4 minutes; idle or warm air melts it slowly.
  else if (compRunning && coolingWay(s)) frost = Math.max(0, frost - dt / 240);
  else if (coilTemp > 33) frost = Math.max(0, frost - (dt * (coilTemp - 32)) / 900);

  // The coil sensor's switch.
  let sensorClosed = s.sensorClosed;
  if (parts.sensorShorted) sensorClosed = true;
  else if (parts.sensorOpen) sensorClosed = false;
  else if (!sensorClosed && coilTemp < SENSOR_CLOSES) sensorClosed = true;
  else if (sensorClosed && coilTemp > SENSOR_OPENS) sensorClosed = false;

  // The defrost board: count run time with Y on and the sensor closed; defrost when it runs out, or on the TEST pins.
  const yAtBoard = readHpVolts(circuit, "OY", "OC") > 18;
  let { defrosting, defrostTime, runTimer, testUsed } = s;
  if (!controls.testPins) testUsed = false;
  if (!yAtBoard) {
    defrosting = false;
    defrostTime = 0;
  } else if (defrosting) {
    defrostTime += dt;
    const done = !sensorClosed && defrostTime > (controls.testPins ? 5 : 1);
    if (done || defrostTime >= DEFROST_MAX) {
      defrosting = false;
      defrostTime = 0;
      runTimer = 0;
    }
  } else {
    if (sensorClosed && compRunning) runTimer += dt;
    const forced = controls.testPins && !testUsed && compRunning;
    if ((sensorClosed && runTimer >= DEFROST_EVERY) || forced) {
      defrosting = true;
      defrostTime = 0;
      runTimer = 0;
      if (forced) testUsed = true;
    }
  }

  // The pressure switches on the true suction and the discharge.
  const suction = suctionPsigAt(te);
  const discharge = liquidPsigAt(tc);
  const lpsOpen = s.lpsOpen ? suction < LPS_CLOSES : suction < LPS_OPENS && compRunning && !defrosting;
  const hpsOpen = s.hpsOpen ? discharge > HPS_CLOSES : discharge > HPS_OPENS;

  const next = { ...s, te, tc, superheat, subcooling, supplyAir, frost, coilTemp, runTime, sensorClosed, defrosting, defrostTime, runTimer, testUsed, lpsOpen, hpsOpen };
  return { ...next, circuit: circuitOf(next, parts, controls) };
}

// ------------------------------------------------------------------ what a technician can read off it
/**
 * The gauge ports. The two service valves are on the line set; in HEAT the vapor line carries hot gas, so the vapor
 * valve's port reads discharge pressure, not suction. The true suction port is on the accumulator's inlet.
 */
export type HpGauge = "vapor" | "liquid" | "suction";
export type HpProbe = "vaporLine" | "liquidLine" | "suctionLine" | "outdoorCoil" | "returnAir" | "supplyAir" | "outdoorAir";

export function readGauge(s: HpState, g: HpGauge): number {
  const low = suctionPsigAt(s.te);
  const high = liquidPsigAt(s.tc);
  if (g === "suction") return low;
  if (g === "liquid") return s.compRunning ? high - (coolingWay(s) ? 0 : 3) : high;
  // The vapor line: suction in cooling, discharge in heating.
  return coolingWay(s) ? low : s.compRunning ? high + 4 : high;
}

export function readProbe(s: HpState, p: HpProbe): number {
  switch (p) {
    case "suctionLine":
      return s.te + s.superheat;
    case "vaporLine":
      // Cooling: the suction gas back from the indoor coil. Heating: hot gas on its way to the indoor coil.
      return coolingWay(s) ? s.te + s.superheat : s.compRunning ? s.tc + 45 : s.tc;
    case "liquidLine":
      // In heat the liquid comes back outside through the line set and loses a little more heat on the way.
      return s.tc - s.subcooling - (s.compRunning && !coolingWay(s) ? 1 : 0);
    case "outdoorCoil":
      return s.coilTemp;
    case "returnAir":
      return s.insideF;
    case "supplyAir":
      return s.supplyAir;
    case "outdoorAir":
      return s.outdoorF;
  }
}

export const superheatFrom = (s: HpState) => readProbe(s, "suctionLine") - dewAt(readGauge(s, "suction"));
export const subcoolingFrom = (s: HpState) => bubbleAt(readGauge(s, "liquid")) - readProbe(s, "liquidLine");
