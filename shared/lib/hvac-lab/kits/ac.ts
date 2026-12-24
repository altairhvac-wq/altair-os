/**
 * The air conditioner's kit: the AC model (ac/*) presented through the shared `LabKit` contract.
 */
import { AC_WIRES, type AcCircuitState, acVolts, isAcLiveAt } from "@/shared/lib/hvac-lab/ac/circuit";
import { AC_SAY, AC_SYMPTOM, AC_THANKS_ASK, AC_THANKS_DONE, type AcSymptom, acCallerFor, acComplaint, acReadBack } from "@/shared/lib/hvac-lab/ac/customer";
import { AC_DIAGNOSES, AC_FAULTS, AC_SECTIONS, type AcDiagnosis, type AcFault, acCallNumber, acDayOf, acFaultById } from "@/shared/lib/hvac-lab/ac/faults";
import { AC_CASES, AC_EVIDENCE, AC_HINT_TESTS, AC_UNIT, type AcSight, type AcTest, takeAcReading } from "@/shared/lib/hvac-lab/ac/lab";
import { AC_POINTS, AC_VIEWS } from "@/shared/lib/hvac-lab/ac/points";
import { AC_CONTROLS, type AcControls, type AcParts, type AcState, GOOD_AC, bubbleAt, dewAt } from "@/shared/lib/hvac-lab/ac/unit";
import { abs } from "@/shared/lib/hvac-lab/ac/phasor";
import { type ControlToggle, type LabKit, type Point, pointName, type Tool, inSentence } from "@/shared/lib/hvac-lab/kit";

const TOOLS: readonly Tool[] = [
  { mode: "volts", mark: "V", name: "Volts", title: "AC volts", unit: "V AC", spot: "terminal", twoLead: true, deadOnly: false },
  { mode: "ohms", mark: "Ω", name: "Ohms", title: "Ohms", unit: "Ω", spot: "terminal", twoLead: true, deadOnly: true },
  { mode: "microfarads", mark: "µF", name: "Cap", title: "Capacitance", unit: "µF", spot: "terminal", twoLead: true, deadOnly: true },
  { mode: "amps", mark: "A", name: "Clamp", title: "Clamp meter", unit: "A AC", spot: "clamp", twoLead: false, deadOnly: false },
  { mode: "pressure", mark: "psi", name: "Gauges", title: "Manifold gauge", unit: "psig", spot: "port", twoLead: false, deadOnly: false },
  { mode: "temperature", mark: "°F", name: "Temp", title: "Thermometer", unit: "°F", spot: "probe", twoLead: false, deadOnly: false },
  { mode: "look", mark: "Look", name: "Closer", title: "Look closer", unit: "", spot: "look", twoLead: false, deadOnly: false },
];

function testFor(mode: string, red: Point | null, black: Point | null): AcTest | null {
  if (!red) return null;
  const s = red.spot;
  if (mode === "volts" || mode === "ohms" || mode === "microfarads") return s.kind === "terminal" && black?.spot.kind === "terminal" ? { tool: mode, a: s.node, b: black.spot.node } : null;
  if (mode === "amps" && s.kind === "clamp") return { tool: "amps", wire: s.wire };
  if (mode === "pressure" && s.kind === "port") return { tool: "pressure", port: s.port as "suction" | "liquid" };
  if (mode === "temperature" && s.kind === "probe") return { tool: "temperature", probe: s.probe as never };
  if (mode === "look" && s.kind === "look") return { tool: "look", item: s.item as never };
  return null;
}

const named = (node: string) => AC_POINTS.find((p) => p.spot.kind === "terminal" && p.spot.node === node);
function describeTest(t: AcTest): string {
  switch (t.tool) {
    case "volts":
    case "ohms":
    case "microfarads": {
      const a = named(t.a);
      const b = named(t.b);
      const what = t.tool === "volts" ? "Volts" : t.tool === "ohms" ? "Ohms, wires lifted" : "Microfarads, power off";
      return a && b ? `${what}: ${pointName(a)} to ${pointName(b)}` : what;
    }
    case "amps":
      return `Clamp the ${inSentence(AC_POINTS.find((p) => p.spot.kind === "clamp" && p.spot.wire === t.wire)?.label ?? "wire")}`;
    case "pressure":
      return t.port === "suction" ? "Gauge on the suction port" : "Gauge on the liquid port";
    case "temperature":
      return `Temperature: ${inSentence(AC_POINTS.find((p) => p.spot.kind === "probe" && p.spot.probe === t.probe)?.label ?? "the air")}`;
    case "look":
      return `Look at the ${inSentence(AC_POINTS.find((p) => p.spot.kind === "look" && p.spot.item === t.item)?.label ?? "part")}`;
  }
}

/** A voltage's meaning in a few words, without the answer: this unit has 240, 120 and 24. */
function meaning(mode: string, value: number | string | null): string {
  if (typeof value !== "number") return "";
  if (mode === "volts") {
    const v = Math.abs(value);
    if (v > 300) return "More than line voltage: a running capacitor";
    if (v > 200) return "240 volts between them";
    if (v > 100) return "120 volts between them";
    if (v > 18 && v < 32) return "24 volts between them";
    if (v < 2) return "No power, or the same on both";
    return "Not 24, 120 or 240. Find out why";
  }
  if (mode === "microfarads") return "Within 6 percent of the label is good";
  return "";
}

const BREAKER: ControlToggle<AcControls> = { id: "breaker", short: "Breaker", label: (c) => (c.breaker ? "Breaker on" : "Breaker off"), on: (c) => c.breaker, set: (c, on) => ({ ...c, breaker: on }) };
const CALL: ControlToggle<AcControls> = { id: "call", short: "Cool call", label: (c) => (c.callCool ? "Calling for cooling" : "Thermostat off"), on: (c) => c.callCool, set: (c, on) => ({ ...c, callCool: on }) };

/** What the customer says on the phone: what a homeowner notices, never the cause. */
/** The refrigerant workup: both pressures and both line temperatures give superheat and subcooling. */
const WORKUP: readonly { test: AcTest }[] = [
  { test: { tool: "pressure", port: "suction" } as AcTest }, { test: { tool: "temperature", probe: "suctionLine" } as AcTest },
  { test: { tool: "pressure", port: "liquid" } as AcTest }, { test: { tool: "temperature", probe: "liquidLine" } as AcTest },
];
/** Disconnect pulled, thermostat off, and the wires lifted off these terminals, for a run of power-off checks. */
const deadAt = (nodes: readonly string[]) => (c: AcControls): AcControls => ({
  ...c, disconnect: false, callCool: false,
  lifted: (Object.keys(AC_WIRES) as (keyof typeof AC_WIRES)[]).filter((w) => AC_WIRES[w].ends.some((n) => nodes.includes(n))),
});
const COMP_DEAD = deadAt(["COMPC", "COMPR", "COMPS"]);
const FAN_DEAD = deadAt(["FANCOM", "FANRUN", "FANSTART"]);
const ROUTINE: Partial<Record<AcSymptom, readonly { test: AcTest; controls?: (c: AcControls) => AcControls }[]>> = {
  // Poor cooling: the workup, and the temperature drop across the drier (a restriction shows as a cold drier outlet).
  weak: [...WORKUP, { test: { tool: "temperature", probe: "drierOut" } as AcTest }], lowAir: WORKUP, frozen: WORKUP,
  // Hums and won't start: power off, the capacitor's HERM side, then the compressor's three windings.
  hums: [
    { test: { tool: "microfarads", a: "CAPH", b: "CAPC" }, controls: COMP_DEAD },
    { test: { tool: "ohms", a: "COMPC", b: "COMPR" }, controls: COMP_DEAD },
    { test: { tool: "ohms", a: "COMPC", b: "COMPS" }, controls: COMP_DEAD },
    { test: { tool: "ohms", a: "COMPR", b: "COMPS" }, controls: COMP_DEAD },
  ],
  // The fan won't turn: power off, the capacitor's FAN side, spin the blade, the motor's winding.
  fanStill: [
    { test: { tool: "microfarads", a: "CAPF", b: "CAPC" }, controls: FAN_DEAD },
    { test: { tool: "look", item: "fanBlade" } as AcTest, controls: FAN_DEAD },
    { test: { tool: "ohms", a: "FANCOM", b: "FANRUN" }, controls: FAN_DEAD },
  ],
  // Won't shut off: turn the thermostat off and read the contactor's coil while it stays pulled in.
  wontStop: [
    { test: { tool: "volts", a: "CC1", b: "CC2" }, controls: (c) => ({ ...c, callCool: false }) },
    { test: { tool: "volts", a: "CT1", b: "CT2" }, controls: (c) => ({ ...c, callCool: false }) },
  ],
};

export const AC_KIT: LabKit<AcState, AcParts, AcControls, AcTest, AcSight, AcFault, AcDiagnosis> = {
  id: "ac",
  name: "Air conditioner",
  noun: "air conditioner",
  missing: "cooling",
  pictures: "/marketing/hvac-lab/ac",
  views: AC_VIEWS,
  points: AC_POINTS,
  wires: AC_WIRES,
  tools: TOOLS,
  hintTests: AC_HINT_TESTS,
  testFor,
  read: takeAcReading,
  liveAcross: (s, t) => (t.tool === "ohms" || t.tool === "microfarads" ? isAcLiveAt(s.circuit as AcCircuitState, t.a, t.b) : false),
  volts: (s) => {
    const out: Record<string, number> = {};
    for (const [k, v] of acVolts(s.circuit)) out[k] = abs(v);
    return out;
  },
  describeTest,
  nearNodes: (spot) => {
    switch (spot.kind) {
      case "terminal":
        return [spot.node];
      case "clamp":
        return [...(AC_WIRES[spot.wire as keyof typeof AC_WIRES]?.ends ?? [])];
      case "port":
        return spot.port === "suction" ? ["LP1", "LP2"] : ["HP1", "HP2"];
      case "probe":
        return ({ suctionLine: ["LP1", "LP2"], liquidLine: ["HP1", "HP2"], drierOut: ["HP1", "HP2"], outdoorAir: ["FANCOM", "FANRUN"], supplyAir: ["FG"], returnAir: ["FG"] } as Record<string, string[]>)[spot.probe] ?? [];
      case "flame":
        return [];
      case "readout":
        return [];
      case "look":
        return (
          {
            breaker: ["DL1", "DL2"], condenserCoil: ["FANCOM", "FANRUN"], capacitor: ["CAPH", "CAPF", "CAPC"], contacts: ["CL1", "CT1"], compTerminal: ["COMPC", "COMPS", "COMPR"],
            fanWire: ["CT1", "FANCOM"], fanBlade: ["FANCOM", "FANRUN"], compShell: ["COMPC", "COMPR"], drainPan: ["FS1", "FS2"], filter: ["FG"], txvBulb: ["LP1", "LP2"], yWire: ["OY"],
          } as Record<string, string[]>
        )[spot.item] ?? [];
    }
  },
  phaseWords: (s, c) =>
    !c.breaker || !c.disconnect ? "Power off" : s.compRunning ? "Running" : s.contactClosed ? (s.overloadOpen ? "Contactor in, compressor off" : "Contactor in") : c.callCool ? "Calling, not running" : "Thermostat off",
  meaning,
  controls: AC_CONTROLS,
  toggles: [
    BREAKER,
    { id: "disconnect", short: "Disconnect", label: (c) => (c.disconnect ? "Disconnect in" : "Disconnect pulled"), on: (c) => c.disconnect, set: (c, on) => ({ ...c, disconnect: on, lifted: on ? [] : c.lifted }) },
    CALL,
  ],
  call: CALL,
  withLifted: (c, wires) => ({ ...c, lifted: wires as AcControls["lifted"] }),
  restartToggle: (s) => (s.tripped ? BREAKER : CALL),
  controlsFor: (f) => ({ ...AC_CONTROLS, ...acDayOf(f) }),
  wordTokens: (steps, at, fault) => {
    const day = acDayOf(fault);
    const num = (i: number) => {
      const v = steps[i]?.seen.at(-1)?.value;
      return typeof v === "number" ? v : NaN;
    };
    const lastPort = (port: string) => {
      for (let i = at; i >= 0; i -= 1) if ((steps[i].test as AcTest).tool === "pressure" && (steps[i].test as { port?: string }).port === port) return num(i);
      return NaN;
    };
    const lastProbe = (probe: string) => {
      for (let i = at - 1; i >= 0; i -= 1) if ((steps[i].test as { probe?: string }).probe === probe) return num(i);
      return NaN;
    };
    const r = (x: number) => (Number.isFinite(x) ? String(Math.round(x)) : "?");
    const t = steps[at]?.test as AcTest | undefined;
    const v = at >= 0 ? num(at) : NaN;
    const sat = t?.tool === "pressure" ? (t.port === "suction" ? dewAt(v) : bubbleAt(v)) : NaN;
    return {
      v: r(v),
      out: String(day.outdoorF),
      ret: String(day.returnF),
      sat: r(sat),
      satSuction: r(dewAt(lastPort("suction"))),
      satLiquid: r(bubbleAt(lastPort("liquid"))),
      sh: r(v - dewAt(lastPort("suction"))),
      sc: r(bubbleAt(lastPort("liquid")) - v),
      drop: r(lastProbe("liquidLine") - v),
      // What a healthy unit runs at on this day: the evaporator about 40 F at 78 F return air, the condenser about 24 F over the outdoor air.
      evapNormal: r(40 + 0.45 * (day.returnF - 78)),
      condNormal: r(day.outdoorF + 24),
    };
  },
  routine: (f) => ROUTINE[AC_SYMPTOM[f.answer]] ?? [],
  showFailing: true,
  arrive: 300,
  powered: (c) => c.breaker && c.disconnect,
  working: (s) => s.compRunning && s.fanRunning && s.blowerRunning && s.coolTime > 60,
  workingWords: "It is cooling.",
  signs: (s) => [
    { name: "Contactor", on: s.contactClosed, value: s.contactClosed ? "Pulled in" : "Out" },
    { name: "Compressor", on: s.compRunning, value: s.compRunning ? "Running" : s.compStalled > 0.3 ? "Humming" : "Off" },
    { name: "Outdoor fan", on: s.fanRunning, value: s.fanRunning ? "Running" : !s.fanProtectorOpen && s.fanHeat > 0.02 && s.contactClosed ? "Humming" : "Off", spin: s.fanSpeed },
    { name: "Indoor blower", on: s.blowerRunning, value: s.blowerRunning ? "Running" : "Off", spin: s.blowerRunning ? 1 : 0 },
    { name: "Suction line", on: s.ice > 0.5, value: s.ice > 0.5 ? "Frosted" : s.compRunning && s.te < 55 ? "Cold, sweating" : "Warm" },
  ],
  loops: ["compressor", "condenserfan", "lockedhum", "blower"],
  soundMix: (s) => ({
    loops: {
      compressor: [s.compRunning ? 0.42 : 0, 1],
      condenserfan: [s.fanSpeed ** 2 * 0.36, 0.72 + s.fanSpeed * 0.28],
      // A compressor (or fan) powered but stuck hums hard; kept below the rest so it never blasts.
      lockedhum: [(!s.compRunning && s.compStalled > 0.3) || (s.contactClosed && !s.fanRunning && !s.fanProtectorOpen && s.fanHeat > 0.02) ? 0.18 : 0, 1],
      // The indoor blower is inside the house: faint from the condenser.
      blower: [s.blowerRunning ? 0.1 : 0, 0.9],
    },
    relays: `${s.contactClosed}`,
    click: "contactor",
    lit: false,
  }),
  unit: AC_UNIT,
  evidence: AC_EVIDENCE,
  goodParts: GOOD_AC,
  faults: AC_FAULTS,
  cases: AC_CASES,
  sections: AC_SECTIONS,
  diagnoses: AC_DIAGNOSES,
  callNumber: acCallNumber,
  faultForCall: (n) => AC_FAULTS[n - 1],
  faultById: acFaultById,
  complaint: acComplaint,
  customer: {
    caller: acCallerFor,
    say: (f) => AC_SAY[f.id] ?? "",
    readBack: (words, f) => acReadBack(words, f.answer),
    quick: ["No power", "Thermostat", "Capacitor", "Contactor", "Compressor", "Refrigerant", "Not sure yet"],
    repaired: (s) => `Repaired. It's cooling: ${s.supplyAir.toFixed(0)}\u00b0F at the vents.`,
    thanksAsk: AC_THANKS_ASK,
    thanksDone: AC_THANKS_DONE,
    voiced: false,
  },
  // No HVAC School lessons on air conditioners yet: the report leaves the lesson link off rather than point at a furnace one.
  lessonFor: () => null,
};
