/**
 * The training furnace as a running machine: the control board's program, the
 * draft, the gas, the flame and the heat, stepped in real seconds.
 *
 * The board decides only from what a real board can see: the voltage at its
 * own pins (from circuit.ts), the flame signal and its clock. Nothing here
 * asks which fault was chosen. A fault changes a part (see `Parts`), and the
 * symptom, the code and every reading follow.
 *
 * Sequence, timings and codes: Goodman service manual RS6621008, pages 5, 9
 * and 52-54, and installation manual IOG-2030A pages 18-19 [M]. Values marked
 * [T] are typical; the manual does not print them.
 *
 * Pure module. `stepFurnace` returns a new state and never mutates.
 */
import { type CircuitState, type NodeId, type WireId, readAmps, readOhms, readVolts, solveCircuit } from "@/shared/lib/hvac-lab/circuit";

/** The condition of every part. A healthy furnace is `GOOD_PARTS`. */
export type Parts = {
  readonly openWires: readonly WireId[];
  readonly switchFailed: boolean;
  readonly doorSwitchFailed: boolean;
  readonly reversed: boolean;
  readonly primaryOpen: boolean;
  readonly secondaryOpen: boolean;
  readonly fuseBlown: boolean;
  readonly cableShort: boolean;
  readonly boardDead: boolean;
  readonly statContactFailed: boolean;
  readonly rolloutTripped: boolean;
  readonly primaryLimitFailed: boolean;
  readonly auxLimitFailed: boolean;
  readonly pressureSwitchStuckClosed: boolean;
  readonly pressureSwitchFailedOpen: boolean;
  /** 1 sealed, 0 split wide open. */
  readonly hoseSeal: number;
  readonly portPlugged: boolean;
  /** 1 clear, 0 blocked. */
  readonly flueOpen: number;
  readonly inducerOpen: boolean;
  readonly inducerSeized: boolean;
  /** 1 full strength. */
  readonly inducerStrength: number;
  readonly inducerRelayFailed: boolean;
  readonly igniterOpen: boolean;
  readonly igniterRelayFailed: boolean;
  readonly valveRelayFailed: boolean;
  readonly valveCoilOpen: boolean;
  readonly valveStuck: boolean;
  /** The ON/OFF switch on the gas valve itself. */
  readonly valveSwitchOff: boolean;
  /** Supply pressure with gas flowing, in. w.c. A weak supply looks normal until something uses it. */
  readonly gasSupply: number;
  readonly gasCockClosed: boolean;
  /** 1 clean, lower when coated. */
  readonly rodClean: number;
  readonly rodGrounded: boolean;
  /** 1 clean filter, 0 fully plugged. */
  readonly filterOpen: number;
  readonly blowerDead: boolean;
};

export const GOOD_PARTS: Parts = {
  openWires: [], switchFailed: false, doorSwitchFailed: false, reversed: false, primaryOpen: false, secondaryOpen: false,
  fuseBlown: false, cableShort: false, boardDead: false, statContactFailed: false, rolloutTripped: false,
  primaryLimitFailed: false, auxLimitFailed: false, pressureSwitchStuckClosed: false, pressureSwitchFailedOpen: false,
  hoseSeal: 1, portPlugged: false, flueOpen: 1, inducerOpen: false, inducerSeized: false, inducerStrength: 1,
  inducerRelayFailed: false, igniterOpen: false, igniterRelayFailed: false, valveRelayFailed: false, valveCoilOpen: false,
  valveStuck: false, valveSwitchOff: false, gasSupply: 6.9, gasCockClosed: false, rodClean: 1, rodGrounded: false,
  filterOpen: 1, blowerDead: false,
};

/** What the technician controls. */
export type Controls = {
  readonly serviceSwitch: boolean;
  readonly callForHeat: boolean;
  /** Wires the technician has lifted off to test a part by itself. */
  readonly lifted: readonly WireId[];
};

export type Phase =
  | "off" | "idle" | "check" | "inducer" | "purge" | "warmup" | "trial" | "blowerDelay" | "heat" | "postPurge" | "blowerOff" | "fault";

/** Faults the board shows only while it can see them, and clears by itself. */
const STANDING: readonly string[] = ["EEA", "E10", "EE5", "E11", "EE4", "EE3"];

/** [M] = printed, [T] = typical. Seconds. */
export const TIMING = {
  check: 1, // [T]
  purge: 15, // [T]
  warmup: 17, // [T]
  trial: 7, // [M] manual pages 5 and 40
  blowerDelay: 30, // [M]
  postPurge: 15, // [M]
  blowerOffDelay: 90, // [M] default
  tries: 3, // [M] "retries (3 total)"
} as const;

/** [M] Part 0130F00505: makes by -0.85 in. w.c., opens at -0.70 (+/-0.06). */
export const PRESSURE_SWITCH_MAKES = -0.85;
export const PRESSURE_SWITCH_OPENS = -0.7;
/** [T] Vacuum this training furnace's inducer pulls with a clear flue. */
export const GOOD_VACUUM = -1.1;
/** [M] 3.5 in. w.c. natural gas manifold pressure. */
export const MANIFOLD_PRESSURE = 3.5;
/** [M] 1 to 4 microamps. [T] a clean rod here reads 3.1. */
export const GOOD_FLAME_UA = 3.1;
/** [T] Below this the board drops the flame; the manual prints only the normal range. */
export const FLAME_LOST_UA = 0.4;
/** [T] Heat-exchanger side temperature, above return air, where the limit opens and resets. */
const LIMIT_OPENS = 140;
const LIMIT_RESETS = 75;
const RETURN_AIR = 62;
/** [T] Supply pressure with no gas flowing. */
const GAS_AT_REST = 7.3;
/** [T] A stalled motor's built-in protector opens after a few minutes and resets when it cools. */
const OVERLOAD_TRIPS = 150;
const OVERLOAD_RESETS = 240;
/** [M] 64,000 BTU/h output; [T] about 1,210 CFM on the heat tap with a clean filter. */
const OUTPUT_BTU = 64000;
const GOOD_CFM = 1210;

export type FurnaceState = {
  readonly time: number;
  readonly phase: Phase;
  readonly phaseTime: number;
  readonly tries: number;
  /** A latched or present fault code, "" for none. */
  readonly code: string;
  readonly inducerSpeed: number;
  readonly vacuumPort: number;
  readonly vacuumSwitch: number;
  readonly pressureSwitch: boolean;
  readonly igniterHeat: number;
  readonly valveOpen: number;
  readonly flame: number;
  readonly flameUa: number;
  readonly blowerSpeed: number;
  readonly heatOver: number;
  readonly supplyTemp: number;
  readonly limitTripped: boolean;
  readonly fuseBlown: boolean;
  /** Seconds of stall so far; negative while the motor's protector is open and cooling. */
  readonly motorHeat: number;
  readonly relays: { readonly inducer: boolean; readonly igniter: boolean; readonly valve: boolean; readonly blower: boolean };
  readonly circuit: CircuitState;
  readonly boardOn: boolean;
  /** The inducer has tried to run since the power or the call was last reset. */
  readonly tried: boolean;
  /** The burners have lit and stood since then. A puff on weak gas is not a light. */
  readonly burned: boolean;
};

const key = (s: CircuitState) => JSON.stringify(s);
const cache = new Map<string, Readonly<Record<NodeId, number>>>();
/** Voltages only change when a path changes, so most steps reuse the last answer. */
function voltages(s: CircuitState): Readonly<Record<NodeId, number>> {
  const k = key(s);
  const hit = cache.get(k);
  if (hit) return hit;
  const { volts } = solveCircuit(s);
  if (cache.size > 600) cache.clear();
  cache.set(k, volts);
  return volts;
}

function circuitOf(parts: Parts, controls: Controls, f: Omit<FurnaceState, "circuit" | "boardOn" | "tried" | "burned">): CircuitState {
  const openWires = [...new Set([...parts.openWires, ...controls.lifted])].sort();
  return {
    serviceSwitch: controls.serviceSwitch && !parts.switchFailed,
    doorSwitch: !parts.doorSwitchFailed,
    reversed: parts.reversed,
    fuse: !(parts.fuseBlown || f.fuseBlown),
    rollout1: !parts.rolloutTripped,
    rollout2: true,
    statContact: controls.callForHeat && !parts.statContactFailed,
    auxLimit: !parts.auxLimitFailed,
    primaryLimit: !parts.primaryLimitFailed && !f.limitTripped,
    pressureSwitch: parts.pressureSwitchStuckClosed || (f.pressureSwitch && !parts.pressureSwitchFailedOpen),
    relayInducer: f.relays.inducer && !parts.inducerRelayFailed,
    relayIgniter: f.relays.igniter && !parts.igniterRelayFailed,
    relayValve: f.relays.valve && !parts.valveRelayFailed,
    relayBlowerTap: f.relays.blower,
    primaryOpen: parts.primaryOpen,
    secondaryOpen: parts.secondaryOpen,
    cableShort: parts.cableShort,
    igniterOpen: parts.igniterOpen,
    igniterHeat: Math.round(f.igniterHeat * 10) / 10,
    inducerOpen: parts.inducerOpen || f.motorHeat < 0,
    inducerTurning: f.inducerSpeed > 0.3,
    // [M] The 36J's switch is electric: OFF opens the coil circuit.
    valveCoilOpen: parts.valveCoilOpen || parts.valveSwitchOff,
    blowerRunning: f.blowerSpeed > 0.3,
    blowerDead: parts.blowerDead,
    boardDead: parts.boardDead,
    rodGrounded: parts.rodGrounded,
    openWires,
  };
}

export function startFurnace(parts: Parts, controls: Controls): FurnaceState {
  const base = {
    time: 0, phase: "off" as Phase, phaseTime: 0, tries: 0, code: "", inducerSpeed: 0, vacuumPort: 0, vacuumSwitch: 0,
    pressureSwitch: false, igniterHeat: 0, valveOpen: 0, flame: 0, flameUa: 0, blowerSpeed: 0, heatOver: 0,
    supplyTemp: RETURN_AIR, limitTripped: false, fuseBlown: false, motorHeat: 0,
    relays: { inducer: false, igniter: false, valve: false, blower: false },
  };
  return { ...base, circuit: circuitOf(parts, controls, base), boardOn: false, tried: false, burned: false };
}

const toward = (now: number, goal: number, seconds: number, dt: number) => goal + (now - goal) * Math.exp(-dt / seconds);

function inletAt(parts: Parts, valveOpen: number): number {
  return parts.gasCockClosed ? 0 : GAS_AT_REST + (parts.gasSupply - GAS_AT_REST) * valveOpen;
}
function manifoldAt(parts: Parts, valveOpen: number): number {
  return Math.min(MANIFOLD_PRESSURE, Math.max(0, inletAt(parts, valveOpen) - 0.4)) * valveOpen;
}

/** One step of at most 0.25 s. */
export function stepFurnace(prev: FurnaceState, parts: Parts, controls: Controls, dt: number): FurnaceState {
  const before = circuitOf(parts, controls, prev);
  const v = voltages(before);
  const toC = (n: NodeId) => Math.abs(v[n] - v.C);
  const boardVolts = Math.abs(v.PIN3 - v.PIN7);
  const boardOn = !parts.boardDead && boardVolts > 17 && Math.abs(v.LINEH - v.LINEN) > 90;

  // ------------------------------------------------------------ the machine
  const inducerPowered = Math.abs(v.IM1 - v.IM2) > 80 && !before.inducerOpen;
  const stalled = inducerPowered && parts.inducerSeized;
  let motorHeat = prev.motorHeat;
  if (motorHeat < 0) motorHeat = Math.min(0, motorHeat + dt);
  else if (stalled) motorHeat = motorHeat + dt > OVERLOAD_TRIPS ? -OVERLOAD_RESETS : motorHeat + dt;
  else motorHeat = Math.max(0, motorHeat - dt / 2);
  const inducerSpeed = toward(prev.inducerSpeed, inducerPowered && !parts.inducerSeized ? 1 : 0, inducerPowered ? 1.1 : 1.8, dt);
  // A hot flue pulls a little less than a cold one.
  const pull = GOOD_VACUUM * inducerSpeed ** 2 * parts.inducerStrength * (0.34 + 0.66 * parts.flueOpen) * (1 - 0.09 * prev.flame);
  const vacuumPort = parts.portPlugged ? 0 : pull;
  const vacuumSwitch = vacuumPort * (0.22 + 0.78 * parts.hoseSeal);
  const pressureSwitch = prev.pressureSwitch ? vacuumSwitch <= PRESSURE_SWITCH_OPENS : vacuumSwitch <= PRESSURE_SWITCH_MAKES;

  const igniterVolts = Math.abs(v.IG1 - v.IG2);
  const igniterGoal = igniterVolts > 60 && !parts.igniterOpen ? Math.min(1, igniterVolts / 115) : 0;
  const igniterHeat = toward(prev.igniterHeat, igniterGoal, igniterGoal ? 1.2 : 2.2, dt);

  const valvePowered = Math.abs(v.GVH - v.GVC) > 18 && !before.valveCoilOpen;
  const valveGoal = valvePowered && !parts.valveStuck ? 1 : 0;
  const valveOpen = toward(prev.valveOpen, valveGoal, valveGoal ? 0.35 : 0.08, dt);
  const manifold = manifoldAt(parts, valveOpen);
  const canBurn = manifold > 1.2 && (prev.flame > 0.05 || igniterHeat > 0.75);
  const flame = toward(prev.flame, canBurn ? Math.sqrt(manifold / MANIFOLD_PRESSURE) : 0, canBurn ? 0.45 : 0.12, dt);

  // The flame carries the signal from the rod to the burners, the cabinet and
  // back to the board: it needs the wire, the ground and correct polarity.
  const wired = !before.openWires.includes("flameWire") && !parts.rodGrounded;
  const grounded = !before.openWires.includes("ground") && !parts.reversed;
  const flameUa = wired && grounded && boardOn ? GOOD_FLAME_UA * parts.rodClean * Math.max(0, (flame - 0.12) / 0.88) : 0;

  const blowerPowered = Math.abs(v.BM1 - v.BM2) > 90 && Math.abs(v.MT5 - v.MTC) > 17 && !parts.blowerDead;
  const blowerSpeed = toward(prev.blowerSpeed, blowerPowered ? 1 : 0, blowerPowered ? 3 : 2.5, dt);
  const cfm = GOOD_CFM * blowerSpeed * (0.12 + 0.88 * parts.filterOpen);
  const firing = flame ** 2 > 0.02 ? flame : 0;
  const heatOver = Math.max(0, prev.heatOver + dt * (1.18 * firing - prev.heatOver * (0.004 + 0.00855 * (cfm / GOOD_CFM))));
  const rise = cfm > 60 ? Math.min(115, (OUTPUT_BTU * firing) / (1.08 * cfm)) : 0;
  const supplyTemp = toward(prev.supplyTemp, RETURN_AIR + (cfm > 60 ? rise : heatOver * 0.25), cfm > 60 ? 12 : 60, dt);
  const limitTripped = prev.limitTripped ? heatOver > LIMIT_RESETS : heatOver > LIMIT_OPENS;

  // A dead short through the thermostat cable opens the 3 A fuse at once.
  const fuseAmps = before.fuse && Math.abs(v.PIN3 - v.PIN6) / 0.02;
  const fuseBlown = prev.fuseBlown || (typeof fuseAmps === "number" && fuseAmps > 6);

  // ---------------------------------------------------------- the board
  let { phase, phaseTime, tries, code } = prev;
  let relays = prev.relays;
  phaseTime += dt;
  const go = (p: Phase) => {
    if (p !== phase) {
      phase = p;
      phaseTime = 0;
    }
  };
  if (!boardOn) {
    go("off");
    tries = 0;
    code = "";
    relays = { inducer: false, igniter: false, valve: false, blower: false };
  } else {
    if (phase === "off") go("idle");
    const call = toC("W") > 16;
    const pin6 = toC("PIN6");
    const pin12 = toC("PIN12");
    const limits = toC("PIN8") > 16;
    const draft = toC("PIN5") > 16;
    const hotToCabinet = Math.abs(v.LINEH - v.CHASSIS);
    const neutralToCabinet = Math.abs(v.LINEN - v.CHASSIS);
    const flameSeen = flameUa >= FLAME_LOST_UA;
    // The board reads the igniter's current through its own relay contact.
    const igniterAmps = before.relayIgniter ? Math.abs(v.LINEH - v.IGNH) / 0.04 : 0;

    /** Faults the board watches for all the time, worst first. */
    let standing = "";
    if (hotToCabinet < 30 && neutralToCabinet > 90) standing = "EEA";
    else if (neutralToCabinet > 20) standing = "E10";
    else if (pin6 < 18 && pin12 < 18) standing = "EE5";
    else if (pin6 >= 18 && pin12 < 18) standing = "E11";
    else if (Math.abs(v.FSB - v.CHASSIS) < 10) standing = "EE4"; // [M] "short to ground in flame sense circuit"
    else if (!limits) standing = "EE3";

    if (standing) {
      go("fault");
      code = standing;
      const airflow = standing === "EE3" || standing === "E11" || standing === "EE4";
      relays = { inducer: standing === "EE4" || (standing === "EE3" && prev.relays.inducer && phaseTime < TIMING.postPurge), igniter: false, valve: false, blower: airflow };
    } else {
      if (phase === "fault" && STANDING.includes(code)) {
        code = "";
        go("idle");
      }
      const latched = phase === "fault";
      const fail = (c: string) => {
        tries += 1;
        if (tries >= TIMING.tries) {
          code = c;
          go("fault");
        } else {
          code = c === "EE0" ? "" : c;
          go("purge");
          phaseTime = 0;
        }
      };
      if (!call) {
        // [M] "reset the ignition control by opening and closing the thermostat circuit"
        tries = 0;
        if (latched) {
          code = "";
          go("idle");
        } else if (["check", "inducer", "purge", "warmup", "trial"].includes(phase)) {
          code = "";
          go(phase === "check" ? "idle" : "postPurge");
        } else if (phase === "blowerDelay" || phase === "heat") {
          code = "";
          go("postPurge");
        } else if (phase === "postPurge" && phaseTime >= TIMING.postPurge) {
          go(blowerSpeed > 0.2 ? "blowerOff" : "idle");
        } else if (phase === "blowerOff" && phaseTime >= TIMING.blowerOffDelay - TIMING.postPurge) go("idle");
      } else if (!latched) {
        switch (phase) {
          case "idle":
          case "postPurge":
          case "blowerOff":
            go("check");
            break;
          case "check":
            if (draft && inducerSpeed < 0.2) code = "EE1"; // [M] switch closed before the inducer runs
            else if (phaseTime >= TIMING.check) {
              code = "";
              go("inducer");
            }
            break;
          case "inducer":
            if (Math.abs(v.INDH - v.LINEN) < 60 && phaseTime > 2) {
              code = "EEJ";
              go("fault");
            } else if (draft) {
              code = "";
              go("purge");
            } else if (phaseTime > 8) code = "EE2";
            break;
          case "purge":
            if (!draft) go("inducer");
            else if (phaseTime >= TIMING.purge) go("warmup");
            break;
          case "warmup":
            if (!draft) go("inducer");
            else if (phaseTime > 2 && Math.abs(v.IGNH - v.LINEN) < 60) fail("EEL");
            else if (phaseTime > 3 && igniterAmps < 0.1) fail("EEn"); // power out, nothing drawn
            else if (phaseTime >= TIMING.warmup) go("trial");
            break;
          case "trial":
            if (!draft) go("inducer");
            else if (phaseTime > 1 && toC("PIN10") < 16) fail("EEb");
            else if (phaseTime > 2 && flameSeen) {
              code = "";
              go("blowerDelay");
            } else if (phaseTime >= TIMING.trial) fail("EE0");
            break;
          case "blowerDelay":
          case "heat":
            if (!draft) go("inducer");
            else if (!flameSeen) fail("EE0");
            else {
              code = flameUa < 1 ? "EE6" : "";
              // [M] 30 seconds after the gas valve opens
              if (phase === "blowerDelay" && phaseTime >= TIMING.blowerDelay - 2) go("heat");
              if (phase === "heat" && phaseTime > 10) tries = 0;
            }
            break;
          default:
            break;
        }
      }
      const runs: readonly Phase[] = ["inducer", "purge", "warmup", "trial", "blowerDelay", "heat", "postPurge"];
      relays = {
        inducer: runs.includes(phase),
        igniter: phase === "warmup" || (phase === "trial" && !flameSeen),
        valve: phase === "trial" || phase === "blowerDelay" || phase === "heat",
        blower: phase === "heat" || phase === "blowerOff" || (phase === "postPurge" && prev.relays.blower),
      };
    }
  }

  const next = {
    time: prev.time + dt, phase, phaseTime, tries, code, inducerSpeed, vacuumPort, vacuumSwitch, pressureSwitch, igniterHeat,
    valveOpen, flame, flameUa, blowerSpeed, heatOver, supplyTemp, limitTripped, fuseBlown, motorHeat, relays,
  };
  // Seen and heard from outside: the inducer turning, or both resets clearing it.
  const tried = controls.serviceSwitch && controls.callForHeat && (prev.tried || inducerSpeed > 0.4);
  const burned = tried && (prev.burned || flame > 0.6);
  return { ...next, circuit: circuitOf(parts, controls, next), boardOn, tried, burned };
}

/** What the three-digit display shows. [M] "I dL" at idle; "HE" during a heat call is [T]. */
export function displayText(f: FurnaceState): string {
  if (!f.boardOn) return "";
  if (f.code) return f.code;
  return f.phase === "idle" || f.phase === "postPurge" || f.phase === "blowerOff" ? "IdL" : "HE";
}

// ------------------------------------------------------------------ the tools

export type Tool = "volts" | "ohms" | "microamps" | "amps" | "pressure" | "temperature";
export type Port = "gasIn" | "gasOut" | "inducerPort" | "switchHose" | "vent" | "returnStatic" | "supplyStatic";
export type Probe = "returnAir" | "supplyAir";

export function readPressure(f: FurnaceState, parts: Parts, port: Port): number {
  const air = f.blowerSpeed ** 2;
  const flow = (0.12 + 0.88 * parts.filterOpen) ** 2;
  switch (port) {
    case "gasIn":
      return inletAt(parts, f.valveOpen);
    case "gasOut":
      return manifoldAt(parts, f.valveOpen);
    case "inducerPort":
      return f.vacuumPort;
    case "switchHose":
      return f.vacuumSwitch;
    case "vent":
      return f.inducerSpeed ** 2 * parts.inducerStrength * (0.34 * (1 - parts.flueOpen) - 0.04 * parts.flueOpen);
    case "returnStatic":
      // Read between the filter and the blower: the filter's own drop is in it.
      return -air * (0.14 * flow + 0.1 + 1.65 * (1 - parts.filterOpen));
    case "supplyStatic":
      return air * 0.26 * flow;
  }
}

export function readTemperature(f: FurnaceState, probe: Probe): number {
  return probe === "returnAir" ? RETURN_AIR : f.supplyTemp;
}

export const readFurnaceVolts = (f: FurnaceState, a: NodeId, b: NodeId) => readVolts(f.circuit, a, b);
export const readFurnaceOhms = (f: FurnaceState, a: NodeId, b: NodeId) => readOhms(f.circuit, a, b);
export const readFurnaceAmps = (f: FurnaceState, wire: WireId) => readAmps(f.circuit, wire);

/** The board has quit trying. Nothing more happens until the call or the power is cycled. */
export function lockedOut(f: FurnaceState): boolean {
  return f.phase === "fault" && !STANDING.includes(f.code);
}
