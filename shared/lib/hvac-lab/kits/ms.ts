/**
 * The mini split's kit: the mini split model (ms/*) presented through the shared `LabKit` contract. Each call
 * happens on its own day (a summer call in cooling, a winter call in heat). Two tools are new to the bench here: DC
 * volts (the S2-S3 signal, the bus, the thermistors, the fan's speed signal) and reading the codes off the running
 * unit (the head's lamp and the inverter board's LED).
 */
import { abs } from "@/shared/lib/hvac-lab/ac/phasor";
import { type ControlToggle, type LabKit, type Point, pointName, type Tool, inSentence } from "@/shared/lib/hvac-lab/kit";
import { MS_WIRES, type NodeId, isMsLiveAt, msPots } from "@/shared/lib/hvac-lab/ms/circuit";
import { MS_SAY, MS_SYMPTOM, MS_THANKS_ASK, MS_THANKS_DONE, type MsSymptom, msCallerFor, msComplaint, msReadBack } from "@/shared/lib/hvac-lab/ms/customer";
import { MS_DIAGNOSES, MS_FAULTS, MS_SECTIONS, type MsDiagnosis, type MsFault, msCallNumber, msFaultById } from "@/shared/lib/hvac-lab/ms/faults";
import { MS_CASES, MS_EVIDENCE, MS_HINT_TESTS, MS_UNIT, type MsSight, type MsTest, takeMsReading } from "@/shared/lib/hvac-lab/ms/lab";
import { MS_POINTS, MS_VIEWS } from "@/shared/lib/hvac-lab/ms/points";
import { GOOD_MS, MS_CONTROLS, type MsControls, type MsParts, type MsState } from "@/shared/lib/hvac-lab/ms/unit";

const TOOLS: readonly Tool[] = [
  { mode: "volts", mark: "V~", name: "Volts", title: "AC volts", unit: "V AC", spot: "terminal", twoLead: true, deadOnly: false },
  { mode: "vdc", mark: "V=", name: "DC", title: "DC volts", unit: "V DC", spot: "terminal", twoLead: true, deadOnly: false },
  { mode: "ohms", mark: "Ω", name: "Ohms", title: "Ohms", unit: "Ω", spot: "terminal", twoLead: true, deadOnly: true },
  { mode: "amps", mark: "A", name: "Clamp", title: "Clamp meter", unit: "A AC", spot: "clamp", twoLead: false, deadOnly: false },
  { mode: "pressure", mark: "psi", name: "Gauge", title: "Gauge", unit: "psig", spot: "port", twoLead: false, deadOnly: false },
  { mode: "temperature", mark: "°F", name: "Temp", title: "Thermometer", unit: "°F", spot: "probe", twoLead: false, deadOnly: false },
  { mode: "code", mark: "Err", name: "Codes", title: "Read the codes", unit: "", spot: "readout", twoLead: false, deadOnly: false },
  { mode: "look", mark: "Look", name: "Closer", title: "Look closer", unit: "", spot: "look", twoLead: false, deadOnly: false },
];

function testFor(mode: string, red: Point | null, black: Point | null): MsTest | null {
  if (!red) return null;
  const s = red.spot;
  if (mode === "volts" || mode === "vdc" || mode === "ohms") return s.kind === "terminal" && black?.spot.kind === "terminal" ? { tool: mode, a: s.node, b: black.spot.node } : null;
  if (mode === "amps" && s.kind === "clamp") return { tool: "amps", wire: s.wire };
  if (mode === "pressure" && s.kind === "port") return { tool: "pressure", port: "service" };
  if (mode === "temperature" && s.kind === "probe") return { tool: "temperature", probe: s.probe as never };
  if (mode === "code" && s.kind === "readout") return { tool: "code", item: s.item as "lamp" | "led" };
  if (mode === "look" && s.kind === "look") return { tool: "look", item: s.item as never };
  return null;
}

const named = (node: string) => MS_POINTS.find((p) => p.spot.kind === "terminal" && p.spot.node === node);
function describeTest(t: MsTest): string {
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
      return `Clamp the ${MS_POINTS.find((p) => p.spot.kind === "clamp" && p.spot.wire === t.wire)?.label ?? "wire"}`;
    case "pressure":
      return "Gauge on the service port";
    case "temperature":
      return `Temperature: ${inSentence(MS_POINTS.find((p) => p.spot.kind === "probe" && p.spot.probe === t.probe)?.label ?? "the air")}`;
    case "code":
      return t.item === "lamp" ? "Read the head's lamp" : "Read the inverter board's LED";
    case "look":
      return `Look at the ${inSentence(MS_POINTS.find((p) => p.spot.kind === "look" && p.spot.item === t.item)?.label ?? "part")}`;
  }
}

function meaning(mode: string, value: number | string | null): string {
  if (typeof value !== "number") return "";
  if (mode === "volts") {
    const v = Math.abs(value);
    if (v > 200) return "230 volts between them";
    if (v > 100) return "120 volts between them";
    if (v < 2) return "No power, or the same on both";
    return "Not 120 or 230. Find out why";
  }
  if (mode === "vdc") {
    if (value < -1) return "Negative: the red lead is lower than the black";
    const v = Math.abs(value);
    if (v > 200) return "Bus level: hundreds of volts DC. Careful";
    if (v > 6) return "A signal or supply level";
    if (v > 0.2) return "Sensor range (0 to 5 V)";
    return "No DC between them";
  }
  return "";
}

const BREAKER: ControlToggle<MsControls> = { id: "breaker", short: "Breaker", label: (c) => (c.breaker ? "Breaker on" : "Breaker off"), on: (c) => c.breaker, set: (c, on) => ({ ...c, breaker: on }) };
const REMOTE: ControlToggle<MsControls> = {
  id: "remote",
  short: "Remote",
  label: (c) => (c.remoteOn ? (c.mode === "heat" ? "Remote on, heat" : "Remote on, cool") : "Remote off"),
  on: (c) => c.remoteOn,
  set: (c, on) => ({ ...c, remoteOn: on }),
};

/** What a tech does first for what the customer says (never the answer). */
const CODES: readonly { test: MsTest }[] = [{ test: { tool: "code", item: "lamp" } }, { test: { tool: "code", item: "led" } }];
const WORKUP: readonly { test: MsTest }[] = [{ test: { tool: "pressure", port: "service" } }, { test: { tool: "temperature", probe: "vaporLine" } }, { test: { tool: "temperature", probe: "liquidLine" } }];
const ROUTINE: Partial<Record<MsSymptom, readonly { test: MsTest; controls?: (c: MsControls) => MsControls }[]>> = {
  blinksThenQuits: CODES,
  blinksNothing: CODES,
  blinksFan: CODES,
  airNotCold: CODES,
  newInstall: [{ test: { tool: "code", item: "led" } }, { test: { tool: "pressure", port: "service" } }],
  weak: WORKUP,
  cantKeepUp: WORKUP,
  littleAir: WORKUP,
  onOff: [{ test: { tool: "code", item: "led" } }, ...WORKUP],
  coldInHeat: [{ test: { tool: "pressure", port: "service" } }, { test: { tool: "code", item: "led" } }],
  iced: [{ test: { tool: "temperature", probe: "outdoorAir" } }],
};

const heating = (s: MsState) => s.valve > 0.5 && !s.defrosting;

export const MS_KIT: LabKit<MsState, MsParts, MsControls, MsTest, MsSight, MsFault, MsDiagnosis> = {
  id: "ms",
  name: "Mini split",
  noun: "mini split",
  missing: "cooling",
  pictures: "/marketing/hvac-lab/ms",
  views: MS_VIEWS,
  points: MS_POINTS,
  wires: MS_WIRES,
  tools: TOOLS,
  hintTests: MS_HINT_TESTS,
  testFor,
  read: takeMsReading,
  liveAcross: (s, t) => (t.tool === "ohms" ? isMsLiveAt(s, s.parts, t.a, t.b) : false),
  volts: (s) => {
    const out: Record<string, number> = {};
    for (const [k, v] of msPots(s, s.parts)) out[k] = Math.max(abs(v.ac), Math.abs(v.dc));
    return out;
  },
  describeTest,
  nearNodes: (spot) => {
    switch (spot.kind) {
      case "terminal":
        return [spot.node];
      case "clamp":
        return spot.wire === "compU" ? ["CU"] : [...(MS_WIRES[spot.wire as keyof typeof MS_WIRES]?.ends ?? [])];
      case "port":
        return [];
      case "probe":
        return ({ discharge: ["TD1", "TD2"], supplyAir: ["TI1", "TI2"], returnAir: ["TR1", "TR2"], outdoorAir: ["TA1", "TA2"] } as Record<string, NodeId[]>)[spot.probe] ?? [];
      case "flame":
        return [];
      case "readout":
        return spot.item === "led" ? ["OFU1", "OFU2"] : ["IFU1", "IFU2"];
      case "look":
        return ({ breaker: ["DL1", "DL2"], disconnect: ["DT1", "DT2"], headTerminals: ["IS2", "IS3"], louver: ["IFU1"], valves: [], flares: [] } as Record<string, NodeId[]>)[spot.item] ?? [];
    }
  },
  phaseWords: (s, c) =>
    !c.breaker || !c.disconnect
      ? "Power off"
      : s.latched
        ? "Stopped on a code"
        : s.defrosting
          ? "Defrosting"
          : s.compRunning
            ? `Running, ${Math.round(s.compFreq)} Hz`
            : c.remoteOn ? "On, compressor off" : "Remote off",
  meaning,
  controls: MS_CONTROLS,
  controlsFor: (f) => ({ ...MS_CONTROLS, mode: f.day.mode, outdoorF: f.day.outdoorF, roomF: f.day.roomF }),
  toggles: [
    BREAKER,
    { id: "disconnect", short: "Disconnect", label: (c) => (c.disconnect ? "Disconnect in" : "Disconnect pulled"), on: (c) => c.disconnect, set: (c, on) => ({ ...c, disconnect: on, lifted: on ? [] : c.lifted }) },
    REMOTE,
    { id: "bridge", short: "S2-S3 jumper", label: (c) => (c.bridgeS2S3 ? "S2 to S3 jumpered outside" : "No jumper"), on: (c) => c.bridgeS2S3, set: (c, on) => ({ ...c, bridgeS2S3: on }) },
  ],
  call: REMOTE,
  withLifted: (c, wires) => ({ ...c, lifted: wires as MsControls["lifted"] }),
  // A code that stops the unit latches until the power is cycled; the remote won't clear it.
  restartToggle: (s) => (s.tripped || s.latched ? BREAKER : REMOTE),
  routine: (f) => ROUTINE[MS_SYMPTOM[f.answer]] ?? [],
  showFailing: true,
  // The serial error takes six minutes of silence to show, and the caller has seen it: the unit has been running a
  // while before the tech walks up, in every mode.
  walkUp: 400,
  arrive: 0,
  powered: (c) => c.breaker && c.disconnect,
  working: (s) =>
    s.compRunning && s.indoorFanRpm > 200 && s.lamp === 0 && !s.latched && s.water < 0.9 && s.runTimer > 60 &&
    (heating(s) ? s.supplyAir > s.roomF + 15 : s.valve < 0.5 && s.supplyAir < s.roomF - 12),
  workingWords: "It is running right.",
  signs: (s, showCodes) => [
    { name: "Head lamp", on: s.lamp !== 0 || s.ctl.remoteOn, value: s.lamp === 0 ? (s.ctl.remoteOn && s.ctl.breaker && s.ctl.disconnect && s.indoorFanRpm > 0 ? "Lit" : "Off") : showCodes ? (s.lamp === "fast" ? "Blinking fast" : `Blinks ${s.lamp}`) : "Blinking" },
    { name: "Indoor fan", on: s.indoorFanRpm > 200, value: s.indoorFanRpm > 200 ? "Running" : "Off", spin: Math.min(1, s.indoorFanRpm / 1200) },
    { name: "Compressor", on: s.compRunning, value: s.compRunning ? "Running" : s.compTrying > 0 ? "Trying to start" : "Off" },
    { name: "Outdoor fan", on: s.fanRpm > 200, value: s.fanRpm > 200 ? "Running" : "Off", spin: Math.min(1, s.fanRpm / 800) },
    { name: "Outdoor coil", on: s.frost > 0.6 || s.defrosting, value: s.defrosting ? "Defrosting" : s.frost > 0.6 ? "Iced" : s.frost > 0.2 ? "Frosting" : "Clear" },
    { name: "Drain", on: s.water > 0.9, value: s.water > 0.9 ? "Dripping" : "OK" },
  ],
  loops: ["compressor", "condenserfan", "blower", "steam"],
  soundMix: (s) => ({
    loops: {
      // An inverter compressor's pitch follows its speed.
      compressor: [s.compRunning ? 0.34 : 0, 0.75 + Math.min(1, s.compFreq / 90) * 0.4],
      condenserfan: [Math.min(1, s.fanRpm / 800) ** 2 * 0.3, 0.7 + Math.min(1, s.fanRpm / 800) * 0.3],
      blower: [s.indoorFanRpm > 200 ? 0.1 : 0, 1.1],
      steam: [s.defrosting ? 0.3 : 0, 1],
    },
    events: { whoosh: s.valve > 0.5 },
    // The outdoor board's power relay closing as the bus comes up.
    relays: `${s.bus > 50}`,
    click: "contactor",
    lit: false,
  }),
  unit: MS_UNIT,
  evidence: MS_EVIDENCE,
  goodParts: GOOD_MS,
  faults: MS_FAULTS,
  cases: MS_CASES,
  sections: MS_SECTIONS,
  diagnoses: MS_DIAGNOSES,
  callNumber: msCallNumber,
  faultForCall: (n) => MS_FAULTS[n - 1],
  faultById: msFaultById,
  complaint: msComplaint,
  customer: {
    caller: msCallerFor,
    say: (f) => MS_SAY[f.id] ?? "",
    readBack: (words, f) => msReadBack(words, f.answer),
    quick: ["No power", "Communication", "A board", "A sensor", "Fan motor", "Compressor", "Refrigerant", "Not sure yet"],
    repaired: (s) => `Repaired. It's running right: ${s.supplyAir.toFixed(0)}\u00b0F out of the head.`,
    thanksAsk: MS_THANKS_ASK,
    thanksDone: MS_THANKS_DONE,
    voiced: false,
  },
  lessonFor: () => null,
};
