/**
 * The rooftop unit's kit: the 40-ton rooftop (rt/*) presented through the shared `LabKit` contract. Every call is a
 * cooling day at a library or an office building. New on the bench here: three-phase volts, DC volts on the economizer
 * actuator, a manometer for duct static and the drops across the filters and the coil, and the controller's display
 * and alarm history.
 */
import { abs } from "@/shared/lib/hvac-lab/ac/phasor";
import { type NodeId, RT_WIRES, isRtLiveAt, rtPots } from "@/shared/lib/hvac-lab/rt/circuit";
import { RT_SAY, RT_SYMPTOM, RT_THANKS_ASK, RT_THANKS_DONE, type RtSymptom, rtCallerFor, rtComplaint, rtReadBack } from "@/shared/lib/hvac-lab/rt/customer";
import { RT_DIAGNOSES, RT_FAULTS, RT_SECTIONS, type RtDiagnosis, type RtFault, rtCallNumber, rtFaultById } from "@/shared/lib/hvac-lab/rt/faults";
import { type RtSight, type RtTest, RT_CASES, RT_EVIDENCE, RT_HINT_TESTS, RT_UNIT, modeWords, takeRtReading } from "@/shared/lib/hvac-lab/rt/lab";
import { RT_POINTS, RT_VIEWS } from "@/shared/lib/hvac-lab/rt/points";
import { type RtControls, type RtParts, type RtState, GOOD_RT, RT_CONTROLS } from "@/shared/lib/hvac-lab/rt/unit";
import { type ControlToggle, type LabKit, type Point, pointName, type Tool, inSentence } from "@/shared/lib/hvac-lab/kit";

const TOOLS: readonly Tool[] = [
  { mode: "volts", mark: "V", name: "Volts", title: "AC volts", unit: "V AC", spot: "terminal", twoLead: true, deadOnly: false },
  { mode: "dcVolts", mark: "V⎓", name: "DC volts", title: "DC volts", unit: "V DC", spot: "terminal", twoLead: true, deadOnly: false },
  { mode: "ohms", mark: "Ω", name: "Ohms", title: "Ohms", unit: "Ω", spot: "terminal", twoLead: true, deadOnly: true },
  { mode: "amps", mark: "A", name: "Clamp", title: "Clamp meter", unit: "A AC", spot: "clamp", twoLead: false, deadOnly: false },
  { mode: "pressure", mark: "psi", name: "Gauges", title: "Refrigerant gauges", unit: "psig", spot: "port", twoLead: false, deadOnly: false },
  { mode: "static", mark: "w.c.", name: "Manometer", title: "Manometer", unit: "in. w.c.", spot: "port", twoLead: false, deadOnly: false },
  { mode: "temperature", mark: "°F", name: "Temp", title: "Thermometer", unit: "°F", spot: "probe", twoLead: false, deadOnly: false },
  { mode: "code", mark: "Err", name: "Screens", title: "Read the screen", unit: "", spot: "readout", twoLead: false, deadOnly: false },
  { mode: "look", mark: "Look", name: "Closer", title: "Look closer", unit: "", spot: "look", twoLead: false, deadOnly: false },
];

const GAUGE_PORTS = new Set(["suction", "discharge"]);
function testFor(mode: string, red: Point | null, black: Point | null): RtTest | null {
  if (!red) return null;
  const s = red.spot;
  if (mode === "volts" || mode === "ohms" || mode === "dcVolts") return s.kind === "terminal" && black?.spot.kind === "terminal" ? { tool: mode, a: s.node, b: black.spot.node } : null;
  if (mode === "amps" && s.kind === "clamp") return { tool: "amps", wire: s.wire as never };
  if (mode === "pressure" && s.kind === "port" && GAUGE_PORTS.has(s.port)) return { tool: "pressure", port: s.port as never };
  if (mode === "static" && s.kind === "port" && !GAUGE_PORTS.has(s.port)) return { tool: "static", port: s.port as never };
  if (mode === "temperature" && s.kind === "probe") return { tool: "temperature", probe: s.probe as never };
  if (mode === "code" && s.kind === "readout") return { tool: "code", item: s.item as never };
  if (mode === "look" && s.kind === "look") return { tool: "look", item: s.item as never };
  return null;
}

const named = (node: string) => RT_POINTS.find((p) => p.spot.kind === "terminal" && p.spot.node === node);
const label = (pred: (p: Point) => boolean, fallback: string) => inSentence(RT_POINTS.find(pred)?.label ?? fallback);
/** "the supply fan belt", but "compressor 1's contactor": a numbered part takes no "the". */
const the = (words: string) => (/^(compressor|condenser fan) \d/.test(words) ? words : `the ${words}`);
function describeTest(t: RtTest): string {
  switch (t.tool) {
    case "volts":
    case "dcVolts":
    case "ohms": {
      const a = named(t.a);
      const b = named(t.b);
      const what = t.tool === "volts" ? "Volts" : t.tool === "dcVolts" ? "DC volts" : "Ohms, power off";
      return a && b ? `${what}: ${pointName(a)} to ${pointName(b)}` : what;
    }
    case "amps":
      return `Clamp ${the(label((p) => p.spot.kind === "clamp" && p.spot.wire === t.wire, "wire"))}`;
    case "pressure":
      return t.port === "suction" ? "Gauge on the suction port" : "Gauge on the discharge port";
    case "static":
      return t.port === "duct" ? "Manometer in the supply duct" : t.port === "acrossFilters" ? "Manometer across the filters" : "Manometer across the coil";
    case "temperature":
      return `Temperature: ${label((p) => p.spot.kind === "probe" && p.spot.probe === t.probe, "the line")}`;
    case "code":
      return `Read ${the(label((p) => p.spot.kind === "readout" && p.spot.item === t.item, "screen"))}`;
    case "look":
      return `Look at ${the(label((p) => p.spot.kind === "look" && p.spot.item === t.item, "part"))}`;
  }
}

function meaning(mode: string, value: number | string | null): string {
  if (typeof value !== "number") return "";
  if (mode === "volts") {
    const v = Math.abs(value);
    if (v > 190 && v < 230) return "208 volts: two legs";
    if (v > 105 && v < 135) return "120 volts: one leg to ground";
    if (v > 18 && v < 32) return "24 volts between them";
    if (v < 2) return "No power, or the same on both";
    return "Not 24, 120 or 208. Find out why";
  }
  if (mode === "dcVolts") return value >= 1.8 && value <= 10.2 ? `About ${Math.round(((value - 2) / 8) * 100)}% open` : "";
  return "";
}

const DISCONNECT: ControlToggle<RtControls> = { id: "disconnect", short: "Disconnect", label: (c) => (c.disconnect ? "Disconnect on" : "Disconnect off"), on: (c) => c.disconnect, set: (c, on) => ({ ...c, disconnect: on }) };
const BREAKER: ControlToggle<RtControls> = { id: "xfmrBreaker", short: "24 V breaker", label: (c) => (c.xfmrBreaker ? "24 V breaker in" : "24 V breaker out"), on: (c) => c.xfmrBreaker, set: (c, on) => ({ ...c, xfmrBreaker: on }) };
const OCCUPIED: ControlToggle<RtControls> = { id: "occupied", short: "Occupied", label: (c) => (c.occupied ? "Building occupied" : "Building unoccupied"), on: (c) => c.occupied, set: (c, on) => ({ ...c, occupied: on }) };

/** What a tech does first for what the caller says (never the answer). */
const DISPLAY: { test: RtTest } = { test: { tool: "code", item: "display" } };
const HISTORY: { test: RtTest } = { test: { tool: "code", item: "history" } };
const ROUTINE: Partial<Record<RtSymptom, readonly { test: RtTest }[]>> = {
  noAir: [DISPLAY],
  warmAir: [DISPLAY],
  weakAir: [DISPLAY, HISTORY],
  roaring: [DISPLAY],
  cantKeepUp: [DISPLAY, { test: { tool: "pressure", port: "suction" } }, { test: { tool: "pressure", port: "discharge" } }],
  onAndOff: [DISPLAY, HISTORY],
  energy: [DISPLAY, { test: { tool: "temperature", probe: "mixedAir" } }],
  alarmRunning: [DISPLAY],
};

export const RT_KIT: LabKit<RtState, RtParts, RtControls, RtTest, RtSight, RtFault, RtDiagnosis> = {
  id: "rt",
  name: "Rooftop unit",
  noun: "rooftop unit",
  missing: "cooling",
  pictures: "/marketing/hvac-lab/rt",
  views: RT_VIEWS,
  points: RT_POINTS,
  wires: RT_WIRES,
  tools: TOOLS,
  hintTests: RT_HINT_TESTS,
  testFor,
  read: takeRtReading,
  liveAcross: (s, t) => (t.tool === "ohms" ? isRtLiveAt(s, t.a, t.b) : false),
  volts: (s) => {
    const out: Record<string, number> = {};
    for (const [k, v] of rtPots(s)) out[k] = abs(v);
    return out;
  },
  describeTest,
  nearNodes: (spot) => {
    switch (spot.kind) {
      case "terminal":
        return [spot.node];
      case "clamp":
        if (/^c[123]T[123]$/.test(spot.wire)) return [`K${spot.wire[1]}T${spot.wire[3]}`];
        return spot.wire === "fan1" ? ["F1T1"] : spot.wire === "fan2" ? ["F2T1"] : spot.wire === "motor" ? ["MU"] : spot.wire === "driveIn" ? ["VU"] : ["DT1"];
      case "port":
        return [];
      case "probe":
        return [];
      case "flame":
        return [];
      case "readout":
        return spot.item === "phaseMonitor" ? ["DT1", "DT2", "DT3"] : spot.item === "drive" ? ["VU", "VV", "VW"] : ["XB", "XC"];
      case "look":
        return ({ contactor1: ["C1T1"], contactor2: ["C2T1"], contactor3: ["C3T1"], comp1Box: ["K1T1"], comp2Box: ["K2T1"], comp3Box: ["K3T1"], fan1: ["F1T1"], harness: ["A24"], outdoorDamper: ["AY", "AU"] } as Record<string, NodeId[]>)[spot.item] ?? [];
    }
  },
  phaseWords: (s) => (!s.line ? "No power" : !s.control ? "Controller dark" : s.phase === "booting" ? "Controller starting" : modeWords(s)),
  meaning,
  controls: RT_CONTROLS,
  controlsFor: (f) => ({ ...RT_CONTROLS, ...f.day }),
  toggles: [DISCONNECT, BREAKER, OCCUPIED],
  call: OCCUPIED,
  withLifted: (c, wires) => ({ ...c, lifted: wires as RtControls["lifted"] }),
  // [M] Power-up clears every diagnostic: a lockout is reset by cycling the disconnect (or the 24 V breaker after a trip).
  restartToggle: (s) => (s.xfmrTripped ? BREAKER : s.diags.length ? DISCONNECT : OCCUPIED),
  routine: (f) => ROUTINE[RT_SYMPTOM[f.answer]] ?? [],
  showFailing: true,
  // The building has been warm a while when the tech gets up on the roof.
  walkUp: 1200,
  arrive: 0,
  powered: (c) => c.disconnect,
  working: (s) => s.phase === "running" && s.fanRunning && s.air > 0.6 && s.diags.length === 0 && (Object.values(s.running).some(Boolean) || s.econ) && s.dischargeAir < s.insideF - 12 && s.ductStatic < 2.4,
  workingWords: "It is cooling right.",
  signs: (s, showCodes) => [
    { name: "Controller", on: s.control, value: !s.control ? "Dark" : s.diags.length ? (showCodes ? `${s.diags.length} alarm${s.diags.length > 1 ? "s" : ""}` : "Alarm") : s.phase === "booting" ? "Starting" : "OK", mono: false },
    { name: "Supply fan", on: s.fanRunning, value: s.fanRunning ? `${Math.round(s.hz)} Hz` : "Off", spin: s.fanRunning ? s.hz / 60 : 0, mono: s.fanRunning },
    { name: "Compressors", on: Object.values(s.running).some(Boolean), value: `${Object.values(s.running).filter(Boolean).length} of 3`, mono: true },
    { name: "Condenser fans", on: s.fans.some(Boolean), value: `${s.fans.filter(Boolean).length} of 4`, mono: true },
    { name: "Discharge air", on: false, value: `${Math.round(s.dischargeAir)}\u00b0F`, mono: true },
    { name: "Outdoor damper", on: s.damper > 0.3, value: `${Math.round(s.damper * 100)}%`, mono: true },
  ],
  loops: ["blower", "compressor", "condenserfan", "lockedhum"],
  soundMix: (s) => {
    const comps = Object.values(s.running).filter(Boolean).length;
    return {
      loops: {
        blower: [s.fanRunning ? 0.18 + 0.2 * (s.hz / 60) + (s.ductStatic > 2.4 ? 0.12 : 0) : 0, 0.7 + 0.5 * (s.hz / 60)],
        compressor: [comps ? 0.18 + 0.1 * comps : 0, 0.9],
        condenserfan: [s.fans.some(Boolean) ? 0.14 + 0.05 * s.fans.filter(Boolean).length : 0, 0.9],
        lockedhum: [Object.values(s.stalled).some((x) => x > 0.3) ? 0.24 : 0, 1],
      },
      relays: `${JSON.stringify(s.contact)}${s.fanOut.join("")}${s.fanCommand}`,
      click: "contactor",
      lit: false,
    };
  },
  unit: RT_UNIT,
  evidence: RT_EVIDENCE,
  goodParts: GOOD_RT,
  faults: RT_FAULTS,
  cases: RT_CASES,
  sections: RT_SECTIONS,
  diagnoses: RT_DIAGNOSES,
  callNumber: rtCallNumber,
  faultForCall: (n) => RT_FAULTS[n - 1],
  faultById: rtFaultById,
  complaint: rtComplaint,
  customer: {
    caller: rtCallerFor,
    say: (f) => RT_SAY[f.id] ?? "",
    readBack: (words, f) => rtReadBack(words, f.answer),
    quick: ["Power", "Controls", "Supply fan", "Economizer", "A compressor", "Refrigerant", "Airflow", "Leak sensor", "Not sure yet"],
    repaired: (s) => `Repaired. It's cooling right: ${Math.round(s.dischargeAir)}\u00b0F leaving the unit, the drive at ${Math.round(s.hz)} Hz.`,
    thanksAsk: RT_THANKS_ASK,
    thanksDone: RT_THANKS_DONE,
    voiced: false,
  },
  lessonFor: () => null,
};
