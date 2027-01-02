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
import { type AhControls, type AhParts, type AhState, AH_CONTROLS, GOOD_AH, SAT_SP, STATIC_SP, ntcF } from "@/shared/lib/hvac-lab/ah/unit";
import { type ControlToggle, type LabKit, type Point, pointName, type Tool, inSentence } from "@/shared/lib/hvac-lab/kit";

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

const terminalsOf = (node: string) => AH_POINTS.filter((p) => p.spot.kind === "terminal" && p.spot.node === node);
/** The two points a two-lead test means, on one picture where it can be (the same pair the bench lights up), so the
 * words name the panel's common, not the first common found (the outdoor air sensor's, out in the intake). */
function pairOf(a: string, b: string): readonly [Point | undefined, Point | undefined] {
  const bs = terminalsOf(b);
  const pa = terminalsOf(a).find((p) => bs.some((q) => q.view === p.view)) ?? terminalsOf(a)[0];
  return [pa, bs.find((q) => q.view === pa?.view) ?? bs[0]];
}
const label = (pred: (p: Point) => boolean, fallback: string) => inSentence(AH_POINTS.find(pred)?.label ?? fallback);
const PORT_WORDS: Readonly<Record<string, string>> = {
  filter: "Manometer across the filters", static: "Manometer at the duct static tap", fan: "Manometer across the fan",
};
function describeTest(t: AhTest): string {
  switch (t.tool) {
    case "volts":
    case "vdc":
    case "ohms": {
      const [a, b] = pairOf(t.a, t.b);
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

/** Contacts in the circuits, by their two terminals: voltage across one means it is open. */
const SWITCHES: readonly (readonly [string, string, string])[] = [
  ["FZ1", "FZ2", "the freezestat's contact"], ["SD1", "SD2", "the smoke detector's contact"], ["BOC", "BON", "the fan start relay's contact"],
  ["FP1", "FP2", "the fan-proving switch"], ["R25", "R26", "the drive's fault relay"],
  ["FT1", "DL1", "the L1 fuse"], ["FT2", "DL2", "the L2 fuse"], ["FT3", "DL3", "the L3 fuse"],
  ["ML1", "FT1", "the disconnect's L1 pole"], ["ML2", "FT2", "the disconnect's L2 pole"], ["ML3", "FT3", "the disconnect's L3 pole"],
  ["ML1", "DL1", "the disconnect's L1 pole and fuse"], ["ML2", "DL2", "the disconnect's L2 pole and fuse"],
  ["ML3", "DL3", "the disconnect's L3 pole and fuse"], ["X1", "BI3", "the freezestat's alarm pole"], ["X1", "X2", ""],
];
const AC_ONLY = new Set(["ML1", "ML2", "ML3", "FT1", "FT2", "FT3", "DL1", "DL2", "DL3", "H1", "H2", "T1", "T2", "T3", "MT1", "MT2", "MT3", "X1", "FP1", "FP2", "R25", "R26", "BI1", "BI3", "BI4", "BO1"]);
const DC_ONLY = new Set(["D24", "DCOM", "BOC", "BON", "DI1", "DI4", "FZ1", "FZ2", "SD1", "SD2", "AO1", "AI1", "AGND", "AO2", "AO3", "AO4", "FB2", "FB3", "FB4", "SP"]);
const THERMISTORS: Readonly<Record<string, string>> = { SA: "supply air", MA: "mixed air", OA: "outdoor air", OAS: "outdoor air" };
const nodeAt = (p: Point | null) => (p?.spot.kind === "terminal" ? p.spot.node : null);

/** What a reading means, from where the leads are (never naming the fault, only how to read the number). */
function meaning(mode: string, value: number | string | null, leads?: { readonly red: Point | null; readonly black: Point | null }): string {
  if (typeof value !== "number") return "";
  const v = Math.abs(value);
  const a = nodeAt(leads?.red ?? null);
  const b = nodeAt(leads?.black ?? null);
  const pair = a && b ? [a, b] : [];
  const on = (...n: string[]) => pair.length === 2 && n.includes(pair[0]) && n.includes(pair[1]);
  const across = SWITCHES.find(([x, y]) => on(x, y));
  if (mode === "volts") {
    if (pair.length === 2 && pair.every((n) => DC_ONLY.has(n) || n === "AC")) return "These are DC terminals: an AC meter reads them as nothing. Turn the dial to V=.";
    if (across && across[2] && v > 2) return `Voltage across ${across[2]}: it is open (a closed contact or a good fuse reads 0).`;
    if (across && across[2] && v <= 2) return `No voltage across ${across[2]}: closed, or no power reaching it. Check that there is power on its line side.`;
    if (on("T1", "T2") || on("T2", "T3") || on("T1", "T3") || on("MT1", "MT2") || on("MT2", "MT3") || on("MT1", "MT3")) return v < 2 ? "No output: the drive is not running the motor." : `The drive's output: about 8 volts per hertz, so about ${Math.round(v / 8)} Hz.`;
    if (v > 440 && v < 510) return "480 volts: phase to phase";
    if (v > 255 && v < 300) return "277 volts: one phase to ground";
    if (v > 20 && v < 28) return "24 volts: the control circuit";
    if (v < 2) return "No power, or the same on both";
    return "Between 0 and 480: the drive's output follows its speed";
  }
  if (mode === "vdc") {
    if (pair.length === 2 && pair.every((n) => AC_ONLY.has(n) || n === "X2" || n === "G")) return "These are AC terminals: a DC meter reads them as nothing. Turn the dial to V~.";
    if (across && across[2] && v > 20) return `24 volts DC across ${across[2]}: it is open (closed, it reads 0).`;
    if (across && across[2] && v < 0.15) return `0 across ${across[2]}: closed, or no 24 V reaching it. Check from D24 to DCOM.`;
    if (pair.includes("SP")) return `The static transducer: 2 volts per inch, so ${(v / 2).toFixed(2)} in. of static (0 V is 0 in.; 10 V is its top, 5 in.).`;
    if (v > 22 && v < 26) return "24 volts DC: the drive's terminals";
    if (v >= 1.8 && v <= 10.2) return `A 2 to 10 volt signal: 2 is 0%, 10 is 100%. This is about ${Math.round(Math.max(0, Math.min(100, ((v - 2) / 8) * 100)))}%.`;
    if (v < 0.15) return "Nothing: no signal, or the same on both";
  }
  if (mode === "ohms") {
    const t = pair.find((n) => n in THERMISTORS);
    if (t && Number.isFinite(value)) return `A 10k thermistor (Type III): ${Math.round(value).toLocaleString("en-US")} ohms is about ${Math.round(ntcF(value))} \u00b0F. Compare it with the ${THERMISTORS[t]} temperature.`;
    if (on("T1", "T2") || on("T2", "T3") || on("T1", "T3") || on("MT1", "MT2") || on("MT2", "MT3") || on("MT1", "MT3")) return "Two of the motor's windings in series: about 2.4 ohms, the same on every pair, is good.";
    if (pair.some((n) => ["MT1", "MT2", "MT3", "T1", "T2", "T3"].includes(n)) && pair.some((n) => n === "MG" || n === "G")) return Number.isFinite(value) ? "A winding to the motor's frame: any reading at all means the winding's insulation has failed (a megger tests it at 500 V)." : "Open from the winding to the frame: no short to ground on an ohmmeter (a megger tests the insulation at 500 V).";
    if (on("H1", "H2")) return "The transformer's 480 V winding: tens of ohms is good; open is burnt.";
    if (on("X1", "X2")) {
      if (!Number.isFinite(value)) return "Open: nothing between them. Check the leads are on the 24V and COM terminals.";
      if (v < 0.4) return "Near zero, below even the winding: the 24 V side is shorted to ground. With the breaker tripped this is the field wiring alone, so something on the 24 V hot is touching metal. Follow the 24 V leads out to the actuators.";
      if (v < 3) return "The transformer's 24 V winding through its breaker: under an ohm is good.";
      return "Tens of ohms: the breaker is open, so this is the field wiring alone (the controller and actuators). No short there.";
    }
    if (across && across[2]) return v < 1 ? `${across[2][0].toUpperCase()}${across[2].slice(1)} is closed.` : `${across[2][0].toUpperCase()}${across[2].slice(1)} is open.`;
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
        return ({ motor: ["MT1", "MT2"], transformer: ["X1", "X2"], fuses: ["DL1", "DL3"], smoke: ["SD1", "SD2"], freezestat: ["FZ1", "FZ2"], proofTube: ["FP1", "FP2"], satSensor: ["SA", "AC"], matSensor: ["MA", "AC"], oatSensor: ["OA", "AC"] } as Record<string, NodeId[]>)[spot.item] ?? [];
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
