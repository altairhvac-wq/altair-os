/**
 * The heat pump's kit: the heat pump model (hp/*) presented through the shared `LabKit` contract. Each call happens on
 * its own day (a winter call in heat, a summer call in cooling), so the controls come from the call.
 */
import { abs } from "@/shared/lib/hvac-lab/ac/phasor";
import { HP_WIRES, type HpCircuitState, type NodeId, hpVolts, isHpLiveAt } from "@/shared/lib/hvac-lab/hp/circuit";
import { HP_SAY, HP_SYMPTOM, HP_THANKS_ASK, HP_THANKS_DONE, type HpSymptom, hpCallerFor, hpComplaint, hpReadBack } from "@/shared/lib/hvac-lab/hp/customer";
import { HP_DIAGNOSES, HP_FAULTS, HP_SECTIONS, type HpDiagnosis, type HpFault, hpCallNumber, hpFaultById } from "@/shared/lib/hvac-lab/hp/faults";
import { HP_CASES, HP_EVIDENCE, HP_HINT_TESTS, HP_UNIT, type HpSight, type HpTest, hpWiresAt, takeHpReading } from "@/shared/lib/hvac-lab/hp/lab";
import { HP_POINTS, HP_VIEWS } from "@/shared/lib/hvac-lab/hp/points";
import { GOOD_HP, HP_CONTROLS, type HpControls, type HpParts, type HpState } from "@/shared/lib/hvac-lab/hp/unit";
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

function testFor(mode: string, red: Point | null, black: Point | null): HpTest | null {
  if (!red) return null;
  const s = red.spot;
  if (mode === "volts" || mode === "ohms" || mode === "microfarads") return s.kind === "terminal" && black?.spot.kind === "terminal" ? { tool: mode, a: s.node, b: black.spot.node } : null;
  if (mode === "amps" && s.kind === "clamp") return { tool: "amps", wire: s.wire };
  if (mode === "pressure" && s.kind === "port") return { tool: "pressure", port: s.port as never };
  if (mode === "temperature" && s.kind === "probe") return { tool: "temperature", probe: s.probe as never };
  if (mode === "look" && s.kind === "look") return { tool: "look", item: s.item as never };
  return null;
}

const named = (node: string) => HP_POINTS.find((p) => p.spot.kind === "terminal" && p.spot.node === node);
const PORT_WORDS: Readonly<Record<string, string>> = { suction: "Gauge on the true suction port", vapor: "Gauge on the vapor valve's port", liquid: "Gauge on the liquid valve's port" };
function describeTest(t: HpTest): string {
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
      return `Clamp the ${inSentence(HP_POINTS.find((p) => p.spot.kind === "clamp" && p.spot.wire === t.wire)?.label ?? "wire")}`;
    case "pressure":
      return PORT_WORDS[t.port] ?? "Gauge";
    case "temperature":
      return `Temperature: ${inSentence(HP_POINTS.find((p) => p.spot.kind === "probe" && p.spot.probe === t.probe)?.label ?? "the air")}`;
    case "look":
      return `Look at the ${inSentence(HP_POINTS.find((p) => p.spot.kind === "look" && p.spot.item === t.item)?.label ?? "part")}`;
  }
}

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

const BREAKER: ControlToggle<HpControls> = { id: "breaker", short: "HP breaker", label: (c) => (c.breaker ? "Heat pump breaker on" : "Heat pump breaker off"), on: (c) => c.breaker, set: (c, on) => ({ ...c, breaker: on }) };
const AH_BREAKER: ControlToggle<HpControls> = { id: "ahBreaker", short: "AH breaker", label: (c) => (c.ahBreaker ? "Air handler breaker on" : "Air handler breaker off"), on: (c) => c.ahBreaker, set: (c, on) => ({ ...c, ahBreaker: on }) };
const CALL: ControlToggle<HpControls> = {
  id: "call",
  short: "Call",
  label: (c) => (c.call ? (c.mode === "heat" ? "Calling for heat" : "Calling for cooling") : "Thermostat off"),
  on: (c) => c.call,
  set: (c, on) => ({ ...c, call: on }),
};

/** What a tech does first for what the customer says (never the answer). */
const COMP_DEAD = (c: HpControls): HpControls => ({ ...c, disconnect: false, ahBreaker: false, call: false, lifted: hpWiresAt("COMPC", "COMPR", "COMPS") });
const FAN_DEAD = (c: HpControls): HpControls => ({ ...c, disconnect: false, ahBreaker: false, call: false, lifted: hpWiresAt("FANCOM", "FANRUN", "FANSTART") });
const SENSOR_DEAD = (c: HpControls): HpControls => ({ ...c, disconnect: false, ahBreaker: false, call: false, lifted: hpWiresAt("DS1", "DS2") });
/** The heat-mode workup: true suction and its line (superheat at the outdoor coil), liquid port and line (subcooling in the indoor coil). */
const WORKUP: readonly { test: HpTest }[] = [
  { test: { tool: "pressure", port: "suction" } }, { test: { tool: "temperature", probe: "suctionLine" } },
  { test: { tool: "pressure", port: "liquid" } }, { test: { tool: "temperature", probe: "liquidLine" } },
];
const ROUTINE: Partial<Record<HpSymptom, readonly { test: HpTest; controls?: (c: HpControls) => HpControls }[]>> = {
  weakHeat: WORKUP,
  hums: [
    { test: { tool: "microfarads", a: "CAPH", b: "CAPC" }, controls: COMP_DEAD },
    { test: { tool: "ohms", a: "COMPC", b: "COMPR" }, controls: COMP_DEAD },
    { test: { tool: "ohms", a: "COMPC", b: "COMPS" }, controls: COMP_DEAD },
    { test: { tool: "ohms", a: "COMPR", b: "COMPS" }, controls: COMP_DEAD },
  ],
  fanStill: [
    { test: { tool: "microfarads", a: "CAPF", b: "CAPC" }, controls: FAN_DEAD },
    { test: { tool: "look", item: "fanBlade" }, controls: FAN_DEAD },
    { test: { tool: "ohms", a: "FANCOM", b: "FANRUN" }, controls: FAN_DEAD },
  ],
  // Cold air in heat, or warm air in cool: is the valve's coil getting 24 volts, and is it set up right?
  coldAir: [{ test: { tool: "pressure", port: "suction" } }, { test: { tool: "volts", a: "RV1", b: "RV2" } }, { test: { tool: "look", item: "statSetting" } }],
  warmInCool: [{ test: { tool: "volts", a: "RV1", b: "RV2" } }, { test: { tool: "ohms", a: "RV1", b: "RV2" }, controls: (c) => ({ ...c, disconnect: false, ahBreaker: false, call: false, lifted: hpWiresAt("RV1", "RV2") }) }],
  // The house can't keep up on a cold day: does aux heat get asked for, and does it arrive?
  behind: [{ test: { tool: "volts", a: "STW", b: "STC" } }, { test: { tool: "volts", a: "AW", b: "AC" } }],
  // Aux heat is weak: which stage draws nothing?
  stripsWeak: [{ test: { tool: "amps", wire: "h1Feed" } }, { test: { tool: "amps", wire: "h2Feed" } }],
  noAir: [{ test: { tool: "volts", a: "BLW1", b: "BLW2" } }],
  // An iced coil that never defrosts: the sensor dead first (closed on a coil this cold?), then a forced defrost on the
  // TEST pins: does the board call for it (W2 out), and does the valve get its 24 volts?
  iced: [
    { test: { tool: "ohms", a: "DS1", b: "DS2" }, controls: SENSOR_DEAD },
    { test: { tool: "volts", a: "BW", b: "OC" }, controls: (c) => ({ ...c, testPins: true }) },
    { test: { tool: "volts", a: "RV1", b: "RV2" }, controls: (c) => ({ ...c, testPins: true }) },
  ],
  steams: [{ test: { tool: "ohms", a: "DS1", b: "DS2" }, controls: SENSOR_DEAD }],
};

export const HP_KIT: LabKit<HpState, HpParts, HpControls, HpTest, HpSight, HpFault, HpDiagnosis> = {
  id: "hp",
  name: "Heat pump",
  noun: "heat pump",
  missing: "heat",
  pictures: "/marketing/hvac-lab/hp",
  views: HP_VIEWS,
  points: HP_POINTS,
  wires: HP_WIRES,
  tools: TOOLS,
  hintTests: HP_HINT_TESTS,
  testFor,
  read: takeHpReading,
  liveAcross: (s, t) => (t.tool === "ohms" || t.tool === "microfarads" ? isHpLiveAt(s.circuit as HpCircuitState, t.a, t.b) : false),
  volts: (s) => {
    const out: Record<string, number> = {};
    for (const [k, v] of hpVolts(s.circuit)) out[k] = abs(v);
    return out;
  },
  describeTest,
  nearNodes: (spot) => {
    switch (spot.kind) {
      case "terminal":
        return [spot.node];
      case "clamp":
        return [...(HP_WIRES[spot.wire as keyof typeof HP_WIRES]?.ends ?? [])];
      case "port":
        return spot.port === "suction" ? ["LP1", "LP2"] : ["HP1", "HP2"];
      case "probe":
        return ({ suctionLine: ["LP1", "LP2"], vaporLine: ["HP1", "HP2"], liquidLine: ["HP1", "HP2"], outdoorCoil: ["DS1", "DS2"], outdoorAir: ["FANCOM", "FANRUN"], supplyAir: ["AG"], returnAir: ["AG"] } as Record<string, NodeId[]>)[spot.probe] ?? [];
      case "flame":
        return [];
      case "readout":
        return [];
      case "look":
        return (
          {
            breaker: ["DL1", "DL2"], ahBreaker: ["AL1", "AL2"], contacts: ["CL1", "CT1"], fanBlade: ["FANCOM", "FANRUN"], outdoorCoil: ["DS1", "DS2"], filter: ["AG"],
            statSetting: ["STO"], statMode: ["STW"], rWire: ["OR"], stripTerminals: ["EL1A", "EL1B"],
          } as Record<string, NodeId[]>
        )[spot.item] ?? [];
    }
  },
  phaseWords: (s, c) =>
    !c.breaker || !c.disconnect || !c.ahBreaker
      ? "Power off"
      : s.defrosting
        ? "Defrosting"
        : s.compRunning
          ? "Running"
          : s.contactClosed
            ? s.overloadOpen ? "Contactor in, compressor off" : "Contactor in"
            : c.call ? (s.heat1On ? "Strips only" : "Calling, not running") : "Thermostat off",
  meaning,
  controls: HP_CONTROLS,
  controlsFor: (f) => ({ ...HP_CONTROLS, ...f.day }),
  toggles: [
    BREAKER,
    { id: "disconnect", short: "Disconnect", label: (c) => (c.disconnect ? "Disconnect in" : "Disconnect pulled"), on: (c) => c.disconnect, set: (c, on) => ({ ...c, disconnect: on, lifted: on ? [] : c.lifted }) },
    AH_BREAKER,
    CALL,
    { id: "emHeat", short: "Em heat", label: (c) => (c.emHeat ? "Emergency heat" : "Normal heat"), on: (c) => c.emHeat, set: (c, on) => ({ ...c, emHeat: on }) },
    { id: "testPins", short: "TEST pins", label: (c) => (c.testPins ? "TEST pins jumpered" : "TEST pins open"), on: (c) => c.testPins, set: (c, on) => ({ ...c, testPins: on }) },
  ],
  call: CALL,
  withLifted: (c, wires) => ({ ...c, lifted: wires as HpControls["lifted"] }),
  restartToggle: (s) => (s.tripped ? BREAKER : s.ahTripped ? AH_BREAKER : CALL),
  routine: (f) => ROUTINE[HP_SYMPTOM[f.answer]] ?? [],
  showFailing: true,
  arrive: 300,
  powered: (c) => c.breaker && c.disconnect && c.ahBreaker,
  working: (s) => s.compRunning && s.blowerRunning && s.fanRunning && !s.defrosting && s.runTime > 60 && Math.abs(s.supplyAir - s.insideF) > 12,
  workingWords: "It is running right.",
  signs: (s) => [
    { name: "Contactor", on: s.contactClosed, value: s.contactClosed ? "Pulled in" : "Out" },
    { name: "Compressor", on: s.compRunning, value: s.compRunning ? "Running" : s.compStalled > 0.3 ? "Humming" : "Off" },
    { name: "Outdoor fan", on: s.fanRunning, value: s.fanRunning ? "Running" : s.defrosting ? "Off (defrost)" : !s.fanProtectorOpen && s.fanHeat > 0.02 && s.contactClosed ? "Humming" : "Off", spin: s.fanSpeed },
    { name: "Blower", on: s.blowerRunning, value: s.blowerRunning ? "Running" : "Off", spin: s.blowerRunning ? 1 : 0 },
    { name: "Outdoor coil", on: s.frost > 0.6 || s.defrosting, value: s.defrosting ? "Defrosting" : s.frost > 0.6 ? "Iced" : s.frost > 0.2 ? "Frosting" : "Clear" },
    { name: "Heat strips", on: s.heat1On, value: s.heat2On ? "Both on" : s.heat1On ? "Stage 1" : "Off" },
  ],
  loops: ["compressor", "condenserfan", "lockedhum", "blower", "steam"],
  soundMix: (s) => ({
    loops: {
      compressor: [s.compRunning ? 0.42 : 0, 1],
      condenserfan: [s.fanSpeed ** 2 * 0.36, 0.72 + s.fanSpeed * 0.28],
      lockedhum: [(!s.compRunning && s.compStalled > 0.3) || (s.contactClosed && !s.fanRunning && !s.fanProtectorOpen && s.fanHeat > 0.02) ? 0.18 : 0, 1],
      blower: [s.blowerRunning ? 0.14 : 0, 0.9],
      // Steam off the coil while it defrosts.
      steam: [s.defrosting ? 0.3 : 0, 1],
    },
    // The reversing valve's whoosh each time it shifts (into and out of defrost, or into cooling).
    events: { whoosh: s.valve > 0.5 },
    relays: `${s.contactClosed}`,
    click: "contactor",
    lit: false,
  }),
  unit: HP_UNIT,
  evidence: HP_EVIDENCE,
  goodParts: GOOD_HP,
  faults: HP_FAULTS,
  cases: HP_CASES,
  sections: HP_SECTIONS,
  diagnoses: HP_DIAGNOSES,
  callNumber: hpCallNumber,
  faultForCall: (n) => HP_FAULTS[n - 1],
  faultById: hpFaultById,
  complaint: hpComplaint,
  customer: {
    caller: hpCallerFor,
    say: (f) => HP_SAY[f.id] ?? "",
    readBack: (words, f) => hpReadBack(words, f.answer),
    quick: ["No power", "Thermostat", "Reversing valve", "Defrost", "Heat strips", "Capacitor", "Refrigerant", "Not sure yet"],
    repaired: (s) => `Repaired. It's running right: ${s.supplyAir.toFixed(0)}\u00b0F at the vents.`,
    thanksAsk: HP_THANKS_ASK,
    thanksDone: HP_THANKS_DONE,
    voiced: false,
  },
  lessonFor: () => null,
};
