/**
 * The chiller plant's service calls: a change to the parts and the day, nothing else (the plant works out every
 * reading, alarm and symptom). `why` is what the technician learns; `fix` is the repair. Every call is the chiller
 * plant of a hospital, a school or an office building, on a hot summer day or a cold one.
 */
import { CH_CONTROLS, type ChControls, type ChParts, GOOD_CH } from "@/shared/lib/hvac-lab/ch/unit";

export type ChSection = "power" | "water" | "refrigerant" | "controls";

export const CH_SECTIONS: readonly { readonly id: ChSection; readonly title: string; readonly text: string }[] = [
  { id: "power", title: "Power and starter", text: "The disconnect, the control power, and the 480 volts the starter sees." },
  { id: "water", title: "Water and the tower", text: "Both pumps and their flow switches, the strainer, the cooling tower and the tubes." },
  { id: "refrigerant", title: "Refrigerant, oil and motor", text: "The charge, the oil system and the motor's cooling." },
  { id: "controls", title: "Sensors and guide vanes", text: "The controller's sensors and the vanes that set the capacity." },
];

export type ChDiagnosis =
  | "mainOff" | "ctrlFuse" | "phaseReversed" | "phaseLost" | "lowLine"
  | "chwPump" | "chwSwitch" | "chwValve" | "cwPump" | "strainer" | "towerFan" | "bypass" | "condTubes"
  | "lowCharge" | "evapTubes" | "oilPump" | "oilFilter" | "oilHeater" | "motorCooling"
  | "lcwSensor" | "evapTransducer" | "vanes";

export const CH_DIAGNOSES: Readonly<Record<ChDiagnosis, { readonly label: string; readonly group: string }>> = {
  mainOff: { label: "Main disconnect left open", group: "Power and starter" },
  ctrlFuse: { label: "Control power transformer fuse", group: "Power and starter" },
  phaseReversed: { label: "Incoming phases reversed", group: "Power and starter" },
  phaseLost: { label: "A phase lost (main fuse)", group: "Power and starter" },
  lowLine: { label: "Low line voltage from the utility", group: "Power and starter" },
  chwPump: { label: "Chilled water pump motor", group: "Water and the tower" },
  chwSwitch: { label: "Chilled water flow switch", group: "Water and the tower" },
  chwValve: { label: "Chilled water valve closed", group: "Water and the tower" },
  cwPump: { label: "Condenser water pump motor", group: "Water and the tower" },
  strainer: { label: "Condenser water strainer plugged", group: "Water and the tower" },
  towerFan: { label: "Cooling tower fan motor", group: "Water and the tower" },
  bypass: { label: "Tower bypass valve stuck", group: "Water and the tower" },
  condTubes: { label: "Condenser tubes fouled", group: "Water and the tower" },
  lowCharge: { label: "Low refrigerant charge (leak)", group: "Refrigerant, oil and motor" },
  evapTubes: { label: "Evaporator tubes fouled", group: "Refrigerant, oil and motor" },
  oilPump: { label: "Oil pump motor", group: "Refrigerant, oil and motor" },
  oilFilter: { label: "Oil filter plugged", group: "Refrigerant, oil and motor" },
  oilHeater: { label: "Oil heater", group: "Refrigerant, oil and motor" },
  motorCooling: { label: "Motor cooling restricted", group: "Refrigerant, oil and motor" },
  lcwSensor: { label: "Leaving chilled water sensor", group: "Sensors and guide vanes" },
  evapTransducer: { label: "Evaporator pressure transducer", group: "Sensors and guide vanes" },
  vanes: { label: "Guide vane actuator", group: "Sensors and guide vanes" },
};

/** The day: the weather the tower works against, the building's load, and how the water stands when the tech arrives. */
export type ChDay = Required<Pick<ChControls, "wetBulbF" | "load" | "startEcwF">> & Pick<ChControls, "startOilF">;
const HOT = (more: Partial<ChDay> = {}): ChDay => ({ wetBulbF: 75, load: 0.75, startEcwF: 56, ...more });
const COLD = (more: Partial<ChDay> = {}): ChDay => ({ wetBulbF: 38, load: 0.35, startEcwF: 52, ...more });

export type ChFault = {
  readonly id: string;
  readonly name: string;
  readonly section: ChSection;
  readonly answer: ChDiagnosis;
  readonly level: 1 | 2 | 3;
  readonly day: ChDay;
  readonly parts: Partial<ChParts>;
  readonly fix: string;
  readonly why: string;
};

export const CH_FAULTS: readonly ChFault[] = [
  // Power and starter
  { id: "ch-main", name: "The main disconnect was left open", section: "power", answer: "mainOff", level: 1, day: HOT(), parts: { mainOff: true },
    fix: "Find who opened it and why, then close it.", why: "The controller's screen is dark and nothing has power: no volts on the load side of the main disconnect, which is open." },
  { id: "ch-ctrl-fuse", name: "The control power fuse has blown", section: "power", answer: "ctrlFuse", level: 2, day: COLD(), parts: { ctrlFuseOpen: true },
    fix: "Find the short, replace the fuse.", why: "The screen is dark, but the starter has 480 on all three phases. The control power transformer's secondary has nothing: its fuse is open." },
  { id: "ch-phase-rev", name: "The incoming phases are reversed", section: "power", answer: "phaseReversed", level: 2, day: HOT(), parts: { phaseReversed: true },
    fix: "Swap two incoming phases at the starter (and tell whoever worked on the service).", why: "Alarm 410, phase reversal: the power company worked on the service and the starter now sees B-A-C. A centrifugal compressor can't run backward." },
  { id: "ch-phase-loss", name: "A phase is lost", section: "power", answer: "phaseLost", level: 2, day: HOT(), parts: { phaseLost: true },
    fix: "Replace the blown main fuse, after finding why it blew.", why: "Alarm 401, line phase loss: one leg reads nothing at the starter. A main fuse is open." },
  { id: "ch-low-line", name: "The utility's voltage is low", section: "power", answer: "lowLine", level: 3, day: HOT(), parts: { lowLine: true },
    fix: "Call the utility; the chiller is fine.", why: "Alarm 403, low line voltage: the starter sees about 400 volts instead of 480, below the 85% threshold. The problem is the supply, not the chiller." },

  // Water and the tower
  { id: "ch-chw-pump", name: "The chilled water pump motor has failed", section: "water", answer: "chwPump", level: 1, day: HOT(), parts: { chwPumpDead: true },
    fix: "Replace (or rebuild) the pump motor.", why: "Alarm 251, low chilled water flow: the pump's starter is pulled in and has 480, but the motor draws nothing and the pressure across the evaporator is zero." },
  { id: "ch-chw-switch", name: "The chilled water flow switch has failed", section: "water", answer: "chwSwitch", level: 2, day: HOT(), parts: { chwSwitchFailed: true },
    fix: "Replace the flow switch.", why: "Alarm 251, low chilled water flow, but the pump runs at full amps and there's a normal 8 psi across the evaporator: water is flowing. The switch never closes: its paddle broke off." },
  { id: "ch-chw-valve", name: "A chilled water valve is closed", section: "water", answer: "chwValve", level: 2, day: HOT(), parts: { chwValveClosed: true },
    fix: "Open the valve (and find out who closed it).", why: "Alarm 251, low chilled water flow. The pump runs, but nothing moves: no pressure across the evaporator. A valve on the loop is shut." },
  { id: "ch-cw-pump", name: "The condenser water pump motor has failed", section: "water", answer: "cwPump", level: 1, day: HOT(), parts: { cwPumpDead: true },
    fix: "Replace (or rebuild) the pump motor.", why: "Alarm 252, low condenser water flow: the condenser pump's starter has 480 and the motor draws nothing." },
  { id: "ch-strainer", name: "The condenser water strainer is plugged", section: "water", answer: "strainer", level: 2, day: HOT(), parts: { cwStrainer: 0.45 },
    fix: "Clean the strainer basket.", why: "The chiller holds at its high condenser pressure limit and the building runs warm. The tower sends normal water, but it leaves the condenser far hotter than it should: too little is flowing, and the pressure across the condenser is low." },
  { id: "ch-tower-fan", name: "The cooling tower fan motor has failed", section: "water", answer: "towerFan", level: 2, day: HOT(), parts: { towerFanDead: true },
    fix: "Replace the tower fan motor.", why: "The chiller holds at its high condenser pressure limit. The water coming from the tower is far too warm: the fan's starter is in and the fan isn't turning." },
  { id: "ch-bypass", name: "The tower bypass valve is stuck to the tower", section: "water", answer: "bypass", level: 3, day: COLD(), parts: { bypassStuck: true },
    fix: "Repair the bypass valve's actuator.", why: "Alarm 261, evaporator frozen, on a cold day. The condenser water is ice cold, so there's no lift: the evaporator starves and freezes. The bypass valve should hold the water at 65; it's stuck sending everything over the tower." },
  { id: "ch-cond-tubes", name: "The condenser tubes are fouled", section: "water", answer: "condTubes", level: 2, day: HOT(), parts: { condTubes: 0.3 },
    fix: "Brush the condenser tubes.", why: "Alert 152, high condenser approach: the refrigerant runs far hotter than the water leaving the condenser. The water flow is normal; the heat can't get through the scale in the tubes." },

  // Refrigerant, oil and motor
  { id: "ch-charge", name: "The chiller is low on refrigerant", section: "refrigerant", answer: "lowCharge", level: 2, day: HOT(), parts: { charge: 0.75 },
    fix: "Find and fix the leak, then charge to the nameplate.", why: "Alerts 151 and 162: a wide evaporator approach and the controller's low charge alert, and it holds on the low evaporator temperature limit. The condenser side is normal." },
  { id: "ch-evap-tubes", name: "The evaporator tubes are fouled", section: "refrigerant", answer: "evapTubes", level: 3, day: HOT(), parts: { evapTubes: 0.35 },
    fix: "Brush the evaporator tubes (and treat the loop).", why: "Alert 151, high evaporator approach, like a low charge, but without the low charge alert: the refrigerant side is full, the heat can't get through the tubes." },
  { id: "ch-oil-pump", name: "The oil pump motor has failed", section: "refrigerant", answer: "oilPump", level: 1, day: HOT(), parts: { oilPumpDead: true },
    fix: "Replace the oil pump.", why: "Alarm 250, oil pressure difference failure at start: the oil pump's starter has power and the pump draws nothing; oil pressure never comes up." },
  { id: "ch-oil-filter", name: "The oil filter is plugged", section: "refrigerant", answer: "oilFilter", level: 2, day: HOT(), parts: { oilFilter: 0.55 },
    fix: "Change the oil filter (and the oil if it's dark).", why: "Alarm 250 at start, but the oil pump runs at full amps: the pressure only reaches about 15 psid, short of the 18 it needs. The filter is the restriction." },
  { id: "ch-oil-heater", name: "The oil heater has failed", section: "refrigerant", answer: "oilHeater", level: 2, day: HOT({ startOilF: 92 }), parts: { oilHeaterOpen: true },
    fix: "Replace the oil heater and let the oil warm before starting.", why: "Alert 101, low oil temperature: the start waits because the sump is at 92, below 140. The heater has power and draws nothing." },
  { id: "ch-motor", name: "The motor's cooling is restricted", section: "refrigerant", answer: "motorCooling", level: 3, day: HOT(), parts: { motorCoolingRestricted: true },
    fix: "Clear the motor cooling line's restriction (its filter drier or orifice).", why: "Alarm 255, high motor temperature: the windings climb past 200 (the controller unloads) to 220 and it trips, at normal amps. The motor isn't being cooled." },

  // Sensors and guide vanes
  { id: "ch-lcw-sensor", name: "The leaving chilled water sensor has failed", section: "controls", answer: "lcwSensor", level: 1, day: COLD(), parts: { lcwSensorOpen: true },
    fix: "Replace the sensor.", why: "Alarm 200, sensor fault on leaving chilled water: the controller reads -40 because the thermistor is open." },
  { id: "ch-evap-xducer", name: "The evaporator pressure transducer has failed", section: "controls", answer: "evapTransducer", level: 2, day: HOT(), parts: { evapTransducerFailed: true },
    fix: "Replace the transducer.", why: "Alarm 216, sensor fault on evaporator pressure. A gauge on the evaporator reads normal pressure; the transducer's output is out of range." },
  { id: "ch-vanes", name: "The guide vane actuator has failed", section: "controls", answer: "vanes", level: 3, day: HOT(), parts: { vanesStuck: true },
    fix: "Replace the guide vane actuator.", why: "Alarm 267, guide vane fault: before the compressor can start, the vanes must close below 4%. They're stuck at 32%; the actuator doesn't move when driven." },
];

export function chPartsFor(fault: ChFault | null): ChParts {
  return fault ? { ...GOOD_CH, ...fault.parts } : GOOD_CH;
}
export const chCallNumber = (id: string) => CH_FAULTS.findIndex((f) => f.id === id) + 1;
export const chFaultById = (id: string) => CH_FAULTS.find((f) => f.id === id);
export const chDayControls = (f: ChFault): ChControls => ({ ...CH_CONTROLS, ...f.day });
