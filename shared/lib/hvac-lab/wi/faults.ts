/**
 * The walk-in's service calls: a change to the parts and the day, nothing else (the unit works out every reading,
 * alarm and symptom). `why` is what the technician learns; `fix` is the repair. Every call is a restaurant's walk-in
 * freezer (-10 F) or cooler (34 F); what built up over days (ice on the coil, in the drain) is part of the day.
 */
import { GOOD_WI, type WiControls, type WiParts } from "@/shared/lib/hvac-lab/wi/unit";

export type WiSection = "power" | "defrost" | "box" | "refrigerant";

export const WI_SECTIONS: readonly { readonly id: WiSection; readonly title: string; readonly text: string }[] = [
  { id: "power", title: "Power, controller and compressor", text: "The breaker, the controller's relays and probes, and getting the compressor started." },
  { id: "defrost", title: "Defrost", text: "The heaters, their limit, the defrost probe and the drain line heater." },
  { id: "box", title: "Box and airflow", text: "The evaporator fans, the door, its gasket and its heater." },
  { id: "refrigerant", title: "Refrigerant and condenser", text: "Gauges, superheat and subcooling, the expansion valve, the drier and the condenser." },
];

export type WiDiagnosis =
  | "breaker" | "compRelay" | "contactorCoil" | "probeLead" | "startCap" | "compLocked" | "controlProbe"
  | "heaters" | "heaterLimit" | "defrostProbe" | "probeLoose" | "drainHeater"
  | "evapFan" | "doorAjar" | "gasket" | "doorHeater"
  | "lowCharge" | "txv" | "drier" | "dirtyCondenser" | "condFan" | "overcharge";

export const WI_DIAGNOSES: Readonly<Record<WiDiagnosis, { readonly label: string; readonly group: string }>> = {
  breaker: { label: "Breaker tripped", group: "Power, controller and compressor" },
  compRelay: { label: "Controller's compressor relay", group: "Power, controller and compressor" },
  contactorCoil: { label: "Compressor contactor coil", group: "Power, controller and compressor" },
  probeLead: { label: "Box probe lead broken", group: "Power, controller and compressor" },
  startCap: { label: "Start capacitor", group: "Power, controller and compressor" },
  compLocked: { label: "Compressor locked", group: "Power, controller and compressor" },
  controlProbe: { label: "Box (control) probe", group: "Power, controller and compressor" },
  heaters: { label: "Defrost heaters open", group: "Defrost" },
  heaterLimit: { label: "Heater limit open", group: "Defrost" },
  defrostProbe: { label: "Defrost probe failed", group: "Defrost" },
  probeLoose: { label: "Defrost probe off the coil", group: "Defrost" },
  drainHeater: { label: "Drain line heater", group: "Defrost" },
  evapFan: { label: "Evaporator fan motor", group: "Box and airflow" },
  doorAjar: { label: "Door not closing", group: "Box and airflow" },
  gasket: { label: "Torn door gasket", group: "Box and airflow" },
  doorHeater: { label: "Door frame heater", group: "Box and airflow" },
  lowCharge: { label: "Low charge (leak)", group: "Refrigerant and condenser" },
  txv: { label: "Expansion valve bulb lost its charge", group: "Refrigerant and condenser" },
  drier: { label: "Filter drier restricted", group: "Refrigerant and condenser" },
  dirtyCondenser: { label: "Dirty condenser coil", group: "Refrigerant and condenser" },
  condFan: { label: "Condenser fan motor", group: "Refrigerant and condenser" },
  overcharge: { label: "Overcharged", group: "Refrigerant and condenser" },
};

/** The day: which box, the kitchen around the unit, and how the box stands when the tech gets there. */
export type WiDay = Required<Pick<WiControls, "box" | "roomF" | "startBoxF">> & Pick<WiControls, "startIce" | "nextDefrostMin" | "startDrainIce">;
const FREEZER = (startBoxF: number, more: Partial<WiDay> = {}): WiDay => ({ box: "freezer", roomF: 82, startBoxF, ...more });
const COOLER = (startBoxF: number, more: Partial<WiDay> = {}): WiDay => ({ box: "cooler", roomF: 82, startBoxF, ...more });

export type WiFault = {
  readonly id: string;
  readonly name: string;
  readonly section: WiSection;
  readonly answer: WiDiagnosis;
  readonly level: 1 | 2 | 3;
  readonly day: WiDay;
  readonly parts: Partial<WiParts>;
  readonly fix: string;
  readonly why: string;
};

export const WI_FAULTS: readonly WiFault[] = [
  // Power, controller and compressor
  { id: "wi-breaker", name: "The breaker is tripped", section: "power", answer: "breaker", level: 1, day: FREEZER(12), parts: { breakerTripped: true },
    fix: "Find why it tripped, then reset the breaker.", why: "The controller's display is dark and nothing runs: no power at the unit. The breaker in the panel is tripped." },
  { id: "wi-relay", name: "The controller's compressor relay has failed", section: "power", answer: "compRelay", level: 2, day: COOLER(46), parts: { compRelayFailed: true },
    fix: "Replace the controller.", why: "The controller shows the compressor called and the box warm, the evaporator fans run, but the compressor gets no power: nothing leaves the controller's compressor terminal." },
  { id: "wi-contactor", name: "The compressor contactor's coil is open", section: "power", answer: "contactorCoil", level: 2, day: FREEZER(13), parts: { contactorCoilOpen: true },
    fix: "Replace the compressor contactor.", why: "The controller calls and its output carries 208 through the high pressure switch to the contactor's coil, but the contactor never pulls in. The coil reads open." },
  { id: "wi-startcap", name: "The start capacitor has failed", section: "power", answer: "startCap", level: 2, day: COOLER(44), parts: { startCapFailed: true },
    fix: "Replace the start capacitor (and check the start relay).", why: "The compressor gets 208 and hums, then its overload trips, again and again. The start capacitor reads nothing near its rating." },
  { id: "wi-locked", name: "The compressor is locked", section: "power", answer: "compLocked", level: 3, day: FREEZER(14), parts: { compLocked: true },
    fix: "Replace the compressor.", why: "It hums and trips like a bad start capacitor, but the capacitor reads right and the windings read right. The compressor is stuck." },
  { id: "wi-e0", name: "The box probe has failed", section: "power", answer: "controlProbe", level: 1, day: FREEZER(10), parts: { controlProbeOpen: true },
    fix: "Replace the box (control) probe.", why: "The controller shows E0: it can't read the box, so it won't cool. The probe reads open at the controller." },

  // Defrost
  { id: "wi-probe-lead", name: "The box probe's lead is broken at the controller", section: "power", answer: "probeLead", level: 2, day: COOLER(45), parts: { openWires: ["probeLead"] },
    fix: "Repair the probe lead.", why: "The controller shows E0, like a failed probe. But the probe itself reads right at its own lead end: the lead is broken where it reaches the controller." },

  { id: "wi-heaters", name: "Two of the three defrost heaters are open", section: "defrost", answer: "heaters", level: 2, day: FREEZER(8, { startIce: 0.7, nextDefrostMin: 3 }), parts: { heatersOpen: 2 },
    fix: "Replace the open heaters, then defrost the coil clear.", why: "The coil is iced solid. A defrost runs its whole 40 minutes and the controller shows Ed: the coil never reached 65. The heater circuit draws a third of what it should, and two heaters read open." },
  { id: "wi-limit", name: "The heater limit is open", section: "defrost", answer: "heaterLimit", level: 2, day: FREEZER(10, { startIce: 0.85, nextDefrostMin: 3 }), parts: { heaterLimitOpen: true },
    fix: "Replace the heater limit (klixon) and clear the coil.", why: "Defrost comes on and nothing heats: no amps in the heater circuit. The heaters read right; the limit in series with them reads open." },
  { id: "wi-e1", name: "The defrost probe has failed", section: "defrost", answer: "defrostProbe", level: 1, day: FREEZER(-4, { startIce: 0.3, nextDefrostMin: 3 }), parts: { defrostProbeOpen: true },
    fix: "Replace the defrost probe.", why: "The controller shows E1. With no coil temperature, every defrost runs its full 40 minutes (Ed) and overheats the coil. The probe reads open." },
  { id: "wi-probe", name: "The defrost probe is hanging off the coil", section: "defrost", answer: "probeLoose", level: 3, day: FREEZER(4, { startIce: 0.6, nextDefrostMin: 3 }), parts: { defrostProbeLoose: true },
    fix: "Clip the defrost probe back onto the coil where the manual shows, then clear the coil.", why: "The coil is iced, yet defrosts end in a few minutes. The heaters are all good. The probe is hanging by the heaters and reads their heat, not the coil's, so it ends every defrost too soon." },
  { id: "wi-drain", name: "The drain line heater has failed", section: "defrost", answer: "drainHeater", level: 2, day: FREEZER(-8, { startDrainIce: 0.9, nextDefrostMin: 3 }), parts: { drainHeaterOpen: true },
    fix: "Replace the drain line heater and thaw the drain line.", why: "Water drips from the unit and ice builds on the floor below it: the drain line froze, so defrost water has nowhere to go. The drain heater reads open." },

  // Box and airflow
  { id: "wi-evap-fan", name: "The evaporator fan motor has failed", section: "box", answer: "evapFan", level: 1, day: FREEZER(10), parts: { evapFanDead: true },
    fix: "Replace the evaporator fan motor.", why: "The compressor runs and the suction is low, but no air moves across the coil: the evaporator fan has power and doesn't turn. Its winding reads open." },
  { id: "wi-door", name: "The door isn't closing", section: "box", answer: "doorAjar", level: 1, day: FREEZER(14, { startIce: 0.65 }), parts: { doorAjar: true },
    fix: "Move the case blocking the door, clear the coil, and show the staff.", why: "Everything runs and the refrigeration side reads right, but the box won't come down and the coil frosts fast. A case of product is against the door and it never latches." },
  { id: "wi-gasket", name: "The door gasket is torn", section: "box", answer: "gasket", level: 2, day: COOLER(41, { startIce: 0.3 }), parts: { gasketTorn: true },
    fix: "Replace the door gasket.", why: "The box runs long and stays warm, with frost around the door. The system reads right; warm air leaks in where the gasket is torn." },
  { id: "wi-door-heater", name: "The freezer's door frame heater has failed", section: "box", answer: "doorHeater", level: 2, day: FREEZER(-2, { startIce: 0.35 }), parts: { doorHeaterOpen: true },
    fix: "Replace the door frame heater wire.", why: "The door sticks and ice builds on the frame, so the door doesn't seal and the box runs warm. The frame is cold to the touch; the heater reads open." },

  // Refrigerant and condenser
  { id: "wi-charge", name: "It's low on charge", section: "refrigerant", answer: "lowCharge", level: 2, day: FREEZER(8), parts: { charge: 0.6 },
    fix: "Find and fix the leak, evacuate, weigh in the charge.", why: "Low suction, high superheat, almost no subcooling: short of refrigerant." },
  { id: "wi-txv", name: "The expansion valve's bulb has lost its charge", section: "refrigerant", answer: "txv", level: 3, day: COOLER(43), parts: { txvFlow: 0.25 },
    fix: "Replace the expansion valve.", why: "Low suction and high superheat like a leak, but the subcooling is high: the refrigerant is waiting at a valve that won't open." },
  { id: "wi-drier", name: "The filter drier is restricted", section: "refrigerant", answer: "drier", level: 3, day: FREEZER(6), parts: { drierFlow: 0.4 },
    fix: "Replace the filter drier.", why: "Starved like a bad valve, high subcooling, and the liquid line is cold after the drier: the drier is the restriction." },
  { id: "wi-condenser", name: "The condenser coil is dirty", section: "refrigerant", answer: "dirtyCondenser", level: 2, day: COOLER(42, { roomF: 96 }), parts: { condCoil: 0.3 },
    fix: "Clean the condenser coil.", why: "The kitchen is 96 and the head pressure is high: the condenser fan runs, but the coil is packed with grease and lint." },
  { id: "wi-cond-fan", name: "The condenser fan motor has failed", section: "refrigerant", answer: "condFan", level: 2, day: COOLER(44), parts: { condFanDead: true },
    fix: "Replace the condenser fan motor.", why: "The compressor starts and cuts out on high pressure, over and over. The condenser fan has power and doesn't turn." },
  { id: "wi-overcharge", name: "It's overcharged", section: "refrigerant", answer: "overcharge", level: 2, day: FREEZER(-4), parts: { charge: 1.25 },
    fix: "Recover to the nameplate charge.", why: "High head, high subcooling, low superheat: too much refrigerant." },
];

export function wiPartsFor(fault: WiFault | null): WiParts {
  return fault ? { ...GOOD_WI, ...fault.parts } : GOOD_WI;
}
export const wiCallNumber = (id: string) => WI_FAULTS.findIndex((f) => f.id === id) + 1;
export const wiFaultById = (id: string) => WI_FAULTS.find((f) => f.id === id);
