/**
 * The boiler's kit: the boiler model (bo/*) presented through the shared `LabKit` contract. Every call is a winter
 * call. New on the bench here: the boiler's pressure gauge, pipe temperatures, the control's status display and the
 * low-water cutoff's light.
 */
import { abs } from "@/shared/lib/hvac-lab/ac/phasor";
import { BO_WIRES, type NodeId, boPots, isBoLiveAt } from "@/shared/lib/hvac-lab/bo/circuit";
import { BO_SAY, BO_SYMPTOM, BO_THANKS_ASK, BO_THANKS_DONE, type BoSymptom, boCallerFor, boComplaint, boReadBack } from "@/shared/lib/hvac-lab/bo/customer";
import { BO_DIAGNOSES, BO_FAULTS, BO_SECTIONS, type BoDiagnosis, type BoFault, boCallNumber, boFaultById } from "@/shared/lib/hvac-lab/bo/faults";
import { type BoSight, type BoTest, BO_CASES, BO_EVIDENCE, BO_HINT_TESTS, BO_UNIT, takeBoReading } from "@/shared/lib/hvac-lab/bo/lab";
import { BO_POINTS, BO_VIEWS } from "@/shared/lib/hvac-lab/bo/points";
import { BO_CONTROLS, type BoControls, type BoParts, type BoState, GOOD_BO } from "@/shared/lib/hvac-lab/bo/unit";
import { type ControlToggle, type LabKit, type Point, pointName, type Tool, inSentence } from "@/shared/lib/hvac-lab/kit";

const TOOLS: readonly Tool[] = [
  { mode: "volts", mark: "V", name: "Volts", title: "AC volts", unit: "V AC", spot: "terminal", twoLead: true, deadOnly: false },
  { mode: "ohms", mark: "Ω", name: "Ohms", title: "Ohms", unit: "Ω", spot: "terminal", twoLead: true, deadOnly: true },
  { mode: "amps", mark: "A", name: "Clamp", title: "Clamp meter", unit: "A AC", spot: "clamp", twoLead: false, deadOnly: false },
  { mode: "microamps", mark: "µA", name: "µA", title: "Microamps DC (flame)", unit: "µA DC", spot: "probe", twoLead: false, deadOnly: false },
  { mode: "gas", mark: "w.c.", name: "Manometer", title: "Manometer", unit: "in. w.c.", spot: "port", twoLead: false, deadOnly: false },
  { mode: "pressure", mark: "psi", name: "Gauge", title: "Boiler gauge", unit: "psi", spot: "port", twoLead: false, deadOnly: false },
  { mode: "temperature", mark: "°F", name: "Temp", title: "Pipe thermometer", unit: "°F", spot: "probe", twoLead: false, deadOnly: false },
  { mode: "code", mark: "Err", name: "Status", title: "Read the display", unit: "", spot: "readout", twoLead: false, deadOnly: false },
  { mode: "look", mark: "Look", name: "Closer", title: "Look closer", unit: "", spot: "look", twoLead: false, deadOnly: false },
];

function testFor(mode: string, red: Point | null, black: Point | null): BoTest | null {
  if (!red) return null;
  const s = red.spot;
  if (mode === "volts" || mode === "ohms") return s.kind === "terminal" && black?.spot.kind === "terminal" ? { tool: mode, a: s.node, b: black.spot.node } : null;
  if (mode === "amps" && s.kind === "clamp") return { tool: "amps", wire: s.wire as never };
  if (mode === "gas" && s.kind === "port" && (s.port === "inlet" || s.port === "manifold")) return { tool: "gas", tap: s.port };
  if (mode === "pressure" && s.kind === "port" && s.port === "boiler") return { tool: "pressure", port: "boiler" };
  if (mode === "microamps" && s.kind === "probe" && s.probe === "flameRod") return { tool: "microamps" };
  if (mode === "temperature" && s.kind === "probe" && s.probe !== "flameRod") return { tool: "temperature", probe: s.probe as never };
  if (mode === "code" && s.kind === "readout") return { tool: "code", item: s.item as "display" | "lwco" };
  if (mode === "look" && s.kind === "look") return { tool: "look", item: s.item as never };
  return null;
}

const named = (node: string) => BO_POINTS.find((p) => p.spot.kind === "terminal" && p.spot.node === node);
const label = (pred: (p: Point) => boolean, fallback: string) => inSentence(BO_POINTS.find(pred)?.label ?? fallback);
function describeTest(t: BoTest): string {
  switch (t.tool) {
    case "volts":
    case "ohms": {
      const a = named(t.a);
      const b = named(t.b);
      const what = t.tool === "volts" ? "Volts" : "Ohms, power off";
      return a && b ? `${what}: ${pointName(a)} to ${pointName(b)}` : what;
    }
    case "amps":
      return `Clamp the ${label((p) => p.spot.kind === "clamp" && p.spot.wire === t.wire, "wire")}`;
    case "gas":
      return t.tap === "inlet" ? "Manometer on the gas valve's inlet tap" : "Manometer on the gas valve's outlet (manifold) tap";
    case "pressure":
      return "Read the boiler's pressure gauge";
    case "microamps":
      return "Microamps in series with the flame rod";
    case "temperature":
      return `Temperature: ${label((p) => p.spot.kind === "probe" && p.spot.probe === t.probe, "the pipe")}`;
    case "code":
      return t.item === "display" ? "Read the control's display" : "Read the low-water cutoff's light";
    case "look":
      return `Look at the ${label((p) => p.spot.kind === "look" && p.spot.item === t.item, "part")}`;
  }
}

function meaning(mode: string, value: number | string | null): string {
  if (typeof value !== "number") return "";
  if (mode === "volts") {
    const v = Math.abs(value);
    if (v > 100) return "120 volts between them";
    if (v > 18 && v < 32) return "24 volts between them";
    if (v < 2) return "No power, or the same on both";
    return "Not 24 or 120. Find out why";
  }
  if (mode === "pressure") return value >= 30 ? "At the relief valve's setting" : value < 8 ? "Low for a full system" : "";
  return "";
}

const SWITCH: ControlToggle<BoControls> = {
  id: "serviceSwitch", short: "Service switch", label: (c) => (c.serviceSwitch ? "Service switch on" : "Service switch off"),
  on: (c) => c.serviceSwitch, set: (c, on) => ({ ...c, serviceSwitch: on }),
};
const CALL: ControlToggle<BoControls> = { id: "call", short: "Call", label: (c) => (c.call ? "Calling for heat" : "Thermostat off"), on: (c) => c.call, set: (c, on) => ({ ...c, call: on }) };

/** What a tech does first for what the customer says (never the answer). */
const DISPLAY: { test: BoTest } = { test: { tool: "code", item: "display" } };
const PIPES: readonly { test: BoTest }[] = [{ test: { tool: "temperature", probe: "supplyPipe" } }, { test: { tool: "temperature", probe: "returnPipe" } }];
const ROUTINE: Partial<Record<BoSymptom, readonly { test: BoTest }[]>> = {
  silent: [DISPLAY],
  hotBoilerColdHouse: [DISPLAY, ...PIPES],
  gurgling: [{ test: { tool: "pressure", port: "boiler" } }, ...PIPES],
  pumpNoFire: [DISPLAY],
  lightsDropsOut: [DISPLAY],
  dripping: [{ test: { tool: "pressure", port: "boiler" } }],
};

export const BO_KIT: LabKit<BoState, BoParts, BoControls, BoTest, BoSight, BoFault, BoDiagnosis> = {
  id: "bo",
  name: "Boiler",
  noun: "boiler",
  missing: "heat",
  pictures: "/marketing/hvac-lab/bo",
  views: BO_VIEWS,
  points: BO_POINTS,
  wires: BO_WIRES,
  tools: TOOLS,
  hintTests: BO_HINT_TESTS,
  testFor,
  read: takeBoReading,
  liveAcross: (s, t) => (t.tool === "ohms" ? isBoLiveAt(s, t.a, t.b) : false),
  volts: (s) => {
    const out: Record<string, number> = {};
    for (const [k, v] of boPots(s)) out[k] = abs(v);
    return out;
  },
  describeTest,
  nearNodes: (spot) => {
    switch (spot.kind) {
      case "terminal":
        return [spot.node];
      case "clamp":
        return spot.wire === "circulator" ? ["CIRC1", "CIRC2"] : ["SWI", "SWO"];
      case "port":
        return spot.port === "boiler" ? ["LWI", "LWO"] : ["PV", "MV", "GVC"];
      case "probe":
        return spot.probe === "flameRod" ? ["PV", "GVC"] : ["CIRC1", "CIRC2"];
      case "flame":
        return [];
      case "readout":
        return spot.item === "lwco" ? ["LWI", "LWO"] : ["CL", "CN"];
      case "look":
        return ({ serviceSwitch: ["SWI", "SWO"], gasCock: ["PV", "GVC"], damperBlade: ["DM5", "DM2"], chimneyTop: ["SP1", "SP2"], rolloutButton: ["RO1", "RO2"], pilotInsulator: ["PV", "GVC"], flameRod: ["PV", "GVC"], supplyValve: ["CIRC1", "CIRC2"], expansionTank: [], reliefValve: [] } as Record<string, NodeId[]>)[spot.item] ?? [];
    }
  },
  phaseWords: (s, c) =>
    !c.serviceSwitch || !s.powered
      ? "No power"
      : s.phase === "softLockout" ? "Soft lockout"
        : s.phase === "limit" ? "Waiting for a limit"
          : s.phase === "damper" || s.phase === "damperFailed" ? "Waiting for the damper"
            : s.mainLit ? "Firing"
              : s.phase === "trial" ? "Pilot trial"
                : s.phase === "retry" || s.phase === "recycle" ? "Retry delay"
                  : c.call ? "Calling, not firing" : "Thermostat off",
  meaning,
  controls: BO_CONTROLS,
  controlsFor: (f) => ({ ...BO_CONTROLS, ...f.day }),
  toggles: [SWITCH, CALL],
  call: CALL,
  withLifted: (c, wires) => ({ ...c, lifted: wires as BoControls["lifted"] }),
  // [M] A soft lockout clears by cycling the power.
  restartToggle: (s) => (s.phase === "softLockout" ? SWITCH : CALL),
  routine: (f) => ROUTINE[BO_SYMPTOM[f.answer]] ?? [],
  showFailing: true,
  // The house has been without heat a while when the tech arrives.
  walkUp: 240,
  arrive: 0,
  powered: (c) => c.serviceSwitch,
  working: (s) => s.circRunning && s.flow > 3 && (s.mainLit || s.phase === "satisfied") && s.waterF > s.insideF + 40 && !s.reliefDripping,
  workingWords: "It is heating right.",
  signs: (s, showCodes) => [
    { name: "Display", on: s.powered, value: !s.powered ? "Dark" : showCodes ? (s.status === "Err" ? "Err" : `STA ${s.status}`) : "Lit", mono: showCodes && s.powered },
    { name: "Circulator", on: s.circRunning, value: s.circRunning ? "Running" : s.circHumming ? "Humming" : "Off", spin: s.circRunning ? 1 : 0 },
    { name: "Pilot", on: s.pilotLit, value: s.pilotLit ? "Lit" : "Out" },
    { name: "Burners", on: s.mainLit, value: s.mainLit ? "Firing" : "Off" },
    { name: "Gauge", on: false, value: `${Math.round(s.psi)} psi, ${Math.round(s.waterF)}\u00b0F`, mono: true },
    { name: "Relief valve", on: s.reliefDripping, value: s.reliefDripping ? "Dripping" : "Dry" },
  ],
  loops: ["flame", "blower", "lockedhum"],
  soundMix: (s) => ({
    loops: {
      flame: [s.mainLit ? 0.38 : s.pilotLit ? 0.08 : 0, 1],
      // A wet-rotor circulator is quiet: a soft hum while it runs, louder when it's air-bound.
      blower: [s.circRunning ? (s.gurgling ? 0.2 : 0.08) : 0, 1.4],
      lockedhum: [s.circHumming ? 0.2 : 0, 1],
    },
    relays: `${s.circOut}${s.pilotValve}${s.mainValve}`,
    click: "relay",
    lit: s.mainLit,
  }),
  unit: BO_UNIT,
  evidence: BO_EVIDENCE,
  goodParts: GOOD_BO,
  faults: BO_FAULTS,
  cases: BO_CASES,
  sections: BO_SECTIONS,
  diagnoses: BO_DIAGNOSES,
  callNumber: boCallNumber,
  faultForCall: (n) => BO_FAULTS[n - 1],
  faultById: boFaultById,
  complaint: boComplaint,
  customer: {
    caller: boCallerFor,
    say: (f) => BO_SAY[f.id] ?? "",
    readBack: (words, f) => boReadBack(words, f.answer),
    quick: ["No power", "Thermostat", "Water or pressure", "Circulation", "Damper", "A safety", "Pilot", "Gas", "Not sure yet"],
    repaired: (s) => `Repaired. It's heating right: ${Math.round(s.waterF)}\u00b0F supply, the radiators warming.`,
    thanksAsk: BO_THANKS_ASK,
    thanksDone: BO_THANKS_DONE,
    voiced: false,
  },
  lessonFor: () => null,
};
