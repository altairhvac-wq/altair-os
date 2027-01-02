/**
 * The chiller plant's kit: the water-cooled centrifugal chiller plant (ch/*) presented through the shared `LabKit`
 * contract. Every call is the chiller plant of a hospital, a school or an office building. New on the bench here: 480 V
 * three phase through a variable speed drive, a controller that sequences pumps, oil and guide vanes before it starts,
 * the water side (flow, approaches, pressure drops), and a cooling tower.
 */
import { abs } from "@/shared/lib/hvac-lab/ac/phasor";
import { type NodeId, CH_CLAMPS, CH_WIRES, chPots, isChLiveAt } from "@/shared/lib/hvac-lab/ch/circuit";
import { CH_SAY, CH_SYMPTOM, CH_THANKS_ASK, CH_THANKS_DONE, type ChSymptom, chCallerFor, chComplaint, chReadBack } from "@/shared/lib/hvac-lab/ch/customer";
import { CH_DIAGNOSES, CH_FAULTS, CH_SECTIONS, type ChDiagnosis, type ChFault, chCallNumber, chDayControls, chFaultById } from "@/shared/lib/hvac-lab/ch/faults";
import { type ChSight, type ChTest, CH_CASES, CH_EVIDENCE, CH_HINT_TESTS, CH_UNIT, takeChReading } from "@/shared/lib/hvac-lab/ch/lab";
import { CH_POINTS, CH_VIEWS } from "@/shared/lib/hvac-lab/ch/points";
import { satF } from "@/shared/lib/hvac-lab/ch/r134a";
import { type ChControls, type ChParts, type ChState, CH_CONTROLS, GOOD_CH, chSetpoint } from "@/shared/lib/hvac-lab/ch/unit";
import { type ControlToggle, type LabKit, type Point, pointName, type Tool, inSentence } from "@/shared/lib/hvac-lab/kit";

const TOOLS: readonly Tool[] = [
  { mode: "volts", mark: "V", name: "Volts", title: "AC volts", unit: "V AC", spot: "terminal", twoLead: true, deadOnly: false },
  { mode: "vdc", mark: "V=", name: "DC", title: "DC volts", unit: "V DC", spot: "terminal", twoLead: true, deadOnly: false },
  { mode: "ohms", mark: "Ω", name: "Ohms", title: "Ohms", unit: "Ω", spot: "terminal", twoLead: true, deadOnly: true },
  { mode: "amps", mark: "A", name: "Clamp", title: "Clamp meter", unit: "A AC", spot: "clamp", twoLead: false, deadOnly: false },
  { mode: "pressure", mark: "psi", name: "Gauges", title: "Gauges", unit: "psi", spot: "port", twoLead: false, deadOnly: false },
  { mode: "temperature", mark: "°F", name: "Temp", title: "Thermometer", unit: "°F", spot: "probe", twoLead: false, deadOnly: false },
  { mode: "code", mark: "Err", name: "Screen", title: "Read the controller", unit: "", spot: "readout", twoLead: false, deadOnly: false },
  { mode: "look", mark: "Look", name: "Closer", title: "Look closer", unit: "", spot: "look", twoLead: false, deadOnly: false },
];

const PORTS = ["evap", "cond", "oil", "evapWater", "condWater"] as const;
function testFor(mode: string, red: Point | null, black: Point | null): ChTest | null {
  if (!red) return null;
  const s = red.spot;
  if (mode === "volts" || mode === "vdc" || mode === "ohms") return s.kind === "terminal" && black?.spot.kind === "terminal" ? { tool: mode, a: s.node, b: black.spot.node } : null;
  if (mode === "amps" && s.kind === "clamp") return { tool: "amps", wire: s.wire as never };
  if (mode === "pressure" && s.kind === "port" && (PORTS as readonly string[]).includes(s.port)) return { tool: "pressure", port: s.port as (typeof PORTS)[number] };
  if (mode === "temperature" && s.kind === "probe") return { tool: "temperature", probe: s.probe as never };
  if (mode === "code" && s.kind === "readout") return { tool: "code", item: "display" };
  if (mode === "look" && s.kind === "look") return { tool: "look", item: s.item as never };
  return null;
}

const named = (node: string) => CH_POINTS.find((p) => p.spot.kind === "terminal" && p.spot.node === node);
const label = (pred: (p: Point) => boolean, fallback: string) => inSentence(CH_POINTS.find(pred)?.label ?? fallback);
const PORT_WORDS: Readonly<Record<string, string>> = {
  evap: "Gauge on the evaporator", cond: "Gauge on the condenser", oil: "Oil pressure (net, over the sump)",
  evapWater: "Pressure drop across the evaporator (water)", condWater: "Pressure drop across the condenser (water)",
};
function describeTest(t: ChTest): string {
  switch (t.tool) {
    case "volts":
    case "vdc":
    case "ohms": {
      const a = named(t.a);
      const b = named(t.b);
      const what = t.tool === "volts" ? "Volts" : t.tool === "vdc" ? "DC volts" : "Ohms, power off";
      return a && b ? `${what}: ${pointName(a)} to ${pointName(b)}` : what;
    }
    case "amps":
      return `Clamp ${CH_CLAMPS[t.wire]}`;
    case "pressure":
      return PORT_WORDS[t.port] ?? "Gauge";
    case "temperature":
      return `Temperature: ${label((p) => p.spot.kind === "probe" && p.spot.probe === t.probe, "the water")}`;
    case "code":
      return "Read the controller's screen";
    case "look":
      return `Look at the ${label((p) => p.spot.kind === "look" && p.spot.item === t.item, "part")}`;
  }
}

function meaning(mode: string, value: number | string | null): string {
  if (typeof value !== "number") return "";
  const v = Math.abs(value);
  if (mode === "volts") {
    if (v > 440 && v < 510) return "480 volts: phase to phase";
    if (v > 380 && v <= 440) return "Low for 480: the supply is sagging";
    if (v > 255 && v < 300) return "277 volts: one phase to ground";
    if (v > 105 && v < 135) return "120 volts: the control circuit";
    if (v > 20 && v < 28) return "24 volts: the controller's inputs";
    if (v < 3) return "No power, or the same on both";
    return "Not 480, 277, 120 or 24. Find out why";
  }
  if (mode === "vdc") {
    if (v > 4.8 && v < 5.2) return "5 volts: the transducer's supply";
    if (v > 0.45 && v < 4.55) return "A live transducer signal (0.5 to 4.5 V)";
    if (v < 0.05) return "Nothing: no signal";
  }
  return "";
}

const DISCONNECT: ControlToggle<ChControls> = {
  id: "disconnect", short: "Main breaker", label: (c) => (c.disconnect ? "Main breaker on" : "Main breaker off"), on: (c) => c.disconnect, set: (c, on) => ({ ...c, disconnect: on }),
};
const RUN: ControlToggle<ChControls> = { id: "run", short: "Run", label: (c) => (c.run ? "Controller set to run" : "Controller stopped"), on: (c) => c.run, set: (c, on) => ({ ...c, run: on }) };
const RESET: ControlToggle<ChControls> = { id: "reset", short: "Reset", label: (c) => (c.reset ? "Alarms reset" : "Reset the alarms"), on: (c) => c.reset, set: (c, on) => ({ ...c, reset: on }) };

/** What a tech does first for what the caller says (never the answer). */
const SCREEN: { test: ChTest } = { test: { tool: "code", item: "display" } };
const WATER: readonly { test: ChTest }[] = [
  { test: { tool: "temperature", probe: "ecw" } }, { test: { tool: "temperature", probe: "lcw" } },
  { test: { tool: "temperature", probe: "ecdw" } }, { test: { tool: "temperature", probe: "lcdw" } },
  { test: { tool: "pressure", port: "evap" } }, { test: { tool: "pressure", port: "cond" } },
];
const ROUTINE: Partial<Record<ChSymptom, readonly { test: ChTest }[]>> = {
  wontStart: [SCREEN],
  waiting: [SCREEN],
  runsThenTrips: [SCREEN, ...WATER],
  runsWarm: [SCREEN, ...WATER],
  warning: [SCREEN, ...WATER],
};

/** Working: power and control, no alarm, the compressor running, the chilled water near its setpoint and the head sane. */
const working = (s: ChState) => s.control && s.alarms.length === 0 && s.compRunning && s.lcw < chSetpoint(s.ctl) + 3 && s.condSatF < 105;

export const CH_KIT: LabKit<ChState, ChParts, ChControls, ChTest, ChSight, ChFault, ChDiagnosis> = {
  id: "ch",
  name: "Chiller plant",
  noun: "chiller plant",
  missing: "cooling",
  pictures: "/marketing/hvac-lab/ch/v2",
  views: CH_VIEWS,
  points: CH_POINTS,
  wires: CH_WIRES,
  tools: TOOLS,
  hintTests: CH_HINT_TESTS,
  testFor,
  read: takeChReading,
  liveAcross: (s, t) => (t.tool === "ohms" ? isChLiveAt(s, t.a, t.b) : false),
  volts: (s) => {
    const out: Record<string, number> = {};
    for (const [k, v] of chPots(s)) out[k] = abs(v);
    return out;
  },
  describeTest,
  nearNodes: (spot) => {
    switch (spot.kind) {
      case "terminal":
        return [spot.node];
      case "clamp":
        return ({ motorA: ["T1"], motorC: ["T3"], chwPump: ["PC1"], cwPump: ["PD1"], towerFan: ["TW1", "TL1"], oilPump: ["OP1"], oilHeater: ["OH1"] } as Record<string, NodeId[]>)[spot.wire] ?? [];
      case "port":
      case "probe":
      case "flame":
        return [];
      case "readout":
        return ["OCP", "ODP", "OOP"];
      case "look":
        return ({ feeder: ["ML1", "DL1"], ctrlFuse: ["F1A", "F1B"], chwPump: ["PC1", "PC2"], cwPump: ["PD1", "PD2"], oilPump: ["OP1", "OP2"], towerFan: ["TW1", "TW2", "TL1", "TL2"], oilSump: ["OH1", "OH2"], lcwSensor: ["LW1", "LW2"], transducer: ["ETS", "ETG"] } as Record<string, NodeId[]>)[spot.item] ?? [];
    }
  },
  phaseWords: (s) =>
    !s.line ? "No power"
      : !s.control ? "No control power"
        : s.phase === "tripped" ? "Tripped on an alarm"
          : s.phase === "running" ? (s.override ? "Running, holding back" : "Running")
            : s.phase === "starting" ? "Starting the compressor"
              : s.phase === "pumps" ? "Pumps on, proving flow"
                : s.phase === "oil" || s.phase === "prelube" ? "Oil pump on"
                  : s.phase === "vanes" ? "Closing the guide vanes"
                    : s.phase === "prestart" ? "Prestart checks"
                      : s.phase === "softStop" ? "Stopping"
                        : s.phase === "postlube" ? "Post-lube"
                          : s.phase === "timeout" ? "Waiting out its restart timer" : "Off",
  meaning,
  controls: CH_CONTROLS,
  controlsFor: (f) => chDayControls(f),
  toggles: [DISCONNECT, RUN, RESET],
  call: RUN,
  withLifted: (c, wires) => ({ ...c, lifted: wires as ChControls["lifted"] }),
  restartToggle: () => RESET,
  routine: (f) => ROUTINE[CH_SYMPTOM[f.answer]] ?? [],
  showFailing: true,
  wordTokens: (steps, at) => {
    const num = (i: number) => {
      const v = steps[i]?.seen.at(-1)?.value;
      return typeof v === "number" ? v : NaN;
    };
    const r = (x: number) => (Number.isFinite(x) ? String(Math.round(x)) : "?");
    const t = steps[at]?.test as ChTest | undefined;
    const v = at >= 0 ? num(at) : NaN;
    const sat = t?.tool === "pressure" && (t.port === "evap" || t.port === "cond") ? satF(v) : NaN;
    return { v: r(v), sat: r(sat) };
  },
  // The building engineer walks the tech down to the plant room.
  walkUp: 90,
  arrive: 0,
  powered: (c) => c.disconnect,
  working,
  workingWords: "It is running and holding the chilled water.",
  signs: (s, showCodes) => [
    {
      name: "Screen", on: s.control,
      value: !s.control ? "Dark" : showCodes ? (s.alarms.length ? s.alarms.join(" ") : `${Math.round(s.lcw)}\u00b0F`) : s.alarms.length ? "Alarm" : "Lit",
      mono: showCodes && s.control,
    },
    { name: "Compressor", on: s.compRunning, value: s.compRunning ? `Running ${Math.round(s.amps)}%` : "Off" },
    { name: "CHW pump", on: s.chwFlow > 0, value: s.chwFlow > 0 ? "Running" : "Off", spin: s.chwFlow > 0 ? 1 : 0 },
    { name: "CW pump", on: s.cwFlow > 0, value: s.cwFlow > 0 ? "Running" : "Off", spin: s.cwFlow > 0 ? 1 : 0 },
    { name: "Tower fan", on: s.towerHigh || s.towerLow, value: s.towerHigh ? "High" : s.towerLow ? "Low" : "Off", spin: s.towerHigh ? 1 : s.towerLow ? 0.5 : 0 },
  ],
  loops: ["compressor", "blower"],
  soundMix: (s) => ({
    loops: {
      compressor: [s.compRunning ? 0.22 + 0.12 * Math.min(1, s.amps / 100) : 0, 0.7],
      blower: [s.chwFlow > 0 || s.cwFlow > 0 ? 0.1 : 0, 0.8],
    },
    relays: `${s.chwPumpOut}${s.cwPumpOut}${s.oilPumpOut}${s.compOut}`,
    click: "contactor",
    lit: false,
  }),
  unit: CH_UNIT,
  evidence: CH_EVIDENCE,
  goodParts: GOOD_CH,
  faults: CH_FAULTS,
  cases: CH_CASES,
  sections: CH_SECTIONS,
  diagnoses: CH_DIAGNOSES,
  callNumber: chCallNumber,
  faultForCall: (n) => CH_FAULTS[n - 1],
  faultById: chFaultById,
  complaint: chComplaint,
  customer: {
    caller: chCallerFor,
    say: (f) => CH_SAY[f.id] ?? "",
    readBack: (words, f) => chReadBack(words, f.answer),
    quick: ["Power", "Controls", "Water flow", "The tower", "Refrigerant", "Oil", "Sensors", "Not sure yet"],
    repaired: (s) => `Repaired. It's running and holding: the chilled water at ${Math.round(s.lcw)}\u00b0F and coming down.`,
    thanksAsk: CH_THANKS_ASK,
    thanksDone: CH_THANKS_DONE,
    voiced: false,
  },
  lessonFor: () => null,
};
