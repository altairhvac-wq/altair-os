/**
 * The HVAC Lab's walk-in: a packaged top-mount refrigeration system on a restaurant's walk-in box, set up as a freezer
 * (-10 F) or a cooler (34 F), both with electric defrost. It follows the manufacturer's manual for this kind of system
 * [M] (Heatcraft PRO3 top-mount, H-IM-81E, its controller's factory settings and sequence of operation):
 * - Start-up: an automatic defrost if the coil is below 65 F, then the cooling cycle.
 * - Cooling: 2 minutes of drip, then the compressor and condenser fan; the evaporator fans wait 2 more minutes to
 *   refreeze the coil. The box is satisfied at the set point (fans keep running, the compressor stops) and calls again
 *   2 F above it; the compressor stays off at least 4 minutes.
 * - Defrost every 6 hours (4 a day) or by hand: compressor and all fans off, heaters on, until the defrost probe reads
 *   65 F or 40 minutes pass (then the controller shows Ed until a defrost ends correctly).
 * - Alarms: E0 control probe, E1 defrost probe, HI / LO box temperature, Ed defrost ended on time, dF defrost running.
 * [T] marks the training unit's own value where the manual prints none (heater, fan and compressor ratings, switch
 * settings). R-404A pressures from wi/r404a.ts.
 *
 * Pure module.
 */
import { bubblePsig, dewPsig } from "@/shared/lib/hvac-lab/wi/r404a";

export type Box = "freezer" | "cooler";
export type WiWireId = "heater1Lead" | "fanLead" | "condFanLead" | "probeLead";

export type WiParts = {
  readonly openWires: readonly WiWireId[];
  readonly breakerTripped: boolean;
  /** The controller's compressor relay has burned open. */
  readonly compRelayFailed: boolean;
  /** The compressor contactor's coil is open: it gets 208 and never pulls in. */
  readonly contactorCoilOpen: boolean;
  /** The compressor's start capacitor is dead: it hums and trips its overload. */
  readonly startCapFailed: boolean;
  readonly compLocked: boolean;
  readonly controlProbeOpen: boolean;
  readonly defrostProbeOpen: boolean;
  /** The defrost probe has come off the coil and sits in the air: it reads warm, so defrost ends early. */
  readonly defrostProbeLoose: boolean;
  /** How many of the 3 defrost heaters are open. */
  readonly heatersOpen: 0 | 1 | 2 | 3;
  /** The heaters' limit (klixon) has opened for good: no heater gets power. */
  readonly heaterLimitOpen: boolean;
  readonly drainHeaterOpen: boolean;
  readonly evapFanDead: boolean;
  readonly condFanDead: boolean;
  /** 1 a clean condenser coil. */
  readonly condCoil: number;
  /** 1 the nameplate charge. */
  readonly charge: number;
  /** 1 a working expansion valve; its bulb's charge lost = nearly closed. */
  readonly txvFlow: number;
  readonly drierFlow: number;
  readonly gasketTorn: boolean;
  readonly doorHeaterOpen: boolean;
  /** The door doesn't latch (a case of product against it): warm air pours in. */
  readonly doorAjar: boolean;
};

export const GOOD_WI: WiParts = {
  openWires: [], breakerTripped: false, compRelayFailed: false, contactorCoilOpen: false, startCapFailed: false, compLocked: false,
  controlProbeOpen: false, defrostProbeOpen: false, defrostProbeLoose: false, heatersOpen: 0, heaterLimitOpen: false, drainHeaterOpen: false,
  evapFanDead: false, condFanDead: false, condCoil: 1, charge: 1, txvFlow: 1, drierFlow: 1, gasketTorn: false, doorHeaterOpen: false, doorAjar: false,
};

/** What the technician controls, and the day. */
export type WiControls = {
  readonly breaker: boolean;
  /** The controller's manual defrost (hold the defrost button): switching it on starts a defrost. */
  readonly manualDefrost: boolean;
  readonly lifted: readonly WiWireId[];
  readonly box?: Box;
  /** The kitchen around the unit, F. */
  readonly roomF?: number;
  /** The box temperature when the tech arrives, F. */
  readonly startBoxF?: number;
  /** How much ice has built on the coil over the days before the call, 0 to 1. */
  readonly startIce?: number;
  /** Minutes until the next timed defrost. */
  readonly nextDefrostMin?: number;
  /** Ice already in the drain pan and line on the day of the call, 0 to 1. */
  readonly startDrainIce?: number;
};
export const WI_CONTROLS: WiControls = { breaker: true, manualDefrost: false, lifted: [] };

// ------------------------------------------------------------------ the numbers
export const SETPOINT: Readonly<Record<Box, number>> = { freezer: -10, cooler: 34 }; // [M]
export const TIMING = {
  differential: 2, // [M] F
  minOff: 240, // [M]
  drip: 120, // [M]
  fanDelay: 120, // [M]
  defrostEvery: 6 * 3600, // [M] 4 a day
  defrostMax: 40 * 60, // [M]
  terminateF: 65, // [M]
} as const;
/** [M] The alarm thresholds the manual leaves to the installer; [T] the training unit's: 10 F above / below set point. */
export const ALARM_BAND = 10;
/** [T] Three 400 W heaters on 208 V; the drain line heater and the door heater. */
export const HEATER_WATTS = 400;
export const HEATER_OHMS = Math.round((208 * 208) / 400);
/** [M] The freezer system draws 13.3 A as a unit; [T] split as compressor 9.6, condenser fan 1.1, evaporator fans 1.4. */
export const RLA = 9.6;
export const LRA = 46;
export const COND_FAN_A = 1.1;
export const EVAP_FANS_A = 1.4;
/** [T] The high pressure switch (R-404A): opens 425 psig, closes 325. */
export const HPS_OPENS = 425;
export const HPS_CLOSES = 325;

// ------------------------------------------------------------------ the state
export type Phase = "off" | "startupDefrost" | "drip" | "fanDelay" | "cooling" | "satisfied" | "defrost";
export type Alarm = "E0" | "E1" | "HI" | "LO" | "Ed" | "dF";

export type WiState = {
  readonly time: number;
  readonly box: Box;
  readonly roomF: number;
  readonly line: boolean;
  readonly phase: Phase;
  readonly phaseTime: number;
  readonly sinceDefrost: number;
  readonly offTime: number;
  readonly endedOnTime: boolean;
  /** The controller's outputs: compressor, evaporator fans, defrost. */
  readonly compOut: boolean;
  readonly fanOut: boolean;
  readonly defrostOut: boolean;
  /** The compressor contactor is pulled in (its coil has power through the high pressure switch). */
  readonly compClosed: boolean;
  readonly compRunning: boolean;
  readonly stalled: number;
  readonly overload: number;
  readonly hpsOpen: boolean;
  readonly condFan: boolean;
  readonly evapFans: boolean;
  readonly heaters: boolean;
  /** How many defrost heaters are drawing current. */
  readonly heaterCount: number;
  readonly boxF: number;
  readonly coilF: number;
  /** Ice on the coil, 0 (clean) to 1 (solid): it chokes the airflow. */
  readonly ice: number;
  /** Ice in the drain pan and line (no drain heater in a freezer): water ends up on the floor. */
  readonly drainIce: number;
  readonly te: number;
  readonly tc: number;
  readonly superheat: number;
  readonly subcooling: number;
  readonly alarms: readonly Alarm[];
  readonly ctl: WiControls;
  readonly parts: WiParts;
};

const approach = (now: number, target: number, tau: number, dt: number) => now + (target - now) * (1 - Math.exp(-dt / tau));
const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x));

export function powerOf(parts: WiParts, c: WiControls) {
  const live = (w: WiWireId) => !parts.openWires.includes(w) && !c.lifted.includes(w);
  const line = c.breaker && !parts.breakerTripped;
  return { live, line };
}

export function startWi(parts: WiParts, c: WiControls = WI_CONTROLS): WiState {
  const box = c.box ?? "freezer";
  const roomF = c.roomF ?? 80;
  const boxF = c.startBoxF ?? SETPOINT[box] + 1;
  // Ice built up over the days before the call only where these parts would build it: on the coil when defrost can't
  // clear it or the door lets moist air in, in the drain when its heater is out. A repaired unit starts clear (melting
  // the ice off is part of the repair).
  const icing = parts.heatersOpen >= 2 || parts.heaterLimitOpen || parts.defrostProbeLoose || parts.doorAjar || parts.gasketTorn || parts.doorHeaterOpen;
  return {
    // It has been running for days when the call comes in: mid-cycle, not powering up (no start-up defrost).
    time: 0, box, roomF, line: false, phase: c.breaker && !parts.breakerTripped ? "cooling" : "off", phaseTime: 0, sinceDefrost: TIMING.defrostEvery - (c.nextDefrostMin ?? 180) * 60, offTime: TIMING.minOff,
    // The last defrost before the call ran as these parts let it: without heat (or with no coil probe) it ran to time.
    endedOnTime: parts.heatersOpen >= 2 || parts.heaterLimitOpen || parts.defrostProbeOpen,
    compOut: false, fanOut: false, defrostOut: false, compClosed: false, compRunning: false, stalled: 0, overload: 0, hpsOpen: false, condFan: false, evapFans: false, heaters: false, heaterCount: 0,
    boxF, coilF: boxF - 4, ice: icing ? (c.startIce ?? 0.05) : 0.05, drainIce: parts.drainHeaterOpen ? (c.startDrainIce ?? 0) : 0, te: roomF - 5, tc: roomF, superheat: 6, subcooling: 0, alarms: [], ctl: c, parts,
  };
}

/** One step of dt seconds. */
export function stepWi(prev: WiState, parts: WiParts, c: WiControls, dt: number): WiState {
  const p = powerOf(parts, c);
  let s: Omit<WiState, "ctl" | "parts"> = { ...prev, time: prev.time + dt, line: p.line };
  const set = SETPOINT[s.box];
  // The probes the controller reads (an open probe reads nothing).
  const controlProbe = parts.controlProbeOpen || !p.live("probeLead") ? null : s.boxF;
  // A probe hanging loose by the heaters reads their heat, not the coil's: it ends a defrost early, ice left behind.
  const defrostProbe = parts.defrostProbeOpen ? null : parts.defrostProbeLoose ? s.coilF + (s.heaters ? 34 : 4) : s.coilF;

  let { phase, phaseTime, sinceDefrost, offTime, endedOnTime } = s;
  if (!p.line) {
    phase = "off";
    phaseTime = 0;
  } else {
    phaseTime += dt;
    sinceDefrost += dt;
    const go = (next: Phase) => { phase = next; phaseTime = 0; };
    // [M] Power-up: defrost first if the coil is below the termination temperature.
    if (phase === "off") go(defrostProbe !== null && defrostProbe < TIMING.terminateF ? "startupDefrost" : "drip");
    // [M] A defrost by hand or every 6 hours.
    const manual = c.manualDefrost && !prev.ctl.manualDefrost;
    if ((manual || sinceDefrost >= TIMING.defrostEvery) && phase !== "defrost" && phase !== "startupDefrost") { go("defrost"); sinceDefrost = 0; }
    if (phase === "defrost" || phase === "startupDefrost") {
      // [M] Ends at 65 F on the defrost probe, or by time (Ed until a defrost ends correctly). With no defrost probe it
      // can only end on time.
      if (defrostProbe !== null && defrostProbe >= TIMING.terminateF) { go("drip"); endedOnTime = false; }
      else if (phaseTime >= TIMING.defrostMax) { go("drip"); endedOnTime = true; }
    }
    if (phase === "drip" && phaseTime >= TIMING.drip) go("fanDelay");
    if (phase === "fanDelay" && phaseTime >= TIMING.fanDelay) go("cooling");
    // [M] Box control: satisfied at the set point, calls again 2 F above; the compressor stays off 4 minutes. With no
    // control probe the controller can't cool (E0) [T: this training unit doesn't run a duty cycle on a probe fault].
    if (phase === "cooling" && (controlProbe === null || controlProbe <= set - 0.1)) go("satisfied");
    if (phase === "satisfied" && controlProbe !== null && controlProbe >= set + TIMING.differential && offTime >= TIMING.minOff) go("cooling");
  }

  // Outputs.
  const cooling = phase === "cooling" || phase === "fanDelay";
  const compOut = p.line && cooling;
  offTime = compOut ? 0 : offTime + dt;
  // [M] The evaporator fans run in cooling and while satisfied; off in defrost, drip and the fan delay.
  const evapOut = p.line && (phase === "cooling" || phase === "satisfied");
  const heaterOut = p.line && (phase === "defrost" || phase === "startupDefrost");

  // The compressor: the controller's relay, the high pressure switch, a working start capacitor.
  const hpsOpen = s.hpsOpen ? bubblePsig(s.tc) > HPS_CLOSES : bubblePsig(s.tc) > HPS_OPENS;
  let { stalled, overload } = s;
  overload = Math.max(0, overload - dt);
  // The overload is an external protector on the common lead: it opens the compressor alone, the contactor stays in.
  const compClosed = compOut && !parts.compRelayFailed && !hpsOpen && !parts.contactorCoilOpen;
  const powered = compClosed && overload <= 0;
  const starts = !parts.startCapFailed && !parts.compLocked;
  const compRunning = powered && (s.compRunning || starts);
  stalled = powered && !compRunning ? stalled + dt : 0;
  if (stalled >= 12) { overload = 300; stalled = 0; } // [T] the overload opens after 12 s locked, resets after 5 minutes
  const evapFans = evapOut && !parts.evapFanDead && p.live("fanLead");
  const heaterCount = heaterOut && !parts.heaterLimitOpen ? 3 - parts.heatersOpen - (p.live("heater1Lead") ? 0 : 1) : 0;
  const heaters = heaterCount > 0;

  // The condenser fan is wired across the compressor contactor's load side: it runs whenever the contactor is in.
  const condFanOn = compClosed && !parts.condFanDead;
  s = {
    ...s, phase, phaseTime, sinceDefrost, offTime, endedOnTime, compOut, fanOut: evapOut, defrostOut: heaterOut, compClosed, compRunning, stalled, overload, hpsOpen,
    condFan: condFanOn, evapFans, heaters, heaterCount,
  };

  // ---------------------------------------------------------------- the box and the coil
  const air = evapFans ? clamp(1 - 0.85 * s.ice, 0.1, 1) : 0;
  // A door that doesn't seal lets kitchen air pour in, on top of the walls' heat: propped open, a torn gasket, or (in a
  // freezer) a frame iced up without its heater. [T] F per second of box temperature; full capacity is 0.008.
  const leak = parts.doorAjar ? 0.007 : parts.gasketTorn ? 0.0045 : parts.doorHeaterOpen && s.box === "freezer" ? 0.0026 : 0;
  const door = 1 + leak * 300;
  // [T] Heat into the box (walls and the door, by the temperature difference): a loaded box warms about 10 F an hour
  // from freezer temperature with nothing cooling it; full capacity pulls it down about 18 F an hour against that.
  const gain = 0.000033 * (s.roomF - s.boxF) + leak;
  const capacity = compRunning ? refrigeration(s, parts, air) : 0;
  const coilPull = air * capacity;
  const heaterHeat = heaters ? heaterCount / 3 : 0;
  // The box (product and air together) changes slowly; the coil fast.
  const boxF = s.boxF + dt * (gain - coilPull * 0.008 + (heaters ? 0.0003 * heaterHeat : 0));
  const coilTarget = heaters ? s.boxF + 85 * heaterHeat * (1 - 0.6 * s.ice) : compRunning ? s.te + (air > 0 ? 6 : 0) : s.boxF;
  const coilF = approach(s.coilF, coilTarget, heaters ? 300 : 60, dt);
  // Frost builds while it cools (faster with a leaky door); melts in defrost when the coil is above freezing.
  const melt = heaters && coilF > 33 ? 0.0012 * heaterHeat : 0;
  const build = compRunning ? 0.000006 * door * (s.box === "freezer" ? 1 : 0.6) : 0;
  const ice = clamp(s.ice + dt * (build - melt), 0, 1);
  // The drain: meltwater refreezes in a freezer's drain line without its heater.
  const drainIce = clamp(s.drainIce + (melt > 0 && s.box === "freezer" && parts.drainHeaterOpen ? dt * 0.0006 : 0), 0, 1);

  // Refrigerant side.
  let { te, tc, superheat, subcooling } = s;
  if (compRunning) {
    const t = refrigerantTargets(s, parts, air);
    te = approach(te, t.te, 30, dt);
    tc = approach(tc, t.tc, 30, dt);
    superheat = approach(superheat, t.sh, 40, dt);
    subcooling = approach(subcooling, t.sc, 40, dt);
  } else {
    // Off: the low side follows the coil it sits in (the box's temperature, or the heaters' in defrost).
    te = approach(te, coilF, 90, dt);
    tc = approach(tc, s.roomF, 120, dt);
    superheat = approach(superheat, 6, 60, dt);
    subcooling = approach(subcooling, 0, 60, dt);
  }

  // Alarms [M].
  const alarms: Alarm[] = [];
  if (p.line) {
    if (controlProbe === null) alarms.push("E0");
    if (parts.defrostProbeOpen) alarms.push("E1");
    if (s.boxF > set + ALARM_BAND) alarms.push("HI");
    if (s.boxF < set - ALARM_BAND) alarms.push("LO");
    if (endedOnTime) alarms.push("Ed");
    if (phase === "defrost" || phase === "startupDefrost") alarms.push("dF");
  }
  return { ...s, boxF, coilF, ice, drainIce, te, tc, superheat, subcooling, alarms, ctl: c, parts };
}

/** What the coil can pull out, 0 to 1 of design, given its air and the refrigerant feed. */
function refrigeration(s: Omit<WiState, "ctl" | "parts">, parts: WiParts, air: number): number {
  const feed = Math.min(parts.txvFlow, parts.drierFlow, parts.charge < 1 ? clamp(1 - (1 - parts.charge) * 2.2, 0.1, 1) : 1);
  const head = clamp(1 - Math.max(0, bubblePsig(s.tc) - 300) / 400, 0.4, 1);
  return clamp(feed * head * (0.4 + 0.6 * air), 0, 1);
}

function refrigerantTargets(s: Omit<WiState, "ctl" | "parts">, parts: WiParts, air: number) {
  const feed = Math.min(parts.txvFlow, parts.drierFlow, parts.charge < 1 ? clamp(1 - (1 - parts.charge) * 2.2, 0.1, 1) : 1);
  // [T] Design TD about 10 F: saturated suction about 10 F below the box, colder with little air or a starved coil.
  const te = s.boxF - 10 - 14 * (1 - air) - 25 * (1 - feed);
  const condAir = Math.max(0.1, (s.condFan ? 1 : 0.08) * parts.condCoil);
  const over = parts.charge > 1.05 ? 40 * (parts.charge - 1.05) : 0;
  const tc = clamp(s.roomF + 20 / condAir + over - 6 * (1 - feed), te + 10, 158);
  const sh = feed < 0.95 ? 8 + 40 * (1 - feed) : 6;
  const sc = parts.charge < 1 ? Math.max(0, 9 - 40 * (1 - parts.charge)) : parts.drierFlow < 0.95 || parts.txvFlow < 0.95 ? 9 + 15 * (1 - Math.min(parts.drierFlow, parts.txvFlow)) : 9 + 60 * Math.max(0, parts.charge - 1);
  return { te, tc, sh, sc };
}

// ------------------------------------------------------------------ what a technician reads off it
export type WiGauge = "suction" | "discharge";
export type WiProbe = "boxAir" | "coil" | "suctionLine" | "liquidLine" | "kitchen";
export function readGauge(s: WiState, g: WiGauge): number {
  return g === "suction" ? dewPsig(s.te) : bubblePsig(s.tc);
}
export function readProbe(s: WiState, pr: WiProbe): number {
  switch (pr) {
    case "boxAir":
      return s.boxF;
    case "coil":
      return s.coilF;
    case "suctionLine":
      return s.te + s.superheat;
    case "liquidLine":
      return s.tc - s.subcooling;
    case "kitchen":
      return s.roomF;
  }
}

/** The high side's saturation pressure right now (the discharge gauge). */
export const bubblePsigOf = (s: WiState) => bubblePsig(s.tc);
