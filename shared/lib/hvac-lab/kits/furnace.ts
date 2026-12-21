/**
 * The gas furnace's kit: the existing furnace modules (circuit, furnace, faults, points, customer, evidence) presented
 * through the shared `LabKit` contract. No behaviour lives here that the furnace modules don't already have.
 */
import { isLiveAt, solveCircuit, WIRES } from "@/shared/lib/hvac-lab/circuit";
import { complaint } from "@/shared/lib/hvac-lab/customer";
import { type Sight, type Test, FURNACE_UNIT, takeReading } from "@/shared/lib/hvac-lab/evidence";
import { callNumber, CASES, DIAGNOSES, type Diagnosis, type Fault, faultById, faultForCall, FAULTS, SECTIONS } from "@/shared/lib/hvac-lab/faults";
import { type Controls, displayText, type FurnaceState, GOOD_PARTS, type Parts } from "@/shared/lib/hvac-lab/furnace";
import type { LabKit, Point, Tool } from "@/shared/lib/hvac-lab/kit";
import { HINT_TESTS, POINTS, VIEWS } from "@/shared/lib/hvac-lab/points";
import { describeTest, fresh, PHASE, testFor, UNIT } from "@/shared/lib/hvac-lab/run";

const TOOLS: readonly Tool[] = [
  { mode: "volts", mark: "V", name: "Volts", title: "AC volts", unit: UNIT.volts, spot: "terminal", twoLead: true, deadOnly: false },
  { mode: "ohms", mark: "Ω", name: "Ohms", title: "Ohms", unit: UNIT.ohms, spot: "terminal", twoLead: true, deadOnly: true },
  { mode: "microamps", mark: "µA", name: "Flame", title: "DC microamps", unit: UNIT.microamps, spot: "flame", twoLead: false, deadOnly: false },
  { mode: "amps", mark: "A", name: "Clamp", title: "Clamp meter", unit: UNIT.amps, spot: "clamp", twoLead: false, deadOnly: false },
  { mode: "pressure", mark: "in.", name: "Pressure", title: "Pressure gauge", unit: UNIT.pressure, spot: "port", twoLead: false, deadOnly: false },
  { mode: "temperature", mark: "°F", name: "Temp", title: "Thermometer", unit: UNIT.temperature, spot: "probe", twoLead: false, deadOnly: false },
  { mode: "look", mark: "Look", name: "Closer", title: "Look closer", unit: "", spot: "look", twoLead: false, deadOnly: false },
];

/** What a voltage reading means in a few words, without saying what's wrong. */
function meaning(mode: string, value: number | string | null): string {
  if (mode !== "volts" || typeof value !== "number") return "";
  const v = Math.abs(value);
  if (v > 100) return "120 volts between them";
  if (v > 18 && v < 32) return "24 volts between them";
  if (v < 2) return "No power, or the same on both";
  return "Not 24 and not 120. Find out why";
}

export const FURNACE_KIT: LabKit<FurnaceState, Parts, Controls, Test, Sight, Fault, Diagnosis> = {
  id: "furnace",
  name: "Gas furnace",
  noun: "furnace",
  missing: "heat",
  pictures: "/marketing/hvac-lab",
  views: VIEWS,
  points: POINTS as readonly Point[],
  wires: WIRES,
  tools: TOOLS,
  hintTests: HINT_TESTS,
  testFor: (mode, red, black) => testFor(mode as never, red as never, black as never),
  read: takeReading,
  liveAcross: (f, test) => (test.tool === "ohms" ? isLiveAt(f.circuit, test.a, test.b) : false),
  volts: (f) => solveCircuit(f.circuit).volts,
  describeTest,
  phaseWords: (f, c) => (c.serviceSwitch ? (PHASE[f.phase] ?? "") : "Power off"),
  meaning,
  controls: fresh,
  toggles: [
    { id: "power", short: "Power", label: (c) => (c.serviceSwitch ? "Power on" : "Power off"), on: (c) => c.serviceSwitch, set: (c, on) => ({ ...c, serviceSwitch: on, lifted: on ? [] : c.lifted }) },
    { id: "call", short: "Heat call", label: (c) => (c.callForHeat ? "Calling for heat" : "No heat call"), on: (c) => c.callForHeat, set: (c, on) => ({ ...c, callForHeat: on }) },
  ],
  call: { id: "call", short: "Heat call", label: (c) => (c.callForHeat ? "Calling for heat" : "No heat call"), on: (c) => c.callForHeat, set: (c, on) => ({ ...c, callForHeat: on }) },
  withLifted: (c, wires) => ({ ...c, lifted: wires as Controls["lifted"] }),
  signs: (f, showCodes) => {
    const code = displayText(f);
    return [
      { name: "Display", on: Boolean(code) && code !== "IdL", value: !code ? "Dark" : showCodes ? code : "Lit", mono: Boolean(code) && showCodes },
      { name: "Inducer", on: f.inducerSpeed > 0.4, value: f.inducerSpeed > 0.4 ? "Running" : f.circuit.relayInducer && f.circuit.inducerTurning === false && !f.circuit.inducerOpen && f.phaseTime > 2 ? "Humming" : "Off", spin: f.inducerSpeed },
      { name: "Igniter", on: f.igniterHeat > 0.5, value: f.igniterHeat > 0.5 ? "Glowing" : "Dark" },
      { name: "Flame", on: f.flame > 0.3, value: f.flame > 0.3 ? "Burning" : "None" },
      { name: "Blower", on: f.blowerSpeed > 0.4, value: f.blowerSpeed > 0.4 ? "Running" : "Off", spin: f.blowerSpeed },
    ];
  },
  unit: FURNACE_UNIT,
  goodParts: GOOD_PARTS,
  faults: FAULTS,
  cases: CASES,
  sections: SECTIONS,
  diagnoses: DIAGNOSES,
  callNumber,
  faultForCall,
  faultById,
  complaint,
};
