/**
 * The walk-in's kit: the packaged walk-in refrigeration system (wi/*) presented through the shared `LabKit` contract.
 * Every call is a restaurant's walk-in freezer or cooler that isn't holding temperature. New on the bench here:
 * refrigeration on R-404A at freezer temperatures, a defrost system, and the box itself (its door, gasket and heaters).
 */
import { abs } from "@/shared/lib/hvac-lab/ac/phasor";
import { type NodeId, WI_CLAMPS, WI_WIRES, isWiLiveAt, wiPots } from "@/shared/lib/hvac-lab/wi/circuit";
import { WI_SAY, WI_SYMPTOM, WI_THANKS_ASK, WI_THANKS_DONE, type WiSymptom, wiCallerFor, wiComplaint, wiReadBack } from "@/shared/lib/hvac-lab/wi/customer";
import { WI_DIAGNOSES, WI_FAULTS, WI_SECTIONS, type WiDiagnosis, type WiFault, wiCallNumber, wiFaultById } from "@/shared/lib/hvac-lab/wi/faults";
import { type WiSight, type WiTest, WI_CASES, WI_EVIDENCE, WI_HINT_TESTS, WI_UNIT, takeWiReading } from "@/shared/lib/hvac-lab/wi/lab";
import { WI_POINTS, WI_VIEWS } from "@/shared/lib/hvac-lab/wi/points";
import { bubbleF, dewF } from "@/shared/lib/hvac-lab/wi/r404a";
import { type WiControls, type WiParts, type WiState, GOOD_WI, SETPOINT, WI_CONTROLS, bubblePsigOf } from "@/shared/lib/hvac-lab/wi/unit";
import { type ControlToggle, type LabKit, type Point, pointName, type Tool } from "@/shared/lib/hvac-lab/kit";

const TOOLS: readonly Tool[] = [
  { mode: "volts", mark: "V", name: "Volts", title: "AC volts", unit: "V AC", spot: "terminal", twoLead: true, deadOnly: false },
  { mode: "ohms", mark: "Ω", name: "Ohms", title: "Ohms", unit: "Ω", spot: "terminal", twoLead: true, deadOnly: true },
  { mode: "microfarads", mark: "µF", name: "Cap", title: "Capacitance", unit: "µF", spot: "terminal", twoLead: true, deadOnly: true },
  { mode: "amps", mark: "A", name: "Clamp", title: "Clamp meter", unit: "A AC", spot: "clamp", twoLead: false, deadOnly: false },
  { mode: "pressure", mark: "psi", name: "Gauges", title: "Refrigerant gauges", unit: "psig", spot: "port", twoLead: false, deadOnly: false },
  { mode: "temperature", mark: "°F", name: "Temp", title: "Thermometer", unit: "°F", spot: "probe", twoLead: false, deadOnly: false },
  { mode: "code", mark: "Err", name: "Display", title: "Read the controller", unit: "", spot: "readout", twoLead: false, deadOnly: false },
  { mode: "look", mark: "Look", name: "Closer", title: "Look closer", unit: "", spot: "look", twoLead: false, deadOnly: false },
];

function testFor(mode: string, red: Point | null, black: Point | null): WiTest | null {
  if (!red) return null;
  const s = red.spot;
  if (mode === "volts" || mode === "ohms" || mode === "microfarads") return s.kind === "terminal" && black?.spot.kind === "terminal" ? { tool: mode, a: s.node, b: black.spot.node } : null;
  if (mode === "amps" && s.kind === "clamp") return { tool: "amps", wire: s.wire as never };
  if (mode === "pressure" && s.kind === "port" && (s.port === "suction" || s.port === "discharge")) return { tool: "pressure", port: s.port };
  if (mode === "temperature" && s.kind === "probe") return { tool: "temperature", probe: s.probe as never };
  if (mode === "code" && s.kind === "readout") return { tool: "code", item: "display" };
  if (mode === "look" && s.kind === "look") return { tool: "look", item: s.item as never };
  return null;
}

const named = (node: string) => WI_POINTS.find((p) => p.spot.kind === "terminal" && p.spot.node === node);
const label = (pred: (p: Point) => boolean, fallback: string) => WI_POINTS.find(pred)?.label.toLowerCase() ?? fallback;
function describeTest(t: WiTest): string {
  switch (t.tool) {
    case "volts":
    case "ohms":
    case "microfarads": {
      const a = named(t.a);
      const b = named(t.b);
      const what = t.tool === "volts" ? "Volts" : t.tool === "ohms" ? "Ohms, power off" : "Capacitance, power off";
      return a && b ? `${what}: ${pointName(a)} to ${pointName(b)}` : what;
    }
    case "amps":
      return `Clamp ${WI_CLAMPS[t.wire]}`;
    case "pressure":
      return t.port === "suction" ? "Gauge on the suction port" : "Gauge on the discharge port";
    case "temperature":
      return `Temperature: ${label((p) => p.spot.kind === "probe" && p.spot.probe === t.probe, "the line")}`;
    case "code":
      return "Read the controller's display";
    case "look":
      return `Look at the ${label((p) => p.spot.kind === "look" && p.spot.item === t.item, "part")}`;
  }
}

function meaning(mode: string, value: number | string | null): string {
  if (typeof value !== "number") return "";
  if (mode === "volts") {
    const v = Math.abs(value);
    if (v > 190 && v < 225) return "208 volts: line to line";
    if (v > 225 && v < 300) return "Above line volts: a winding's back voltage";
    if (v > 105 && v < 135) return "120 volts: one leg to ground";
    if (v < 3) return "No power, or the same on both";
    return "Not 120 or 208. Find out why";
  }
  return "";
}

const BREAKER: ControlToggle<WiControls> = { id: "breaker", short: "Breaker", label: (c) => (c.breaker ? "Breaker on" : "Breaker off"), on: (c) => c.breaker, set: (c, on) => ({ ...c, breaker: on }) };
const DEFROST: ControlToggle<WiControls> = {
  id: "manualDefrost", short: "Defrost", label: (c) => (c.manualDefrost ? "Manual defrost started" : "Start a manual defrost"), on: (c) => c.manualDefrost, set: (c, on) => ({ ...c, manualDefrost: on }),
};

/** What a tech does first for what the caller says (never the answer). */
const DISPLAY: { test: WiTest } = { test: { tool: "code", item: "display" } };
const BOX: { test: WiTest } = { test: { tool: "temperature", probe: "boxAir" } };
const GAUGES: readonly { test: WiTest }[] = [
  { test: { tool: "pressure", port: "suction" } }, { test: { tool: "temperature", probe: "suctionLine" } },
  { test: { tool: "pressure", port: "discharge" } }, { test: { tool: "temperature", probe: "liquidLine" } },
];
const ROUTINE: Partial<Record<WiSymptom, readonly { test: WiTest }[]>> = {
  warmQuiet: [DISPLAY, BOX],
  clicking: [DISPLAY],
  iced: [DISPLAY, BOX],
  codes: [DISPLAY],
  waterFloor: [DISPLAY],
  noAir: [DISPLAY, BOX],
  cutsOut: [DISPLAY, ...GAUGES],
  runsWarm: [DISPLAY, BOX, ...GAUGES],
  frostyDoor: [DISPLAY, { test: { tool: "look", item: "door" } }, { test: { tool: "look", item: "gasket" } }],
  doorSticks: [DISPLAY, { test: { tool: "look", item: "doorFrame" } }],
};

const working = (s: WiState) =>
  s.line && !s.alarms.some((a) => a === "E0" || a === "E1" || a === "Ed") && s.ice < 0.5 && s.drainIce < 0.6 &&
  (s.phase === "satisfied" || (s.compRunning && s.evapFans && s.condFan && s.superheat < 15 && bubblePsigOf(s) < 380));

export const WI_KIT: LabKit<WiState, WiParts, WiControls, WiTest, WiSight, WiFault, WiDiagnosis> = {
  id: "wi",
  name: "Walk-in cooler and freezer",
  noun: "walk-in",
  missing: "cold",
  pictures: "/marketing/hvac-lab/wi",
  views: WI_VIEWS,
  points: WI_POINTS,
  wires: WI_WIRES,
  tools: TOOLS,
  hintTests: WI_HINT_TESTS,
  testFor,
  read: takeWiReading,
  liveAcross: (s, t) => (t.tool === "ohms" || t.tool === "microfarads" ? isWiLiveAt(s, t.a, t.b) : false),
  volts: (s) => {
    const out: Record<string, number> = {};
    for (const [k, v] of wiPots(s)) out[k] = abs(v);
    return out;
  },
  describeTest,
  nearNodes: (spot) => {
    switch (spot.kind) {
      case "terminal":
        return [spot.node];
      case "clamp":
        return ({ line: ["TB1"], common: ["CMC"], condFan: ["CF1"], evapFan: ["EF1"], heaters: ["DH"] } as Record<string, NodeId[]>)[spot.wire] ?? [];
      case "port":
      case "probe":
      case "flame":
        return [];
      case "readout":
        return ["K1", "K2", "K3"];
      case "look":
        return ({ breakerPanel: ["BL1", "BL2"], evapFan: ["EF1", "EF2"], condFan: ["CF1", "CF2"], startCap: ["SCA", "SCB"], defrostProbe: ["S2", "GN"], drainLine: ["DR1", "DR2"], doorFrame: ["DF1", "DF2"] } as Record<string, NodeId[]>)[spot.item] ?? [];
    }
  },
  phaseWords: (s) =>
    !s.line ? "No power"
      : s.phase === "defrost" || s.phase === "startupDefrost" ? "Defrosting"
        : s.phase === "drip" ? "Dripping after defrost"
          : s.phase === "fanDelay" ? "Fan delay after defrost"
            : s.phase === "satisfied" ? "Satisfied" : s.compRunning ? "Cooling" : s.stalled > 0 ? "Compressor trying to start" : "Calling, compressor off",
  meaning,
  controls: WI_CONTROLS,
  controlsFor: (f) => ({ ...WI_CONTROLS, ...f.day }),
  toggles: [BREAKER, DEFROST],
  call: BREAKER,
  withLifted: (c, wires) => ({ ...c, lifted: wires as WiControls["lifted"] }),
  restartToggle: () => BREAKER,
  routine: (f) => ROUTINE[WI_SYMPTOM[f.answer]] ?? [],
  showFailing: true,
  wordTokens: (steps, at) => {
    const num = (i: number) => {
      const v = steps[i]?.seen.at(-1)?.value;
      return typeof v === "number" ? v : NaN;
    };
    const lastPort = (port: string) => {
      for (let i = at; i >= 0; i -= 1) if ((steps[i].test as WiTest).tool === "pressure" && (steps[i].test as { port?: string }).port === port) return num(i);
      return NaN;
    };
    const r = (x: number) => (Number.isFinite(x) ? String(Math.round(x)) : "?");
    const t = steps[at]?.test as WiTest | undefined;
    const v = at >= 0 ? num(at) : NaN;
    const sat = t?.tool === "pressure" ? (t.port === "suction" ? dewF(v) : bubbleF(v)) : NaN;
    return {
      v: r(v),
      sat: r(sat),
      satSuction: r(dewF(lastPort("suction"))),
      satLiquid: r(bubbleF(lastPort("discharge"))),
      sh: r(v - dewF(lastPort("suction"))),
      sc: r(bubbleF(lastPort("discharge")) - v),
    };
  },
  // The kitchen walks the tech back to the walk-in.
  walkUp: 60,
  arrive: 0,
  powered: (c) => c.breaker,
  working,
  workingWords: "It is cooling right.",
  signs: (s, showCodes) => [
    {
      name: "Display", on: s.line,
      value: !s.line ? "Dark" : showCodes ? (s.alarms.includes("E0") ? "E0" : `${Math.round(s.boxF)}\u00b0F${s.alarms.length ? ` ${s.alarms.join(" ")}` : ""}`) : s.alarms.length ? "Flashing" : "Lit",
      mono: showCodes && s.line,
    },
    { name: "Compressor", on: s.compRunning, value: s.compRunning ? "Running" : s.stalled > 0 ? "Humming" : "Off" },
    { name: "Condenser fan", on: s.condFan, value: s.condFan ? "Running" : "Off", spin: s.condFan ? 1 : 0 },
    { name: "Evaporator fan", on: s.evapFans, value: s.evapFans ? "Running" : "Off", spin: s.evapFans ? 1 : 0 },
    { name: "Defrost", on: s.defrostOut, value: s.defrostOut ? "On" : "Off" },
    { name: "Box", on: false, value: `${Math.round(s.boxF)}\u00b0F (set ${SETPOINT[s.box]}\u00b0F)`, mono: true },
  ],
  loops: ["compressor", "condenserfan", "blower", "lockedhum"],
  soundMix: (s) => ({
    loops: {
      compressor: [s.compRunning ? 0.3 : 0, 1],
      condenserfan: [s.condFan ? 0.18 : 0, 1],
      blower: [s.evapFans ? 0.12 : 0, 1.3],
      lockedhum: [s.stalled > 0.3 ? 0.26 : 0, 1],
    },
    relays: `${s.compClosed}${s.fanOut}${s.defrostOut}`,
    click: "contactor",
    lit: false,
  }),
  unit: WI_UNIT,
  evidence: WI_EVIDENCE,
  goodParts: GOOD_WI,
  faults: WI_FAULTS,
  cases: WI_CASES,
  sections: WI_SECTIONS,
  diagnoses: WI_DIAGNOSES,
  callNumber: wiCallNumber,
  faultForCall: (n) => WI_FAULTS[n - 1],
  faultById: wiFaultById,
  complaint: wiComplaint,
  customer: {
    caller: wiCallerFor,
    say: (f) => WI_SAY[f.id] ?? "",
    readBack: (words, f) => wiReadBack(words, f.answer),
    quick: ["Power", "Controller", "Compressor starting", "Defrost", "Airflow", "The door", "Refrigerant", "Condenser", "Not sure yet"],
    repaired: (s) => `Repaired. It's cooling right: the box at ${Math.round(s.boxF)}\u00b0F and coming down, the coil clear.`,
    thanksAsk: WI_THANKS_ASK,
    thanksDone: WI_THANKS_DONE,
    voiced: false,
  },
  lessonFor: () => null,
};
