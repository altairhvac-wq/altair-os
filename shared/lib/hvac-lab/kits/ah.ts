/**
 * The air handler's kit: a school's VAV air handling unit (ah/*) presented through the shared `LabKit` contract. New on
 * the bench here: a variable speed drive and its 24 V safety string, 2-10 V actuators with position feedback, duct static
 * pressure, an economizer, and a coil served by the chiller plant.
 */
import { abs } from "@/shared/lib/hvac-lab/ac/phasor";
import { type NodeId, AH_CLAMPS, AH_WIRES, ahDc, ahPots, isAhLiveAt } from "@/shared/lib/hvac-lab/ah/circuit";
import { AH_SAY, AH_SYMPTOM, AH_THANKS_ASK, AH_THANKS_DONE, type AhSymptom, ahCallerFor, ahComplaint, ahReadBack } from "@/shared/lib/hvac-lab/ah/customer";
import { AH_DIAGNOSES, AH_FAULTS, AH_SECTIONS, type AhDiagnosis, type AhFault, ahCallNumber, ahDayControls, ahFaultById } from "@/shared/lib/hvac-lab/ah/faults";
import { type AhSight, type AhTest, AH_CASES, AH_EVIDENCE, AH_HINT_TESTS, AH_UNIT, takeAhReading } from "@/shared/lib/hvac-lab/ah/lab";
import { AH_POINTS, AH_VIEWS } from "@/shared/lib/hvac-lab/ah/points";
import { type AhControls, type AhParts, type AhState, AH_CONTROLS, GOOD_AH, SAT_SP, STATIC_SP } from "@/shared/lib/hvac-lab/ah/unit";
import { type ControlToggle, type LabKit, type Point, pointName, type Tool } from "@/shared/lib/hvac-lab/kit";

const TOOLS: readonly Tool[] = [
  { mode: "volts", mark: "V", name: "Volts", title: "AC volts", unit: "V AC", spot: "terminal", twoLead: true, deadOnly: false },
  { mode: "vdc", mark: "V=", name: "DC", title: "DC volts", unit: "V DC", spot: "terminal", twoLead: true, deadOnly: false },
  { mode: "ohms", mark: "Ω", name: "Ohms", title: "Ohms", unit: "Ω", spot: "terminal", twoLead: true, deadOnly: true },
  { mode: "amps", mark: "A", name: "Clamp", title: "Clamp meter", unit: "A AC", spot: "clamp", twoLead: false, deadOnly: false },
  { mode: "pressure", mark: "in.", name: "Manometer", title: "Manometer", unit: "in. w.c.", spot: "port", twoLead: false, deadOnly: false },
  { mode: "temperature", mark: "°F", name: "Temp", title: "Thermometer", unit: "°F", spot: "probe", twoLead: false, deadOnly: false },
  { mode: "code", mark: "Err", name: "Screens", title: "Read the controller or the drive", unit: "", spot: "readout", twoLead: false, deadOnly: false },
  { mode: "look", mark: "Look", name: "Closer", title: "Look closer", unit: "", spot: "look", twoLead: false, deadOnly: false },
];

const PORTS = ["filter", "static", "fan"] as const;
function testFor(mode: string, red: Point | null, black: Point | null): AhTest | null {
  if (!red) return null;
  const s = red.spot;
  if (mode === "volts" || mode === "vdc" || mode === "ohms") return s.kind === "terminal" && black?.spot.kind === "terminal" ? { tool: mode, a: s.node, b: black.spot.node } : null;
  if (mode === "amps" && s.kind === "clamp") return { tool: "amps", wire: s.wire as never };
  if (mode === "pressure" && s.kind === "port" && (PORTS as readonly string[]).includes(s.port)) return { tool: "pressure", port: s.port as (typeof PORTS)[number] };
  if (mode === "temperature" && s.kind === "probe") return { tool: "temperature", probe: s.probe as never };
  if (mode === "code" && s.kind === "readout") return { tool: "code", item: s.item === "keypad" ? "keypad" : "display" };
  if (mode === "look" && s.kind === "look") return { tool: "look", item: s.item as never };
  return null;
}

const named = (node: string) => AH_POINTS.find((p) => p.spot.kind === "terminal" && p.spot.node === node);
const label = (pred: (p: Point) => boolean, fallback: string) => AH_POINTS.find(pred)?.label.toLowerCase() ?? fallback;
const PORT_WORDS: Readonly<Record<string, string>> = {
  filter: "Manometer across the filters", static: "Manometer at the duct static tap", fan: "Manometer across the fan",
};
function describeTest(t: AhTest): string {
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
      return `Clamp ${AH_CLAMPS[t.wire]}`;
    case "pressure":
      return PORT_WORDS[t.port] ?? "Manometer";
    case "temperature":
      return `Temperature: ${label((p) => p.spot.kind === "probe" && p.spot.probe === t.probe, "the air")}`;
    case "code":
      return t.item === "keypad" ? "Read the drive's keypad" : "Read the controller's screen";
    case "look":
      return `Look at the ${label((p) => p.spot.kind === "look" && p.spot.item === t.item, "part")}`;
  }
}

function meaning(mode: string, value: number | string | null): string {
  if (typeof value !== "number") return "";
  const v = Math.abs(value);
  if (mode === "volts") {
    if (v > 440 && v < 510) return "480 volts: phase to phase";
    if (v > 255 && v < 300) return "277 volts: one phase to ground";
    if (v > 20 && v < 28) return "24 volts: the control circuit";
    if (v < 2) return "No power, or the same on both";
    return "Between 0 and 480: the drive's output follows its speed";
  }
  if (mode === "vdc") {
    if (v > 22 && v < 26) return "24 volts DC: the drive's terminals";
    if (v >= 1.8 && v <= 10.2) return "A 2 to 10 volt signal: 2 is 0%, 10 is 100%";
    if (v < 0.15) return "Nothing: no signal, or the same on both";
  }
  if (mode === "pressure") return "Inches of water column";
  return "";
}

const DISCONNECT: ControlToggle<AhControls> = {
  id: "disconnect", short: "Disconnect", label: (c) => (c.disconnect ? "Disconnect on" : "Disconnect off"), on: (c) => c.disconnect, set: (c, on) => ({ ...c, disconnect: on }),
};
const RUN: ControlToggle<AhControls> = { id: "run", short: "Occupied", label: (c) => (c.run ? "Unit occupied" : "Unit unoccupied"), on: (c) => c.run, set: (c, on) => ({ ...c, run: on }) };
const RESET: ControlToggle<AhControls> = { id: "reset", short: "Reset", label: (c) => (c.reset ? "Reset pressed" : "Reset (alarms, drive, freezestat)"), on: (c) => c.reset, set: (c, on) => ({ ...c, reset: on }) };

/** What a tech does first for what the caller says (never the answer). */
const SCREEN: { test: AhTest } = { test: { tool: "code", item: "display" } };
const KEYPAD: { test: AhTest } = { test: { tool: "code", item: "keypad" } };
const AIR: readonly { test: AhTest }[] = [
  { test: { tool: "temperature", probe: "oat" } }, { test: { tool: "temperature", probe: "mat" } }, { test: { tool: "temperature", probe: "sat" } },
];
const ROUTINE: Partial<Record<AhSymptom, readonly { test: AhTest }[]>> = {
  wontRun: [SCREEN, KEYPAD],
  runsThenTrips: [SCREEN, KEYPAD, ...AIR],
  weakAir: [SCREEN, { test: { tool: "pressure", port: "static" } }],
  roaring: [SCREEN, { test: { tool: "pressure", port: "static" } }],
  warm: [SCREEN, ...AIR],
  cold: [SCREEN, ...AIR],
  fighting: [SCREEN, ...AIR],
  stuffy: [SCREEN, ...AIR],
};

/** Working: control power, the fan proven, no alarm, the supply air and the static at their setpoints, outdoor air coming in, no heating against cooling. */
const working = (s: AhState) =>
  s.control && s.phase === "running" && s.alarms.length === 0 && Math.abs(s.sat - SAT_SP) < 3 && Math.abs(s.static - STATIC_SP) < 0.4 && s.oaFrac > 0.2 &&
  !(s.chwCmd < 1 && s.hwPos > 10 && s.pht - s.sat > 5);

export const AH_KIT: LabKit<AhState, AhParts, AhControls, AhTest, AhSight, AhFault, AhDiagnosis> = {
  id: "ah",
  name: "Air handler",
  noun: "air handler",
  missing: "air",
  pictures: "/marketing/hvac-lab/ah",
  views: AH_VIEWS,
  points: AH_POINTS,
  wires: AH_WIRES,
  tools: TOOLS,
  hintTests: AH_HINT_TESTS,
  testFor,
  read: takeAhReading,
  liveAcross: (s, t) => (t.tool === "ohms" ? isAhLiveAt(s, t.a, t.b) : false),
  volts: (s) => {
    const out: Record<string, number> = {};
    for (const [k, v] of ahPots(s)) out[k] = abs(v);
    // The DC terminals: the drive's 24 V and the 2-10 V signals light the diagram too.
    for (const [k, v] of Object.entries(ahDc(s))) out[k] = Math.abs(v);
    return out;
  },
  describeTest,
  nearNodes: (spot) => {
    switch (spot.kind) {
      case "terminal":
        return [spot.node];
      case "clamp":
        return ["T1"];
      case "port":
      case "probe":
      case "flame":
        return [];
      case "readout":
        return spot.item === "keypad" ? ["DL1", "DL2"] : ["X1", "X2"];
      case "look":
        return ({ transformer: ["X1", "X2"], fuses: ["DL1", "DL3"], smoke: ["SD1", "SD2"], freezestat: ["FZ1", "FZ2"], proofTube: ["FP1", "FP2"], satSensor: ["SA", "AC"], matSensor: ["MA", "AC"], oatSensor: ["OA", "AC"] } as Record<string, NodeId[]>)[spot.item] ?? [];
    }
  },
  phaseWords: (s) =>
    !s.line ? "No power"
      : !s.control ? "No control power"
        : s.phase === "tripped" ? "Tripped on an alarm"
          : s.phase === "running" ? "Running"
            : s.phase === "starting" ? "Starting the fan"
              : "Off",
  meaning,
  controls: AH_CONTROLS,
  controlsFor: (f) => ahDayControls(f),
  toggles: [DISCONNECT, RUN, RESET],
  call: RUN,
  withLifted: (c, wires) => ({ ...c, lifted: wires as AhControls["lifted"] }),
  restartToggle: () => RESET,
  routine: (f) => ROUTINE[AH_SYMPTOM[f.answer]] ?? [],
  showFailing: true,
  wordTokens: (steps, at) => {
    const v = steps[at]?.seen.at(-1)?.value;
    return { v: typeof v === "number" && Number.isFinite(v) ? String(Math.round(v * 10) / 10) : "?" };
  },
  // The custodian walks the tech up to the mechanical room.
  walkUp: 60,
  arrive: 0,
  powered: (c) => c.disconnect,
  working,
  workingWords: "The fan is proven and the unit is holding its supply air and its static.",
  signs: (s, showCodes) => [
    {
      name: "Screen", on: s.control,
      value: !s.control ? "Dark" : showCodes ? (s.alarms.length ? "Alarm" : `${Math.round(s.sat)}\u00b0F`) : s.alarms.length ? "Alarm" : "Lit",
      mono: showCodes && s.control,
    },
    { name: "Drive", on: s.driveRun, value: !s.line ? "Dark" : s.driveFault ? `Fault ${s.driveFault}` : s.driveRun ? `${Math.round(s.hz)} Hz` : "Stopped" },
    { name: "Fan", on: s.q > 0.2, value: s.q > 0.2 ? "Moving air" : "Still", spin: Math.min(1, s.q) },
    { name: "Outdoor air", on: s.oaFrac > 0.05, value: `${Math.round(s.oaFrac * 100)}%` },
  ],
  loops: ["blower"],
  soundMix: (s) => ({
    loops: { blower: [s.q > 0.05 ? 0.12 + 0.18 * Math.min(1, s.q) : 0, 0.8] },
    relays: `${s.fanCmd}${s.driveRun}`,
    click: "relay",
    lit: false,
  }),
  unit: AH_UNIT,
  evidence: AH_EVIDENCE,
  goodParts: GOOD_AH,
  faults: AH_FAULTS,
  cases: AH_CASES,
  sections: AH_SECTIONS,
  diagnoses: AH_DIAGNOSES,
  callNumber: ahCallNumber,
  faultForCall: (n) => AH_FAULTS[n - 1],
  faultById: ahFaultById,
  complaint: ahComplaint,
  customer: {
    caller: ahCallerFor,
    say: (f) => AH_SAY[f.id] ?? "",
    readBack: (words, f) => ahReadBack(words, f.answer),
    quick: ["Power", "The drive", "Safeties", "Airflow", "Water", "Dampers", "Sensors", "Not sure yet"],
    repaired: (s) => `Repaired. The fan is proven and the supply air is at ${Math.round(s.sat)}\u00b0F.`,
    thanksAsk: AH_THANKS_ASK,
    thanksDone: AH_THANKS_DONE,
    voiced: false,
  },
  lessonFor: () => null,
};
