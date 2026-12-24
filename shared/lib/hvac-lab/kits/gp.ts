/**
 * The gas pack's kit: the gas pack model (gp/*) presented through the shared `LabKit` contract. Each call happens on
 * its own day (a winter heat call or a summer cooling call). New on the bench here: a manometer on the gas valve's
 * taps and the pressure switch's tube, microamps on the flame sensor, and the board's red and amber lights.
 */
import { abs } from "@/shared/lib/hvac-lab/ac/phasor";
import { type GpTest, GP_CASES, GP_EVIDENCE, GP_HINT_TESTS, GP_UNIT, type GpSight, takeGpReading } from "@/shared/lib/hvac-lab/gp/lab";
import { GP_WIRES, type NodeId, gpPots, isGpLiveAt } from "@/shared/lib/hvac-lab/gp/circuit";
import { GP_SAY, GP_SYMPTOM, GP_THANKS_ASK, GP_THANKS_DONE, type GpSymptom, gpCallerFor, gpComplaint, gpReadBack } from "@/shared/lib/hvac-lab/gp/customer";
import { GP_DIAGNOSES, GP_FAULTS, GP_SECTIONS, type GpDiagnosis, type GpFault, gpCallNumber, gpFaultById } from "@/shared/lib/hvac-lab/gp/faults";
import { GP_POINTS, GP_VIEWS } from "@/shared/lib/hvac-lab/gp/points";
import { GOOD_GP, GP_CONTROLS, type GpControls, type GpParts, type GpState, readProbe } from "@/shared/lib/hvac-lab/gp/unit";
import { type ControlToggle, type LabKit, type Point, pointName, type Tool, inSentence } from "@/shared/lib/hvac-lab/kit";

const TOOLS: readonly Tool[] = [
  { mode: "volts", mark: "V", name: "Volts", title: "AC volts", unit: "V AC", spot: "terminal", twoLead: true, deadOnly: false },
  { mode: "ohms", mark: "Ω", name: "Ohms", title: "Ohms", unit: "Ω", spot: "terminal", twoLead: true, deadOnly: true },
  { mode: "microfarads", mark: "µF", name: "Cap", title: "Capacitance", unit: "µF", spot: "terminal", twoLead: true, deadOnly: true },
  { mode: "amps", mark: "A", name: "Clamp", title: "Clamp meter", unit: "A AC", spot: "clamp", twoLead: false, deadOnly: false },
  { mode: "microamps", mark: "µA", name: "µA", title: "Microamps DC (flame)", unit: "µA DC", spot: "probe", twoLead: false, deadOnly: false },
  { mode: "gas", mark: "w.c.", name: "Manometer", title: "Manometer", unit: "in. w.c.", spot: "port", twoLead: false, deadOnly: false },
  { mode: "pressure", mark: "psi", name: "Gauges", title: "Refrigerant gauges", unit: "psig", spot: "port", twoLead: false, deadOnly: false },
  { mode: "temperature", mark: "°F", name: "Temp", title: "Thermometer", unit: "°F", spot: "probe", twoLead: false, deadOnly: false },
  { mode: "code", mark: "Err", name: "Codes", title: "Read the board's lights", unit: "", spot: "readout", twoLead: false, deadOnly: false },
  { mode: "look", mark: "Look", name: "Closer", title: "Look closer", unit: "", spot: "look", twoLead: false, deadOnly: false },
];

const GAS_TAPS = new Set(["inlet", "manifold", "draft"]);
function testFor(mode: string, red: Point | null, black: Point | null): GpTest | null {
  if (!red) return null;
  const s = red.spot;
  if (mode === "volts" || mode === "ohms" || mode === "microfarads") return s.kind === "terminal" && black?.spot.kind === "terminal" ? { tool: mode, a: s.node, b: black.spot.node } : null;
  if (mode === "amps" && s.kind === "clamp") return { tool: "amps", wire: s.wire as never };
  if (mode === "gas" && s.kind === "port" && GAS_TAPS.has(s.port)) return { tool: "gas", tap: s.port as never };
  if (mode === "pressure" && s.kind === "port" && !GAS_TAPS.has(s.port)) return { tool: "pressure", port: s.port as never };
  if (mode === "microamps" && s.kind === "probe" && s.probe === "flameSensor") return { tool: "microamps" };
  if (mode === "temperature" && s.kind === "probe" && s.probe !== "flameSensor") return { tool: "temperature", probe: s.probe as never };
  if (mode === "code" && s.kind === "readout") return { tool: "code", item: s.item as "red" | "amber" };
  if (mode === "look" && s.kind === "look") return { tool: "look", item: s.item as never };
  return null;
}

const named = (node: string) => GP_POINTS.find((p) => p.spot.kind === "terminal" && p.spot.node === node);
const label = (pred: (p: Point) => boolean, fallback: string) => inSentence(GP_POINTS.find(pred)?.label ?? fallback);
function describeTest(t: GpTest): string {
  switch (t.tool) {
    case "volts":
    case "ohms":
    case "microfarads": {
      const a = named(t.a);
      const b = named(t.b);
      const what = t.tool === "volts" ? "Volts" : t.tool === "ohms" ? "Ohms, power off" : "Microfarads, power off";
      return a && b ? `${what}: ${pointName(a)} to ${pointName(b)}` : what;
    }
    case "amps":
      return `Clamp the ${label((p) => p.spot.kind === "clamp" && p.spot.wire === t.wire, "wire")}`;
    case "gas":
      return t.tap === "draft" ? "Manometer on the pressure switch tube" : t.tap === "inlet" ? "Manometer on the gas valve's inlet tap" : "Manometer on the gas valve's outlet (manifold) tap";
    case "microamps":
      return "Microamps in series with the flame sensor";
    case "pressure":
      return t.port === "suction" ? "Gauge on the suction port" : "Gauge on the liquid port";
    case "temperature":
      return `Temperature: ${label((p) => p.spot.kind === "probe" && p.spot.probe === t.probe, "the air")}`;
    case "code":
      return t.item === "red" ? "Read the board's red light" : "Read the board's amber light";
    case "look":
      return `Look at the ${label((p) => p.spot.kind === "look" && p.spot.item === t.item, "part")}`;
  }
}

function meaning(mode: string, value: number | string | null): string {
  if (typeof value !== "number") return "";
  if (mode === "volts") {
    const v = Math.abs(value);
    if (v > 200) return "240 volts between them";
    if (v > 100) return "120 volts between them";
    if (v > 18 && v < 32) return "24 volts between them";
    if (v < 2) return "No power, or the same on both";
    return "Not 24, 120 or 240. Find out why";
  }
  if (mode === "microfarads") return "Within 6 percent of the label is good";
  if (mode === "gas") return value < 0 ? "Draft (a vacuum) at the switch" : "Gas pressure";
  return "";
}

const BREAKER: ControlToggle<GpControls> = { id: "breaker", short: "Breaker", label: (c) => (c.breaker ? "Breaker on" : "Breaker off"), on: (c) => c.breaker, set: (c, on) => ({ ...c, breaker: on }) };
const CALL: ControlToggle<GpControls> = {
  id: "call",
  short: "Call",
  label: (c) => (c.call ? (c.mode === "heat" ? "Calling for heat" : "Calling for cooling") : "Thermostat off"),
  on: (c) => c.call,
  set: (c, on) => ({ ...c, call: on }),
};

/** What a tech does first for what the customer says (never the answer). */
const CODES: readonly { test: GpTest }[] = [{ test: { tool: "code", item: "red" } }, { test: { tool: "code", item: "amber" } }];
const WORKUP: readonly { test: GpTest }[] = [
  { test: { tool: "pressure", port: "suction" } }, { test: { tool: "temperature", probe: "suctionLine" } },
  { test: { tool: "pressure", port: "liquid" } }, { test: { tool: "temperature", probe: "liquidLine" } },
];
const ROUTINE: Partial<Record<GpSymptom, readonly { test: GpTest; controls?: (c: GpControls) => GpControls }[]>> = {
  noStartHeat: CODES, runsNoHeat: CODES, triesThenQuits: CODES, coldAirNonstop: CODES, noAirHeat: CODES, heatsThenQuits: CODES,
  blowsNotCold: CODES, coolsThenWarm: CODES,
  barelyCool: WORKUP, cantKeepUp: WORKUP, littleAirAtVents: WORKUP,
  // Running but buzzing: line voltage at the contactor first.
  coolsWithBuzz: [{ test: { tool: "volts", a: "CL1", b: "CL2" } }],
};

export const GP_KIT: LabKit<GpState, GpParts, GpControls, GpTest, GpSight, GpFault, GpDiagnosis> = {
  id: "gp",
  name: "Gas pack",
  noun: "gas pack",
  missing: "heat",
  pictures: "/marketing/hvac-lab/gp",
  views: GP_VIEWS,
  points: GP_POINTS,
  wires: GP_WIRES,
  tools: TOOLS,
  hintTests: GP_HINT_TESTS,
  testFor,
  read: takeGpReading,
  liveAcross: (s, t) => (t.tool === "ohms" || t.tool === "microfarads" ? isGpLiveAt(s, t.a, t.b) : false),
  volts: (s) => {
    const out: Record<string, number> = {};
    for (const [k, v] of gpPots(s)) out[k] = abs(v);
    return out;
  },
  describeTest,
  nearNodes: (spot) => {
    switch (spot.kind) {
      case "terminal":
        return [spot.node];
      case "clamp":
        return ({ compC: ["COMPC"], fanC: ["FANC"], inducer: ["IND1", "IND2"], blower: ["BLW1", "BLW2"] } as Record<string, NodeId[]>)[spot.wire] ?? [];
      case "port":
        return ({ inlet: ["GVM", "GVC"], manifold: ["GVM", "GVC"], draft: ["PS1", "PS2"], suction: ["LP1", "LP2"], liquid: ["HP1", "HP2"] } as Record<string, NodeId[]>)[spot.port] ?? [];
      case "probe":
        return spot.probe === "flameSensor" ? ["GVM"] : [];
      case "flame":
        return [];
      case "readout":
        return ["BR", "BC"];
      case "look":
        return ({ breaker: ["DL1", "DL2"], disconnect: ["DT1", "DT2"], flueHood: ["PS1", "PS2"], psHose: ["PS1", "PS2"], gasCock: ["GVM", "GVC"], contacts: ["CL1", "CT1"], statCable: ["BR", "BC"], electrode: ["GVM"], sensorRod: ["GVM"] } as Record<string, NodeId[]>)[spot.item] ?? [];
    }
  },
  phaseWords: (s, c) =>
    !c.breaker || !c.disconnect
      ? "Power off"
      : s.phase === "lockout" ? "Locked out"
        : s.phase === "limit" ? "Limit open"
          : s.flame ? (s.highFire ? "Heating, high fire" : "Heating, low fire")
            : s.phase === "trial" ? "Sparking"
              : s.phase === "prePurge" || s.phase === "interPurge" ? "Inducer purging"
                : s.compRunning ? "Cooling"
                  : c.call ? "Calling, not running" : "Thermostat off",
  meaning,
  controls: GP_CONTROLS,
  controlsFor: (f) => ({ ...GP_CONTROLS, ...f.day }),
  toggles: [
    BREAKER,
    { id: "disconnect", short: "Disconnect", label: (c) => (c.disconnect ? "Disconnect in" : "Disconnect pulled"), on: (c) => c.disconnect, set: (c, on) => ({ ...c, disconnect: on, lifted: on ? [] : c.lifted }) },
    CALL,
    { id: "fanOn", short: "Fan ON", label: (c) => (c.fanOn ? "Fan switch ON" : "Fan switch AUTO"), on: (c) => c.fanOn, set: (c, on) => ({ ...c, fanOn: on }) },
  ],
  call: CALL,
  withLifted: (c, wires) => ({ ...c, lifted: wires as GpControls["lifted"] }),
  // [M] A lockout resets when the thermostat call is removed; a tripped breaker needs the breaker.
  restartToggle: (s) => (s.tripped ? BREAKER : CALL),
  routine: (f) => ROUTINE[GP_SYMPTOM[f.answer]] ?? [],
  showFailing: true,
  // The caller has watched it for a few minutes (and the board's codes and the compressor's delay take that long).
  walkUp: 240,
  arrive: 0,
  powered: (c) => c.breaker && c.disconnect,
  working: (s) =>
    s.ctl.mode === "heat"
      ? s.flame && s.blowerRunning && readProbe(s, "supplyAir") > s.insideF + 18
      : s.compRunning && s.blowerRunning && readProbe(s, "supplyAir") < s.insideF - 12,
  workingWords: "It is running right.",
  signs: (s, showCodes) => [
    { name: "Inducer", on: s.inducerSpeed > 0.5, value: s.inducerSpeed > 0.5 ? "Running" : "Off", spin: s.inducerSpeed },
    { name: "Burners", on: s.flame, value: s.flame ? (s.highFire ? "High fire" : "Low fire") : s.sparking ? "Sparking" : "Off" },
    { name: "Blower", on: s.blowerRunning, value: s.blowerRunning ? "Running" : "Off", spin: s.blowerRunning ? 1 : 0 },
    { name: "Compressor", on: s.compRunning, value: s.compRunning ? "Running" : s.compStalled > 0.3 ? "Humming" : "Off" },
    { name: "Outdoor fan", on: s.fanRunning, value: s.fanRunning ? "Running" : "Off", spin: s.fanRunning ? 1 : 0 },
    { name: "Board light", on: s.red !== 0 && s.red !== "off", value: s.red === "off" ? "Off" : s.red === 0 ? "Steady" : showCodes ? `Flashes ${s.red}` : "Flashing", mono: showCodes && s.red !== 0 && s.red !== "off" },
  ],
  loops: ["inducer", "flame", "blower", "compressor", "condenserfan", "lockedhum"],
  soundMix: (s) => ({
    loops: {
      inducer: [s.inducerSpeed ** 2 * 0.38, 0.55 + s.inducerSpeed * 0.45],
      flame: [s.flame ? 0.38 : 0, 1],
      blower: [s.blowerRunning ? 0.3 : 0, 1],
      compressor: [s.compRunning ? 0.4 : 0, 1],
      condenserfan: [s.fanRunning ? 0.32 : 0, 1],
      lockedhum: [!s.compRunning && s.compStalled > 0.3 ? 0.2 : 0, 1],
    },
    relays: `${s.inducerOn}${s.valveOn}${s.blowerOut !== "off"}${s.contactClosed}`,
    click: s.contactClosed ? "contactor" : "relay",
    lit: s.flame,
  }),
  unit: GP_UNIT,
  evidence: GP_EVIDENCE,
  goodParts: GOOD_GP,
  faults: GP_FAULTS,
  cases: GP_CASES,
  sections: GP_SECTIONS,
  diagnoses: GP_DIAGNOSES,
  callNumber: gpCallNumber,
  faultForCall: (n) => GP_FAULTS[n - 1],
  faultById: gpFaultById,
  complaint: gpComplaint,
  customer: {
    caller: gpCallerFor,
    say: (f) => GP_SAY[f.id] ?? "",
    readBack: (words, f) => gpReadBack(words, f.answer),
    quick: ["No power", "Thermostat", "Draft", "Ignition", "Gas", "A safety", "Cooling", "Airflow", "Not sure yet"],
    repaired: (s) => `Repaired. It's running right: ${readProbe(s, "supplyAir").toFixed(0)}\u00b0F at the vents.`,
    thanksAsk: GP_THANKS_ASK,
    thanksDone: GP_THANKS_DONE,
    voiced: false,
  },
  lessonFor: () => null,
};
