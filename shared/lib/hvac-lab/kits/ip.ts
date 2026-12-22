/**
 * The IntelliPak's kit: the humidity loops of an IntelliPak 1 with Symbio 800 (ip/*) presented through the shared
 * `LabKit` contract. A controls bench: every call is about the two 4-20 mA humidity sensors behind the comparative
 * enthalpy economizer, and call 1 is the owner's own call. New on the bench here: a milliamp clamp for 4-20 mA loops, a
 * hygrometer, signed DC volts, and the TD7's screens.
 */
import { IP_WIRES, isAcNode } from "@/shared/lib/hvac-lab/ip/circuit";
import { IP_SAY, IP_THANKS_ASK, IP_THANKS_DONE, ipCallerFor, ipComplaint, ipReadBack, ipSymptom } from "@/shared/lib/hvac-lab/ip/customer";
import { IP_DIAGNOSES, IP_FAULTS, IP_SECTIONS, type IpDiagnosis, type IpFault, ipCallNumber, ipFaultById } from "@/shared/lib/hvac-lab/ip/faults";
import { type IpSight, type IpTest, IP_CASES, IP_EVIDENCE, IP_HINT_TESTS, IP_UNIT, modeWords, takeIpReading } from "@/shared/lib/hvac-lab/ip/lab";
import { IP_POINTS, IP_VIEWS } from "@/shared/lib/hvac-lab/ip/points";
import { type IpControls, type IpParts, type IpState, GOOD_IP, IP_CONTROLS, circuitOf } from "@/shared/lib/hvac-lab/ip/unit";
import { type ControlToggle, type LabKit, type Point, pointName, type Tool } from "@/shared/lib/hvac-lab/kit";

const TOOLS: readonly Tool[] = [
  { mode: "vdc", mark: "V=", name: "DC volts", title: "DC volts", unit: "V DC", spot: "terminal", twoLead: true, deadOnly: false },
  { mode: "volts", mark: "V~", name: "AC volts", title: "AC volts", unit: "V AC", spot: "terminal", twoLead: true, deadOnly: false },
  { mode: "amps", mark: "mA", name: "mA clamp", title: "Milliamp clamp (4-20 mA)", unit: "mA DC", spot: "clamp", twoLead: false, deadOnly: false },
  { mode: "ohms", mark: "Ω", name: "Ohms", title: "Ohms", unit: "Ω", spot: "terminal", twoLead: true, deadOnly: true },
  { mode: "rh", mark: "%RH", name: "Hygrometer", title: "Hygrometer", unit: "% RH", spot: "probe", twoLead: false, deadOnly: false },
  { mode: "code", mark: "TD7", name: "TD7", title: "Read the TD7", unit: "", spot: "readout", twoLead: false, deadOnly: false },
  { mode: "look", mark: "Look", name: "Closer", title: "Look closer", unit: "", spot: "look", twoLead: false, deadOnly: false },
];

function testFor(mode: string, red: Point | null, black: Point | null): IpTest | null {
  if (!red) return null;
  const s = red.spot;
  if (mode === "volts" || mode === "vdc" || mode === "ohms") return s.kind === "terminal" && black?.spot.kind === "terminal" ? { tool: mode, a: s.node, b: black.spot.node } : null;
  if (mode === "amps" && s.kind === "clamp") return { tool: "amps", wire: s.wire as never };
  if (mode === "rh" && s.kind === "probe") return { tool: "rh", probe: s.probe as never };
  if (mode === "code" && s.kind === "readout") return { tool: "code", item: s.item as never };
  if (mode === "look" && s.kind === "look") return { tool: "look", item: s.item as never };
  return null;
}

const named = (node: string) => IP_POINTS.find((p) => p.spot.kind === "terminal" && p.spot.node === node);
const label = (pred: (p: Point) => boolean, fallback: string) => IP_POINTS.find(pred)?.label ?? fallback;
function describeTest(t: IpTest): string {
  switch (t.tool) {
    case "volts":
    case "vdc":
    case "ohms": {
      const a = named(t.a);
      const b = named(t.b);
      const what = t.tool === "volts" ? "AC volts" : t.tool === "vdc" ? "DC volts" : "Ohms, power off";
      return a && b ? `${what}: ${pointName(a)} to ${pointName(b)}` : what;
    }
    case "amps":
      return `Clamp ${label((p) => p.spot.kind === "clamp" && p.spot.wire === t.wire, "the wire")}`;
    case "rh":
      return `Hygrometer in the ${t.probe === "outdoor" ? "outdoor" : "return"} air`;
    case "code":
      return `TD7: ${label((p) => p.spot.kind === "readout" && p.spot.item === t.item, "the screen").toLowerCase()}`;
    case "look":
      return `Look at ${label((p) => p.spot.kind === "look" && p.spot.item === t.item, "the part").toLowerCase().replace(/^the /, "the ")}`;
  }
}

function meaning(mode: string, value: number | string | null): string {
  if (typeof value !== "number") return "";
  if (mode === "vdc") {
    const v = value;
    if (v < -1) return "Negative: the red lead is on the lower side";
    if (v > 21 && v < 26) return "About 24 volts DC";
    if (v < 0.3) return "Nothing, or the same on both";
    if (v <= 5.2) return "A few volts: current through a 250 ohm input?";
    return "Not 24, not zero. Find out why";
  }
  if (mode === "volts") {
    if (value > 24 && value < 31) return "27 volts AC";
    if (value < 1) return "No AC. On DC, this setting reads almost nothing";
    return "";
  }
  if (mode === "amps") {
    if (value > 20.5) return "Over 20 mA: out of range high";
    if (value >= 3.8) return `In range: ${Math.round((value - 4) / 0.16)}% of the span`;
    if (value > 0.3) return "Under 4 mA: out of range low";
    return "No loop current";
  }
  return "";
}

const POWER: ControlToggle<IpControls> = { id: "power", short: "1S1", label: (c) => (c.power ? "Control power on (1S1)" : "Control power off (1S1)"), on: (c) => c.power, set: (c, on) => ({ ...c, power: on }) };
const OCCUPIED: ControlToggle<IpControls> = { id: "occupied", short: "Occupied", label: (c) => (c.occupied ? "Building occupied" : "Building unoccupied"), on: (c) => c.occupied, set: (c, on) => ({ ...c, occupied: on }) };

/** What a tech does first for what the caller says (never the answer): an alarm, read it; an energy call, compare the readings to the air. */
const ALARMS: { test: IpTest } = { test: { tool: "code", item: "alarms" } };
const STATUS: { test: IpTest } = { test: { tool: "code", item: "status" } };
const ROUTINE = { alarm: [ALARMS, STATUS], alarms: [ALARMS, STATUS, { test: { tool: "vdc", a: "J52", b: "JG" } as IpTest }], clammy: [ALARMS, STATUS], energy: [STATUS, { test: { tool: "rh", probe: "outdoor" } as IpTest }] } as const;

export const IP_KIT: LabKit<IpState, IpParts, IpControls, IpTest, IpSight, IpFault, IpDiagnosis> = {
  id: "ip",
  name: "IntelliPak",
  noun: "IntelliPak",
  missing: "a humidity reading",
  pictures: "/marketing/hvac-lab/ip",
  views: IP_VIEWS,
  points: IP_POINTS,
  wires: IP_WIRES,
  tools: TOOLS,
  hintTests: IP_HINT_TESTS,
  testFor,
  read: takeIpReading,
  // The ohmmeter on a powered loop: anything at 24 volts where the leads go.
  liveAcross: (s, t) => {
    if (t.tool !== "ohms" || !s.powered) return false;
    const v = circuitOf(s).volts;
    return [t.a, t.b].some((n) => isAcNode(n) || Math.abs(v.get(n) ?? 0) > 2);
  },
  volts: (s) => {
    const out: Record<string, number> = {};
    for (const [k, v] of circuitOf(s).volts) out[k] = Math.abs(v);
    if (s.powered) { out.TA = 13.7; out.TB = 13.7; }
    return out;
  },
  describeTest,
  nearNodes: (spot) => {
    switch (spot.kind) {
      case "terminal":
        return [spot.node];
      case "clamp":
        return ({ c508a: ["J52", "PJ2"], c509a: ["J41", "PJ1"], c508b: ["PP2", "SVP"], c509b: ["PP1", "SO1"], c510: ["J53", "RP"] } as Record<string, string[]>)[spot.wire] ?? [];
      case "readout":
        return ["J41", "J43"];
      case "look":
        return ({ terminals: ["SVP", "SO1", "SVM"], switches: ["SVP", "SO1"], plug: ["PP1", "PJ1", "PP2", "PJ2"], conduit: ["PP1", "PP2"], board: ["J52", "J41"] } as Record<string, string[]>)[spot.item] ?? [];
      default:
        return [];
    }
  },
  phaseWords: (s) => modeWords(s),
  meaning,
  controls: IP_CONTROLS,
  controlsFor: (f) => ({ ...IP_CONTROLS, ...f.day }),
  toggles: [POWER, OCCUPIED],
  call: OCCUPIED,
  withLifted: (c, wires) => ({ ...c, lifted: wires as IpControls["lifted"] }),
  // Power-up clears the diagnostics; a reset is cycling 1S1.
  restartToggle: () => POWER,
  routine: (f) => ROUTINE[ipSymptom(f)],
  showFailing: true,
  // The alarm has been up a while when the tech gets on the roof.
  walkUp: 1200,
  arrive: 0,
  powered: (c) => c.power,
  working: (s) => s.phase === "running" && s.diags.length === 0 && s.oaRhLocal !== null && s.raRhLocal !== null && Math.abs(s.oaRhLocal - s.outdoorRh) < 6,
  workingWords: "Both humidity readings are good.",
  signs: (s, showCodes) => [
    { name: "TD7", on: s.powered, value: !s.powered ? "Dark" : s.phase === "booting" ? "Starting" : s.diags.length ? (showCodes ? `${s.diags.length} alarm${s.diags.length > 1 ? "s" : ""}` : "Alarm") : "OK" },
    { name: "Outdoor RH", on: s.oaRhLocal !== null, value: s.oaRhLocal === null ? "--" : `${Math.round(s.oaRhLocal)}%`, mono: true },
    { name: "Return RH", on: s.raRhLocal !== null, value: s.raRhLocal === null ? "--" : `${Math.round(s.raRhLocal)}%`, mono: true },
    { name: "Economizer", on: s.econ, value: s.econ ? `${Math.round(s.damper * 100)}% open` : "Minimum", mono: s.econ },
    { name: "Compressors", on: s.compressors > 0, value: `${s.compressors} of 4`, mono: true },
  ],
  loops: ["blower", "compressor"],
  soundMix: (s) => ({
    loops: { blower: [s.powered && s.phase === "running" && s.ctl.occupied ? 0.2 : 0, 0.9], compressor: [s.compressors ? 0.12 + 0.04 * s.compressors : 0, 0.9] },
    relays: `${s.compressors}`,
    click: "contactor",
    lit: false,
  }),
  unit: IP_UNIT,
  evidence: IP_EVIDENCE,
  goodParts: GOOD_IP,
  faults: IP_FAULTS,
  cases: IP_CASES,
  sections: IP_SECTIONS,
  diagnoses: IP_DIAGNOSES,
  callNumber: ipCallNumber,
  faultForCall: (n) => IP_FAULTS[n - 1],
  faultById: ipFaultById,
  complaint: ipComplaint,
  customer: {
    caller: ipCallerFor,
    say: (f) => IP_SAY[f.id] ?? "",
    readBack: (words, f) => ipReadBack(words, f.answer),
    quick: ["Wiring", "Sensor settings", "The sensor", "Return sensor", "The 24 volts", "Not sure yet"],
    repaired: (s) => `Repaired. The TD7 reads ${s.oaRhLocal === null ? "--" : Math.round(s.oaRhLocal)}% outside and ${s.raRhLocal === null ? "--" : Math.round(s.raRhLocal)}% in the return, no alarms.`,
    thanksAsk: IP_THANKS_ASK,
    thanksDone: IP_THANKS_DONE,
    voiced: false,
  },
  lessonFor: () => null,
};
